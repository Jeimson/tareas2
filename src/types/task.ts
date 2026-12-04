export type TaskCategory = "personal" | "trabajo" | "casa";

export type TaskPriority = "alta" | "media" | "baja";

export type TaskPeriodFilter = "all" | "day" | "week" | "month";

export interface Task {
  id: string;
  title: string;
  description?: string;
  category: TaskCategory;
  priority: TaskPriority;
  completed: boolean;
  dueDate?: string;
  dueTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  category: TaskCategory;
  priority?: TaskPriority;
  dueDate?: string;
  dueTime?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  completed?: boolean;
  dueDate?: string;
  dueTime?: string;
}

export interface TasksListResponse {
  tasks: Task[];
}

export interface TaskResponse {
  task: Task;
}

export interface DeleteTaskResponse {
  deleted: boolean;
  id: string;
}

export interface ApiErrorResponse {
  error: string;
}

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  "personal",
  "trabajo",
  "casa",
] as const;

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  "alta",
  "media",
  "baja",
] as const;
