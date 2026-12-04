import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  access,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const VALID_CATEGORIES = new Set(["personal", "trabajo", "casa"]);
const VALID_PRIORITIES = new Set(["alta", "media", "baja"]);

const DEFAULT_TASKS_FILE = path.join(process.cwd(), "data", "tasks.json");

/**
 * Encuentra un puerto TCP libre en 127.0.0.1.
 */
function getAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("No se pudo asignar un puerto libre.")));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

/**
 * Espera a que el servidor HTTP responda en /api/tasks.
 */
async function waitForServer(baseUrl, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;

  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/tasks`);
      if (res.ok) {
        return;
      }
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(
    `El servidor no respondió en ${baseUrl} dentro de ${timeoutMs}ms.${
      lastError ? ` Último error: ${lastError.message}` : ""
    }`
  );
}

/**
 * Comprueba si existe un archivo o directorio en disco.
 */
async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Valida la estructura contractual de un objeto Task.
 */
function assertValidTask(task) {
  assert.equal(typeof task, "object");
  assert.notEqual(task, null);
  assert.equal(typeof task.id, "string");
  assert.ok(task.id.length > 0, "task.id no debe estar vacío");
  assert.equal(typeof task.title, "string");
  assert.ok(task.title.length > 0, "task.title no debe estar vacío");
  assert.ok(
    VALID_CATEGORIES.has(task.category),
    `Categoría inesperada: ${task.category}`
  );
  assert.ok(
    VALID_PRIORITIES.has(task.priority),
    `Prioridad inesperada: ${task.priority}`
  );
  assert.equal(typeof task.completed, "boolean");
  assert.equal(typeof task.createdAt, "string");
  assert.ok(
    !Number.isNaN(Date.parse(task.createdAt)),
    "createdAt debe ser una fecha ISO válida"
  );
  assert.equal(typeof task.updatedAt, "string");
  assert.ok(
    !Number.isNaN(Date.parse(task.updatedAt)),
    "updatedAt debe ser una fecha ISO válida"
  );
}

describe("API E2E — Gestión de Tareas Diarias", () => {
  let baseUrl = "";
  let tasksFilePath = DEFAULT_TASKS_FILE;
  let serverProcess = null;
  let tempDir = null;
  let hadInitialFile = false;
  let initialFileContent = null;
  let createdTaskId = null;
  const createdIds = new Set();

  async function requestJson(pathname, init = {}) {
    const headers = {
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    };

    const response = await fetch(`${baseUrl}${pathname}`, {
      ...init,
      headers,
    });

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    return { status: response.status, ok: response.ok, data };
  }

  async function readTasksFromDisk() {
    const raw = await readFile(tasksFilePath, "utf-8");
    const parsed = JSON.parse(raw);
    assert.ok(
      Array.isArray(parsed),
      `${tasksFilePath} debe contener un arreglo JSON`
    );
    return parsed;
  }

  before(async () => {
    const externalUrl = process.env.TEST_BASE_URL?.trim();

    if (externalUrl) {
      baseUrl = externalUrl.replace(/\/+$/, "");
      tasksFilePath = process.env.TASKS_FILE_PATH?.trim()
        ? path.resolve(process.env.TASKS_FILE_PATH.trim())
        : DEFAULT_TASKS_FILE;

      try {
        initialFileContent = await readFile(tasksFilePath, "utf-8");
        hadInitialFile = true;
      } catch (error) {
        if (error && error.code === "ENOENT") {
          hadInitialFile = false;
        } else {
          throw error;
        }
      }
      return;
    }

    // Modo autónomo: archivo JSON temporal aislado + servidor Next.js en puerto libre
    tempDir = await mkdtemp(path.join(os.tmpdir(), "tareas2-api-test-"));
    tasksFilePath = path.join(tempDir, "tasks.json");

    const port = await getAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;

    const nextBin = path.join(
      process.cwd(),
      "node_modules",
      "next",
      "dist",
      "bin",
      "next"
    );
    const hasBuild = await pathExists(path.join(process.cwd(), ".next", "BUILD_ID"));
    const nextCommand = hasBuild ? "start" : "dev";

    serverProcess = spawn(
      process.execPath,
      [nextBin, nextCommand, "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          TASKS_FILE_PATH: tasksFilePath,
          NODE_ENV: hasBuild ? "production" : "development",
        },
        stdio: "ignore",
      }
    );

    await waitForServer(baseUrl);
  });

  after(async () => {
    if (serverProcess) {
      serverProcess.kill();
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, 3_000);
        serverProcess.once("exit", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }

    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
      return;
    }

    // Si se ejecutó contra un servidor externo, limpiar tareas residuales y restaurar data/tasks.json
    for (const id of createdIds) {
      await fetch(`${baseUrl}/api/tasks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }

    if (hadInitialFile && initialFileContent !== null) {
      await writeFile(tasksFilePath, initialFileContent, "utf-8");
    }
  });

  it("GET /api/tasks devuelve 200 con la lista completa y persiste el archivo JSON en disco", async () => {
    const { status, data } = await requestJson("/api/tasks");

    assert.equal(status, 200);
    assert.ok(data && Array.isArray(data.tasks), "Debe devolver { tasks: [] }");
    assert.ok(
      data.tasks.length > 0,
      "Debe incluir al menos las tareas iniciales (seed)"
    );

    for (const task of data.tasks) {
      assertValidTask(task);
    }

    await assert.doesNotReject(
      () => access(tasksFilePath),
      "El archivo JSON de tareas debe existir en disco tras GET /api/tasks"
    );

    const diskTasks = await readTasksFromDisk();
    assert.equal(diskTasks.length, data.tasks.length);
  });

  it("GET /api/tasks filtra por category, status (pending, completed, all) y rechaza 400 en parámetros inválidos", async () => {
    const allRes = await requestJson("/api/tasks?status=all");
    assert.equal(allRes.status, 200);
    assert.ok(Array.isArray(allRes.data.tasks));

    const pendingRes = await requestJson("/api/tasks?status=pending");
    assert.equal(pendingRes.status, 200);
    assert.ok(Array.isArray(pendingRes.data.tasks));
    for (const task of pendingRes.data.tasks) {
      assertValidTask(task);
      assert.equal(task.completed, false);
    }

    const completedRes = await requestJson("/api/tasks?status=completed");
    assert.equal(completedRes.status, 200);
    assert.ok(Array.isArray(completedRes.data.tasks));
    for (const task of completedRes.data.tasks) {
      assertValidTask(task);
      assert.equal(task.completed, true);
    }

    assert.equal(
      pendingRes.data.tasks.length + completedRes.data.tasks.length,
      allRes.data.tasks.length,
      "pending + completed debe coincidir con status=all"
    );

    const byCategory = await requestJson("/api/tasks?category=trabajo");
    assert.equal(byCategory.status, 200);
    assert.ok(Array.isArray(byCategory.data.tasks));
    for (const task of byCategory.data.tasks) {
      assertValidTask(task);
      assert.equal(task.category, "trabajo");
    }

    const combined = await requestJson(
      "/api/tasks?category=trabajo&status=pending"
    );
    assert.equal(combined.status, 200);
    assert.ok(Array.isArray(combined.data.tasks));
    for (const task of combined.data.tasks) {
      assertValidTask(task);
      assert.equal(task.category, "trabajo");
      assert.equal(task.completed, false);
    }

    const invalidCategory = await requestJson("/api/tasks?category=invalida");
    assert.equal(invalidCategory.status, 400);
    assert.equal(typeof invalidCategory.data?.error, "string");

    const invalidStatus = await requestJson("/api/tasks?status=invalido");
    assert.equal(invalidStatus.status, 400);
    assert.equal(typeof invalidStatus.data?.error, "string");
  });

  it("POST /api/tasks valida errores 400 (título vacío, categoría inválida, dueTime inválido, JSON malformado) y crea con 201 persistido en JSON", async () => {
    const emptyTitleRes = await requestJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title: "   ", category: "trabajo" }),
    });
    assert.equal(emptyTitleRes.status, 400);
    assert.equal(typeof emptyTitleRes.data?.error, "string");

    const invalidCategoryRes = await requestJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Tarea con categoría inválida",
        category: "invalida",
      }),
    });
    assert.equal(invalidCategoryRes.status, 400);
    assert.equal(typeof invalidCategoryRes.data?.error, "string");

    const invalidDueTimeRes = await requestJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Tarea con hora inválida",
        category: "personal",
        dueTime: "25:99",
      }),
    });
    assert.equal(invalidDueTimeRes.status, 400);
    assert.equal(typeof invalidDueTimeRes.data?.error, "string");

    const malformedJsonRes = await requestJson("/api/tasks", {
      method: "POST",
      body: "{json-malformado",
    });
    assert.equal(malformedJsonRes.status, 400);
    assert.equal(typeof malformedJsonRes.data?.error, "string");

    const createPayload = {
      title: "Tarea E2E de verificación",
      description: "Validar persistencia en disco y flujo CRUD completo.",
      category: "trabajo",
      priority: "alta",
      dueTime: "14:30",
    };

    const createRes = await requestJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify(createPayload),
    });

    assert.equal(createRes.status, 201);
    assert.ok(createRes.data && createRes.data.task);
    assertValidTask(createRes.data.task);

    const created = createRes.data.task;
    createdTaskId = created.id;
    createdIds.add(created.id);

    assert.equal(created.title, createPayload.title);
    assert.equal(created.description, createPayload.description);
    assert.equal(created.category, createPayload.category);
    assert.equal(created.priority, createPayload.priority);
    assert.equal(created.dueTime, createPayload.dueTime);
    assert.equal(created.completed, false);

    const diskTasks = await readTasksFromDisk();
    const persisted = diskTasks.find((item) => item.id === created.id);
    assert.ok(persisted, "La tarea creada debe existir en el JSON en disco");
    assert.equal(persisted.title, createPayload.title);
    assert.equal(persisted.dueTime, createPayload.dueTime);
  });

  it("GET /api/tasks/[id] devuelve 200 para una tarea existente y 404 para un ID inexistente", async () => {
    assert.ok(createdTaskId, "Debe existir una tarea creada previamente");

    const existingRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`
    );
    assert.equal(existingRes.status, 200);
    assert.ok(existingRes.data && existingRes.data.task);
    assertValidTask(existingRes.data.task);
    assert.equal(existingRes.data.task.id, createdTaskId);
    assert.equal(existingRes.data.task.title, "Tarea E2E de verificación");

    const notFoundRes = await requestJson(
      "/api/tasks/id-inexistente-get-0000"
    );
    assert.equal(notFoundRes.status, 404);
    assert.equal(typeof notFoundRes.data?.error, "string");
  });

  it("PATCH /api/tasks/[id] completa/desmarca, actualiza campos, limpia dueTime, rechaza 400 en cuerpo vacío y 404 en ID inexistente", async () => {
    assert.ok(createdTaskId, "Debe existir una tarea creada previamente");

    const emptyBodyRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({}),
      }
    );
    assert.equal(emptyBodyRes.status, 400);
    assert.equal(typeof emptyBodyRes.data?.error, "string");

    const completeAndUpdateRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          completed: true,
          title: "Tarea E2E actualizada",
          description: "Descripción actualizada en prueba E2E.",
          priority: "baja",
          category: "personal",
        }),
      }
    );

    assert.equal(completeAndUpdateRes.status, 200);
    assert.ok(completeAndUpdateRes.data && completeAndUpdateRes.data.task);
    assertValidTask(completeAndUpdateRes.data.task);
    assert.equal(completeAndUpdateRes.data.task.id, createdTaskId);
    assert.equal(completeAndUpdateRes.data.task.completed, true);
    assert.equal(completeAndUpdateRes.data.task.title, "Tarea E2E actualizada");
    assert.equal(
      completeAndUpdateRes.data.task.description,
      "Descripción actualizada en prueba E2E."
    );
    assert.equal(completeAndUpdateRes.data.task.priority, "baja");
    assert.equal(completeAndUpdateRes.data.task.category, "personal");

    // Desmarcar completed y limpiar dueTime con cadena vacía
    const uncheckAndClearTimeRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          completed: false,
          dueTime: "",
        }),
      }
    );

    assert.equal(uncheckAndClearTimeRes.status, 200);
    assertValidTask(uncheckAndClearTimeRes.data.task);
    assert.equal(uncheckAndClearTimeRes.data.task.completed, false);
    assert.equal(
      "dueTime" in uncheckAndClearTimeRes.data.task,
      false,
      "dueTime debe eliminarse cuando se envía cadena vacía"
    );

    const diskTasks = await readTasksFromDisk();
    const persisted = diskTasks.find((item) => item.id === createdTaskId);
    assert.ok(persisted);
    assert.equal(persisted.completed, false);
    assert.equal(persisted.title, "Tarea E2E actualizada");
    assert.equal("dueTime" in persisted, false);

    const notFoundRes = await requestJson(
      "/api/tasks/id-inexistente-patch-0000",
      {
        method: "PATCH",
        body: JSON.stringify({ completed: true }),
      }
    );
    assert.equal(notFoundRes.status, 404);
    assert.equal(typeof notFoundRes.data?.error, "string");
  });

  it("DELETE /api/tasks/[id] elimina la tarea (200), verifica persistencia en disco y devuelve 404 al repetir", async () => {
    assert.ok(createdTaskId, "Debe existir una tarea creada previamente");

    const deleteRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`,
      {
        method: "DELETE",
      }
    );

    assert.equal(deleteRes.status, 200);
    assert.deepEqual(deleteRes.data, {
      deleted: true,
      id: createdTaskId,
    });

    createdIds.delete(createdTaskId);

    const diskTasks = await readTasksFromDisk();
    const stillExists = diskTasks.some((item) => item.id === createdTaskId);
    assert.equal(stillExists, false, "La tarea eliminada no debe estar en disco");

    const secondDeleteRes = await requestJson(
      `/api/tasks/${encodeURIComponent(createdTaskId)}`,
      {
        method: "DELETE",
      }
    );
    assert.equal(secondDeleteRes.status, 404);
    assert.equal(typeof secondDeleteRes.data?.error, "string");
  });

  it("Auth (/api/auth/login, /api/auth/me, /api/auth/logout) autentica a Jeimson y Luz y rechaza credenciales inválidas", async () => {
    const invalidRes = await requestJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "Jeimson", password: "wrong" }),
    });
    assert.equal(invalidRes.status, 401);
    assert.equal(typeof invalidRes.data?.error, "string");

    for (const expectedUser of ["Jeimson", "Luz"]) {
      const loginRaw = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: expectedUser, password: "1234" }),
      });
      assert.equal(loginRaw.status, 200);
      const loginData = await loginRaw.json();
      assert.equal(loginData.user.username, expectedUser);

      const setCookie = loginRaw.headers.get("set-cookie");
      assert.ok(
        setCookie && setCookie.includes("flujo_diario_session="),
        "Debe establecer la cookie de sesión"
      );
      const cookieHeader = setCookie.split(";")[0];

      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(meRes.status, 200);
      const meData = await meRes.json();
      assert.equal(meData.user?.username, expectedUser);

      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: cookieHeader },
      });
      assert.equal(logoutRes.status, 200);
    }
  });
});
