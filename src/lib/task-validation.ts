import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  type CreateTaskInput,
  type TaskCategory,
  type TaskPriority,
  type UpdateTaskInput,
} from "@/types/task";

export const MAX_TITLE_LENGTH = 140;
export const MAX_DESCRIPTION_LENGTH = 500;
export const DUE_DATE_REGEX = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const DUE_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TASK_STATUS_FILTERS = ["pending", "completed", "all"] as const;
export type TaskStatusFilter = (typeof TASK_STATUS_FILTERS)[number];

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidCategory(value: unknown): value is TaskCategory {
  return (
    typeof value === "string" &&
    (TASK_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isValidPriority(value: unknown): value is TaskPriority {
  return (
    typeof value === "string" &&
    (TASK_PRIORITIES as readonly string[]).includes(value)
  );
}

export function isValidStatusFilter(value: unknown): value is TaskStatusFilter {
  return (
    typeof value === "string" &&
    (TASK_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

export function isValidDueDate(value: string): boolean {
  const match = DUE_DATE_REGEX.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isValidDueTime(value: string): boolean {
  return DUE_TIME_REGEX.test(value);
}

export function validateCreateTaskPayload(
  body: unknown
): ValidationResult<CreateTaskInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      error: "El cuerpo de la solicitud debe ser un objeto JSON.",
    };
  }

  const { title, category, priority, description, dueDate, dueTime } = body;

  if (typeof title !== "string" || title.trim().length === 0) {
    return {
      ok: false,
      error: "El título es obligatorio y no puede estar vacío.",
    };
  }

  const trimmedTitle = title.trim();
  if (trimmedTitle.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `El título no puede superar los ${MAX_TITLE_LENGTH} caracteres.`,
    };
  }

  if (!isValidCategory(category)) {
    return {
      ok: false,
      error: `Categoría inválida. Valores permitidos: ${TASK_CATEGORIES.join(", ")}.`,
    };
  }

  let validatedPriority: TaskPriority = "media";
  if (priority !== undefined) {
    if (!isValidPriority(priority)) {
      return {
        ok: false,
        error: `Prioridad inválida. Valores permitidos: ${TASK_PRIORITIES.join(", ")}.`,
      };
    }
    validatedPriority = priority;
  }

  let validatedDescription: string | undefined;
  if (description !== undefined) {
    if (typeof description !== "string") {
      return {
        ok: false,
        error: "La descripción debe ser una cadena de texto.",
      };
    }
    const trimmedDescription = description.trim();
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      return {
        ok: false,
        error: `La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres.`,
      };
    }
    if (trimmedDescription.length > 0) {
      validatedDescription = trimmedDescription;
    }
  }

  let validatedDueDate: string | undefined;
  if (dueDate !== undefined) {
    if (typeof dueDate !== "string") {
      return {
        ok: false,
        error: "La fecha (dueDate) debe ser una cadena de texto.",
      };
    }
    const trimmedDueDate = dueDate.trim();
    if (trimmedDueDate.length > 0) {
      if (!isValidDueDate(trimmedDueDate)) {
        return {
          ok: false,
          error: "La fecha (dueDate) debe tener el formato válido YYYY-MM-DD.",
        };
      }
      validatedDueDate = trimmedDueDate;
    }
  }

  let validatedDueTime: string | undefined;
  if (dueTime !== undefined) {
    if (typeof dueTime !== "string") {
      return {
        ok: false,
        error: "La hora sugerida (dueTime) debe ser una cadena de texto.",
      };
    }
    const trimmedDueTime = dueTime.trim();
    if (trimmedDueTime.length > 0) {
      if (!isValidDueTime(trimmedDueTime)) {
        return {
          ok: false,
          error:
            "La hora sugerida (dueTime) debe tener el formato HH:MM (00:00 a 23:59).",
        };
      }
      validatedDueTime = trimmedDueTime;
    }
  }

  return {
    ok: true,
    data: {
      title: trimmedTitle,
      category,
      priority: validatedPriority,
      ...(validatedDescription !== undefined
        ? { description: validatedDescription }
        : {}),
      ...(validatedDueDate !== undefined ? { dueDate: validatedDueDate } : {}),
      ...(validatedDueTime !== undefined ? { dueTime: validatedDueTime } : {}),
    },
  };
}

export function validateUpdateTaskPayload(
  body: unknown
): ValidationResult<UpdateTaskInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      error: "El cuerpo de la solicitud debe ser un objeto JSON.",
    };
  }

  const updateInput: UpdateTaskInput = {};
  let hasUpdatableField = false;

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length === 0) {
      return {
        ok: false,
        error: "El título debe ser una cadena de texto no vacía.",
      };
    }
    const trimmedTitle = body.title.trim();
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      return {
        ok: false,
        error: `El título no puede superar los ${MAX_TITLE_LENGTH} caracteres.`,
      };
    }
    updateInput.title = trimmedTitle;
    hasUpdatableField = true;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string") {
      return {
        ok: false,
        error: "La descripción debe ser una cadena de texto.",
      };
    }
    const trimmedDescription = body.description.trim();
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      return {
        ok: false,
        error: `La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres.`,
      };
    }
    updateInput.description = trimmedDescription;
    hasUpdatableField = true;
  }

  if (body.category !== undefined) {
    if (!isValidCategory(body.category)) {
      return {
        ok: false,
        error: `Categoría inválida. Valores permitidos: ${TASK_CATEGORIES.join(", ")}.`,
      };
    }
    updateInput.category = body.category;
    hasUpdatableField = true;
  }

  if (body.priority !== undefined) {
    if (!isValidPriority(body.priority)) {
      return {
        ok: false,
        error: `Prioridad inválida. Valores permitidos: ${TASK_PRIORITIES.join(", ")}.`,
      };
    }
    updateInput.priority = body.priority;
    hasUpdatableField = true;
  }

  if (body.completed !== undefined) {
    if (typeof body.completed !== "boolean") {
      return {
        ok: false,
        error: "El campo completed debe ser un valor booleano.",
      };
    }
    updateInput.completed = body.completed;
    hasUpdatableField = true;
  }

  if (body.dueDate !== undefined) {
    if (typeof body.dueDate !== "string") {
      return {
        ok: false,
        error: "La fecha (dueDate) debe ser una cadena de texto.",
      };
    }
    const trimmedDueDate = body.dueDate.trim();
    if (trimmedDueDate.length > 0 && !isValidDueDate(trimmedDueDate)) {
      return {
        ok: false,
        error: "La fecha (dueDate) debe tener el formato válido YYYY-MM-DD.",
      };
    }
    updateInput.dueDate = trimmedDueDate;
    hasUpdatableField = true;
  }

  if (body.dueTime !== undefined) {
    if (typeof body.dueTime !== "string") {
      return {
        ok: false,
        error: "La hora sugerida (dueTime) debe ser una cadena de texto.",
      };
    }
    const trimmedDueTime = body.dueTime.trim();
    if (trimmedDueTime.length > 0 && !isValidDueTime(trimmedDueTime)) {
      return {
        ok: false,
        error:
          "La hora sugerida (dueTime) debe tener el formato HH:MM (00:00 a 23:59).",
      };
    }
    updateInput.dueTime = trimmedDueTime;
    hasUpdatableField = true;
  }

  if (!hasUpdatableField) {
    return {
      ok: false,
      error: "Debes proporcionar al menos un campo válido para actualizar.",
    };
  }

  return { ok: true, data: updateInput };
}
