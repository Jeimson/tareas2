import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import type { TaskStatusFilter } from "@/lib/task-validation";
import type {
  CreateTaskInput,
  Task,
  TaskCategory,
  TaskPriority,
  UpdateTaskInput,
} from "@/types/task";

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  alta: 0,
  media: 1,
  baja: 2,
};

let writeQueue: Promise<void> = Promise.resolve();

const NETLIFY_STORE_NAME = "gestion-de-tareas";
const NETLIFY_TASKS_KEY = "tasks";
const BLOBS_REQUEST_TIMEOUT_MS = 8_000;

function shouldUseNetlifyBlobs(): boolean {
  if (process.env.TASKS_FILE_PATH?.trim()) {
    return false;
  }
  return (
    process.env.NETLIFY === "true" ||
    Boolean(process.env.NETLIFY_BLOBS_CONTEXT) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  );
}

const blobsFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
    signal: init?.signal ?? AbortSignal.timeout(BLOBS_REQUEST_TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404) {
    console.error(
      `[tasks-store] Netlify Blobs HTTP ${response.status} (${init?.method ?? "GET"})`
    );
  }
  return response;
};

function getNetlifyTasksStore() {
  return getStore({
    name: NETLIFY_STORE_NAME,
    consistency: "strong",
    fetch: blobsFetch,
  });
}

function getTasksFilePath(): string {
  const envPath = process.env.TASKS_FILE_PATH?.trim();
  if (envPath) {
    return path.resolve(envPath);
  }
  if (
    process.env.NETLIFY === "true" ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  ) {
    return path.join(os.tmpdir(), "flujo-diario-tasks.json");
  }
  return path.join(process.cwd(), "data", "tasks.json");
}

function withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

function createSeedTasks(): Task[] {
  const now = Date.now();
  const isoOffset = (minutesAgo: number) =>
    new Date(now - minutesAgo * 60_000).toISOString();

  return [
    {
      id: randomUUID(),
      title: "Preparar presentación de seguimiento semanal",
      description:
        "Actualizar métricas del sprint y compartir el resumen con el equipo.",
      category: "trabajo",
      priority: "alta",
      completed: false,
      dueTime: "10:30",
      createdAt: isoOffset(15),
      updatedAt: isoOffset(15),
    },
    {
      id: randomUUID(),
      title: "Sesión de entrenamiento de 45 minutos",
      description:
        "Rutina de movilidad y cardio moderado al terminar la jornada.",
      category: "personal",
      priority: "alta",
      completed: false,
      dueTime: "19:00",
      createdAt: isoOffset(30),
      updatedAt: isoOffset(30),
    },
    {
      id: randomUUID(),
      title: "Hacer la compra de supermercado",
      description: "Fruta fresca, café en grano, pan integral y verduras.",
      category: "casa",
      priority: "media",
      completed: false,
      dueTime: "18:00",
      createdAt: isoOffset(45),
      updatedAt: isoOffset(45),
    },
    {
      id: randomUUID(),
      title: "Revisar correos prioritarios y agenda del día",
      description:
        "Responder mensajes urgentes y confirmar reuniones de la tarde.",
      category: "trabajo",
      priority: "media",
      completed: true,
      dueTime: "09:00",
      createdAt: isoOffset(120),
      updatedAt: isoOffset(60),
    },
    {
      id: randomUUID(),
      title: "Regar las plantas de la terraza",
      category: "casa",
      priority: "baja",
      completed: true,
      dueTime: "08:15",
      createdAt: isoOffset(180),
      updatedAt: isoOffset(90),
    },
  ];
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

async function writeTasksToFile(tasks: Task[]): Promise<void> {
  const tasksFile = getTasksFilePath();
  const dataDir = path.dirname(tasksFile);

  await mkdir(dataDir, { recursive: true });
  const payload = JSON.stringify(tasks, null, 2);
  const tempFile = path.join(
    dataDir,
    `${path.basename(tasksFile)}.${randomUUID()}.tmp`
  );

  await writeFile(tempFile, payload, "utf-8");

  try {
    await rename(tempFile, tasksFile);
  } catch (error) {
    if (
      isNodeError(error) &&
      (error.code === "EPERM" ||
        error.code === "EACCES" ||
        error.code === "EBUSY" ||
        error.code === "EXDEV")
    ) {
      // Fallback seguro en Windows cuando el archivo destino está temporalmente bloqueado
      await writeFile(tasksFile, payload, "utf-8");
      await unlink(tempFile).catch(() => undefined);
      return;
    }

    await unlink(tempFile).catch(() => undefined);
    throw error;
  }
}

async function writeTasksAtomic(tasks: Task[]): Promise<void> {
  if (shouldUseNetlifyBlobs()) {
    try {
      const store = getNetlifyTasksStore();
      await store.setJSON(NETLIFY_TASKS_KEY, tasks);
      return;
    } catch (error) {
      console.error("[tasks-store] Error escribiendo en Netlify Blobs:", error);
      // Fallback to filesystem if Netlify Blobs context is unavailable
    }
  }

  await writeTasksToFile(tasks);
}

async function readTasksUnlocked(): Promise<Task[]> {
  if (shouldUseNetlifyBlobs()) {
    try {
      const store = getNetlifyTasksStore();
      const stored = (await store.get(NETLIFY_TASKS_KEY, {
        type: "json",
      })) as unknown;

      if (Array.isArray(stored)) {
        return stored as Task[];
      }

      const seedTasks = createSeedTasks();
      await store.setJSON(NETLIFY_TASKS_KEY, seedTasks);
      return seedTasks;
    } catch (error) {
      console.error("[tasks-store] Error leyendo en Netlify Blobs (locked):", error);
      // Fallback to filesystem if Netlify Blobs context is unavailable
    }
  }

  const tasksFile = getTasksFilePath();

  try {
    const raw = await readFile(tasksFile, "utf-8");
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error(
        "El archivo de tareas no contiene un arreglo JSON válido."
      );
    }

    return parsed as Task[];
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      const seedTasks = createSeedTasks();
      await writeTasksToFile(seedTasks);
      return seedTasks;
    }
    throw error;
  }
}

async function readTasksSafe(): Promise<Task[]> {
  await writeQueue;

  if (shouldUseNetlifyBlobs()) {
    try {
      const store = getNetlifyTasksStore();
      const stored = (await store.get(NETLIFY_TASKS_KEY, {
        type: "json",
      })) as unknown;

      if (Array.isArray(stored)) {
        return stored as Task[];
      }

      return withWriteLock(async () => readTasksUnlocked());
    } catch (error) {
      console.error("[tasks-store] Error leyendo en Netlify Blobs:", error);
      // Fallback to filesystem if Netlify Blobs context is unavailable
    }
  }

  const tasksFile = getTasksFilePath();

  try {
    const raw = await readFile(tasksFile, "utf-8");
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error(
        "El archivo de tareas no contiene un arreglo JSON válido."
      );
    }

    return parsed as Task[];
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return withWriteLock(async () => readTasksUnlocked());
    }
    throw error;
  }
}

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    const priorityDiff =
      PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    const timeA = Date.parse(a.createdAt) || 0;
    const timeB = Date.parse(b.createdAt) || 0;
    return timeB - timeA;
  });
}

export interface TaskFilters {
  category?: TaskCategory;
  status?: TaskStatusFilter;
  completed?: boolean;
}

export async function listTasks(filters?: TaskFilters): Promise<Task[]> {
  const tasks = await readTasksSafe();

  let completedFilter = filters?.completed;
  if (completedFilter === undefined && filters?.status) {
    if (filters.status === "pending") {
      completedFilter = false;
    } else if (filters.status === "completed") {
      completedFilter = true;
    }
  }

  const filtered = tasks.filter((task) => {
    if (filters?.category && task.category !== filters.category) {
      return false;
    }
    if (
      typeof completedFilter === "boolean" &&
      task.completed !== completedFilter
    ) {
      return false;
    }
    return true;
  });

  return sortTasks(filtered);
}

export const getTasks = listTasks;

export async function getTaskById(id: string): Promise<Task | null> {
  const tasks = await readTasksSafe();
  return tasks.find((task) => task.id === id) ?? null;
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  return withWriteLock(async () => {
    const tasks = await readTasksUnlocked();
    const now = new Date().toISOString();

    const trimmedDescription = input.description?.trim();
    const trimmedDueDate = input.dueDate?.trim();
    const trimmedDueTime = input.dueTime?.trim();

    const newTask: Task = {
      id: randomUUID(),
      title: input.title.trim(),
      ...(trimmedDescription ? { description: trimmedDescription } : {}),
      category: input.category,
      priority: input.priority ?? "media",
      completed: false,
      ...(trimmedDueDate ? { dueDate: trimmedDueDate } : {}),
      ...(trimmedDueTime ? { dueTime: trimmedDueTime } : {}),
      createdAt: now,
      updatedAt: now,
    };

    tasks.push(newTask);
    await writeTasksAtomic(tasks);
    return newTask;
  });
}

export async function updateTask(
  id: string,
  input: UpdateTaskInput
): Promise<Task | null> {
  return withWriteLock(async () => {
    const tasks = await readTasksUnlocked();
    const index = tasks.findIndex((task) => task.id === id);

    if (index === -1) {
      return null;
    }

    const existing = tasks[index];
    const updated: Task = {
      ...existing,
      updatedAt: new Date().toISOString(),
    };

    if (input.title !== undefined) {
      updated.title = input.title.trim();
    }

    if (input.description !== undefined) {
      const trimmedDescription = input.description.trim();
      if (trimmedDescription) {
        updated.description = trimmedDescription;
      } else {
        delete updated.description;
      }
    }

    if (input.category !== undefined) {
      updated.category = input.category;
    }

    if (input.priority !== undefined) {
      updated.priority = input.priority;
    }

    if (input.completed !== undefined) {
      updated.completed = input.completed;
    }

    if (input.dueDate !== undefined) {
      const trimmedDueDate = input.dueDate.trim();
      if (trimmedDueDate) {
        updated.dueDate = trimmedDueDate;
      } else {
        delete updated.dueDate;
      }
    }

    if (input.dueTime !== undefined) {
      const trimmedDueTime = input.dueTime.trim();
      if (trimmedDueTime) {
        updated.dueTime = trimmedDueTime;
      } else {
        delete updated.dueTime;
      }
    }

    tasks[index] = updated;
    await writeTasksAtomic(tasks);
    return updated;
  });
}

export async function deleteTask(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    const tasks = await readTasksUnlocked();
    const index = tasks.findIndex((task) => task.id === id);

    if (index === -1) {
      return false;
    }

    tasks.splice(index, 1);
    await writeTasksAtomic(tasks);
    return true;
  });
}
