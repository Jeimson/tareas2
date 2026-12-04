import type { Task, TaskPeriodFilter } from "@/types/task";

const DATE_RE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayDateString(): string {
  return toLocalDateString(new Date());
}

export function parseLocalDate(dateStr: string): Date | null {
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function getTaskEffectiveDate(task: Task): Date {
  if (task.dueDate) {
    const parsed = parseLocalDate(task.dueDate);
    if (parsed) return parsed;
  }
  const fromCreated = new Date(task.createdAt);
  if (!Number.isNaN(fromCreated.getTime())) {
    return new Date(
      fromCreated.getFullYear(),
      fromCreated.getMonth(),
      fromCreated.getDate()
    );
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function matchesPeriodFilter(
  task: Task,
  period: TaskPeriodFilter,
  referenceDate: Date = new Date()
): boolean {
  if (period === "all") return true;

  const taskDate = getTaskEffectiveDate(task);
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (period === "day") {
    return (
      taskDate.getFullYear() === ref.getFullYear() &&
      taskDate.getMonth() === ref.getMonth() &&
      taskDate.getDate() === ref.getDate()
    );
  }

  if (period === "week") {
    // Semana lunes a domingo que contiene la fecha actual
    const dayOfWeek = ref.getDay(); // 0 = domingo, 1 = lunes...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(ref);
    weekStart.setDate(ref.getDate() + diffToMonday);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    return taskDate >= weekStart && taskDate <= weekEnd;
  }

  // period === "month"
  return (
    taskDate.getFullYear() === ref.getFullYear() &&
    taskDate.getMonth() === ref.getMonth()
  );
}

export function formatTaskDate(dateStr?: string): string {
  if (!dateStr) return "";
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;

  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const diffDays = Math.round(
    (parsed.getTime() - todayMidnight.getTime()) / 86_400_000
  );

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Mañana";
  if (diffDays === -1) return "Ayer";

  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: parsed.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  }).format(parsed);
}

export function formatFullDateTime(isoOrDate?: string): string {
  if (!isoOrDate) return "Sin fecha";
  const parsedLocal = parseLocalDate(isoOrDate);
  if (parsedLocal) {
    return new Intl.DateTimeFormat("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedLocal);
  }
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
