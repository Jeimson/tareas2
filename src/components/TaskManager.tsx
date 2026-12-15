"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { matchesPeriodFilter } from "@/lib/task-dates";
import { useAnimatedOpen } from "@/lib/use-animated-modal";
import type {
  CreateTaskInput,
  DeleteTaskResponse,
  Task,
  TaskCategory,
  TaskPeriodFilter,
  TaskPriority,
  TaskResponse,
  TasksListResponse,
  UpdateTaskInput,
} from "@/types/task";
import CalendarTimePicker from "@/components/CalendarTimePicker";
import FeedbackModal, {
  type FeedbackModalState,
} from "@/components/FeedbackModal";
import InterfaceSwitcher, { type UiStyle } from "@/components/InterfaceSwitcher";
import StatsHeader from "@/components/StatsHeader";
import TaskForm from "@/components/TaskForm";
import TaskCard from "@/components/TaskCard";
import TaskDetailModal from "@/components/TaskDetailModal";
import ThemeToggle from "@/components/ThemeToggle";
import type { AuthUser } from "@/types/auth";

interface TaskManagerProps {
  user?: AuthUser;
  onLogout?: () => Promise<void>;
  uiStyle?: UiStyle;
  onToggleUiStyle?: () => void;
  initialTasks?: Task[] | null;
  onTasksSync?: (tasks: Task[]) => void;
}

type StatusFilter = "all" | "pending" | "completed";
type CategoryFilter = TaskCategory | "all";

interface SnackbarState {
  message: string;
  tone: "info" | "error";
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  alta: 0,
  media: 1,
  baja: 2,
};

const CATEGORY_FILTER_OPTIONS: {
  value: CategoryFilter;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "all",
    label: "Todas",
    activeClass:
      "bg-primary-container text-on-primary-container border-primary/50",
  },
  {
    value: "personal",
    label: "Personal",
    activeClass:
      "bg-cat-personal-container text-cat-personal-on-container border-cat-personal/50",
  },
  {
    value: "trabajo",
    label: "Trabajo",
    activeClass:
      "bg-cat-trabajo-container text-cat-trabajo-on-container border-cat-trabajo/50",
  },
  {
    value: "casa",
    label: "Casa",
    activeClass:
      "bg-cat-casa-container text-cat-casa-on-container border-cat-casa/50",
  },
];

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "completed", label: "Completadas" },
];

const PERIOD_FILTER_OPTIONS: { value: TaskPeriodFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
];

export default function TaskManager({
  user,
  onLogout,
  uiStyle = "m3",
  onToggleUiStyle,
  initialTasks = null,
  onTasksSync,
}: TaskManagerProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks ?? []);
  const [loading, setLoading] = useState(initialTasks === null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [periodFilter, setPeriodFilter] = useState<TaskPeriodFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState<TaskCategory>("personal");
  const [editPriority, setEditPriority] = useState<TaskPriority>("media");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDueTime, setEditDueTime] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(
    null
  );
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);

  const menuDrawer = useAnimatedOpen(menuOpen, 220);
  const editModal = useAnimatedOpen(Boolean(editingTask), 200);

  const showSnackbar = useCallback(
    (message: string, tone: "info" | "error" = "info") => {
      setSnackbar({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!snackbar) return;
    const timer = window.setTimeout(() => setSnackbar(null), 3800);
    return () => window.clearTimeout(timer);
  }, [snackbar]);

  const hasInitialTasksRef = useRef(initialTasks !== null);

  // Keep AppShell shared tasks synced whenever tasks change
  useEffect(() => {
    if (!loading && onTasksSync) {
      onTasksSync(tasks);
    }
  }, [tasks, loading, onTasksSync]);

  // Initial load from GET /api/tasks
  const fetchTasks = useCallback(async () => {
    if (!hasInitialTasksRef.current) {
      setLoading(true);
    }
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("No se pudieron cargar las tareas.");
      }
      const data: TasksListResponse = await response.json();
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
    } catch {
      showSnackbar(
        "No se pudieron cargar las tareas. Recarga la página para reintentar.",
        "error"
      );
    } finally {
      hasInitialTasksRef.current = true;
      setLoading(false);
    }
  }, [showSnackbar]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  // Create task via POST /api/tasks
  const handleCreateTask = useCallback(
    async (input: CreateTaskInput): Promise<boolean> => {
      try {
        const response = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(errData?.error || "Error al crear la tarea.");
        }

        const data: TaskResponse = await response.json();
        setTasks((prev) => [data.task, ...prev]);
        setFeedbackModal({
          message: "Tarea guardada exitosamente",
          tone: "success",
        });
        return true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "No se pudo crear la tarea.";
        showSnackbar(msg, "error");
        return false;
      }
    },
    [showSnackbar]
  );

  // Optimistic toggle via PATCH /api/tasks/[id] with item-level rollback
  const handleToggleTask = useCallback(
    async (task: Task) => {
      const nextCompleted = !task.completed;

      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                completed: nextCompleted,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );

      try {
        const payload: UpdateTaskInput = { completed: nextCompleted };
        const response = await fetch(
          `/api/tasks/${encodeURIComponent(task.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );

        if (!response.ok) {
          throw new Error("No se pudo actualizar el estado de la tarea.");
        }

        const data: TaskResponse = await response.json();
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? data.task : item))
        );
      } catch {
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? task : item))
        );
        showSnackbar(
          "No se pudo actualizar la tarea. Se restauró su estado anterior.",
          "error"
        );
      }
    },
    [showSnackbar]
  );

  // Delete task via DELETE /api/tasks/[id]
  const handleDeleteTask = useCallback(
    async (id: string) => {
      setDeletingIds((prev) => ({ ...prev, [id]: true }));
      try {
        const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          throw new Error("No se pudo eliminar la tarea.");
        }

        const data: DeleteTaskResponse = await response.json();
        if (data.deleted) {
          setTasks((prev) => prev.filter((item) => item.id !== id));
          setFeedbackModal({
            message: "Tarea eliminada exitosamente",
            tone: "danger",
          });
        }
      } catch {
        showSnackbar("No se pudo eliminar la tarea. Intenta de nuevo.", "error");
      } finally {
        setDeletingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    },
    [showSnackbar]
  );

  const handleStartEdit = useCallback((task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditCategory(task.category);
    setEditPriority(task.priority);
    setEditDueDate(task.dueDate ?? "");
    setEditDueTime(task.dueTime ?? "");
    setEditError(null);
  }, []);

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError("Escribe un título para la tarea.");
      return;
    }

    setEditSubmitting(true);
    setEditError(null);
    try {
      const payload: UpdateTaskInput = {
        title: trimmedTitle,
        description: editDescription.trim(),
        category: editCategory,
        priority: editPriority,
        dueDate: editDueDate.trim(),
        dueTime: editDueTime.trim(),
      };
      const response = await fetch(
        `/api/tasks/${encodeURIComponent(editingTask.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error || "No se pudo actualizar la tarea.");
      }

      const data: TaskResponse = await response.json();
      setTasks((prev) =>
        prev.map((item) => (item.id === editingTask.id ? data.task : item))
      );
      setEditingTask(null);
      setFeedbackModal({
        message: "Tarea editada exitosamente",
        tone: "success",
      });
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "No se pudo editar la tarea."
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  // Filtered and smart-sorted tasks
  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (!matchesPeriodFilter(task, periodFilter)) {
          return false;
        }
        if (categoryFilter !== "all" && task.category !== categoryFilter) {
          return false;
        }
        if (statusFilter === "pending" && task.completed) {
          return false;
        }
        if (statusFilter === "completed" && !task.completed) {
          return false;
        }
        if (query) {
          const inTitle = task.title.toLowerCase().includes(query);
          const inDesc = (task.description ?? "").toLowerCase().includes(query);
          if (!inTitle && !inDesc) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) {
          return a.completed ? 1 : -1;
        }
        const prioDiff =
          PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (prioDiff !== 0) return prioDiff;

        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueTime && b.dueTime) {
          return a.dueTime.localeCompare(b.dueTime);
        }
        if (a.dueTime) return -1;
        if (b.dueTime) return 1;

        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, periodFilter, categoryFilter, statusFilter, searchQuery]);

  const periodCounts = useMemo(
    () => ({
      all: tasks.length,
      day: tasks.filter((t) => matchesPeriodFilter(t, "day")).length,
      week: tasks.filter((t) => matchesPeriodFilter(t, "week")).length,
      month: tasks.filter((t) => matchesPeriodFilter(t, "month")).length,
    }),
    [tasks]
  );

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  const categoryCounts = useMemo(
    () => ({
      all: tasks.length,
      personal: tasks.filter((t) => t.category === "personal").length,
      trabajo: tasks.filter((t) => t.category === "trabajo").length,
      casa: tasks.filter((t) => t.category === "casa").length,
    }),
    [tasks]
  );

  const completedCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  const hasActiveFilters =
    periodFilter !== "all" ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    searchQuery.trim().length > 0;

  return (
    <div className="relative z-10">
      {/* Sticky M3 Glass Top App Bar */}
      <nav
        aria-label="Barra superior de Flujo Diario"
        className="sticky top-0 z-30 border-b border-outline-variant/40 bg-surface/75 backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Menu Button + Brand Mark */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Abrir menú de navegación"
              aria-expanded={menuOpen}
              className="m3-state-layer flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant/60 bg-surface-container-low text-on-surface-variant transition-colors hover:border-outline hover:text-on-surface"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M9 11l3 3L21 5" />
                <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
              </svg>
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-on-surface">
              Gestión de Tareas
            </span>
          </div>

          {/* Right Controls: Live Progress Pill + User + Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-outline-variant/50 bg-surface-container-low px-3.5 py-1.5 text-xs text-on-surface-variant md:inline-flex">
              <span className="font-semibold tabular-nums text-on-surface">
                {loading ? "–" : `${completedCount}/${tasks.length}`}
              </span>
              <span>completadas</span>
            </div>

            {user && (
              <div className="flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-container-low py-1 pl-1.5 pr-3 text-xs font-medium text-on-surface">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-container text-[11px] font-semibold text-on-primary-container">
                  {user.avatarInitials}
                </span>
                <span className="hidden sm:inline">{user.displayName}</span>
              </div>
            )}

            {onToggleUiStyle && (
              <InterfaceSwitcher
                uiStyle={uiStyle}
                onToggleUiStyle={onToggleUiStyle}
                variant="m3"
              />
            )}

            <ThemeToggle />

            {onLogout && (
              <button
                type="button"
                disabled={loggingOut}
                onClick={async () => {
                  setLoggingOut(true);
                  await onLogout();
                }}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="m3-state-layer inline-flex h-10 items-center gap-1.5 rounded-full border border-outline-variant/60 bg-surface-container-low px-3 text-xs font-medium text-on-surface-variant transition-colors hover:border-outline hover:text-on-surface disabled:opacity-60"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="hidden sm:inline">Salir</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* M3 Slide-out Navigation Menu (Día / Semana / Mes + Categorías) */}
      {menuDrawer.mounted && (
        <div
          className={`fixed inset-0 z-50 flex transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            menuDrawer.visible ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Menú de tareas por período y categoría"
        >
          <div
            className="fixed inset-0 bg-surface-dim/65 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            className={`m3-elevation-2 relative z-10 flex h-full w-72 flex-col border-r border-outline-variant/50 bg-surface-container p-5 transition-transform duration-200 ease-out motion-reduce:transition-none ${
              menuDrawer.visible ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className="font-display text-base font-semibold text-on-surface">
                Menú
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Cerrar menú"
                className="m3-state-layer flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto">
              <div>
                <p className="mb-2 px-3 text-xs font-medium text-on-surface-variant">
                  Por período
                </p>
                <div className="space-y-1">
                  {PERIOD_FILTER_OPTIONS.map((opt) => {
                    const active = periodFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setPeriodFilter(opt.value);
                          setMenuOpen(false);
                        }}
                        className={`m3-state-layer flex w-full items-center justify-between rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? "bg-primary-container text-on-primary-container"
                            : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                        }`}
                      >
                        <span>
                          {opt.value === "all"
                            ? "Todas las tareas"
                            : `Tareas por ${opt.label.toLowerCase()}`}
                        </span>
                        <span className="tabular-nums text-xs opacity-80">
                          {periodCounts[opt.value]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 px-3 text-xs font-medium text-on-surface-variant">
                  Categorías
                </p>
                <div className="space-y-1">
                  {CATEGORY_FILTER_OPTIONS.map((opt) => {
                    const active = categoryFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setCategoryFilter(opt.value);
                          setMenuOpen(false);
                        }}
                        className={`m3-state-layer flex w-full items-center justify-between rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? "bg-primary-container text-on-primary-container"
                            : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="tabular-nums text-xs opacity-80">
                          {categoryCounts[opt.value]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {/* Greeting + Progress Ring + Category Breakdown */}
        <StatsHeader
          tasks={tasks}
          loading={loading}
          activeCategory={categoryFilter}
          onSelectCategory={setCategoryFilter}
          userName={user?.displayName}
        />

        {/* Quick Create Task Form + Mobile FAB */}
        <TaskForm
          onCreateTask={handleCreateTask}
          defaultCategory={
            categoryFilter === "all" ? "personal" : categoryFilter
          }
        />

        {/* M3 Filter & Search Toolbar */}
        <section
          aria-label="Filtros y búsqueda de tareas"
          className="space-y-3.5 rounded-[28px] border border-outline-variant/40 bg-surface-container-low/90 p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título o descripción..."
                aria-label="Buscar tareas"
                className="w-full rounded-full border border-outline-variant/55 bg-surface-container py-2 pl-10 pr-9 text-sm text-on-surface placeholder:text-on-surface-variant/65 transition-colors focus:border-primary focus:bg-surface-container-lowest focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* M3 Segmented Control for Status */}
            <div
              role="group"
              aria-label="Filtrar por estado"
              className="inline-flex rounded-full border border-outline-variant/60 bg-surface-container p-1"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.value)}
                    className={`flex-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 sm:flex-none ${
                      active
                        ? "bg-primary-container text-on-primary-container"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Period Filter Buttons (Día / Semana / Mes) on Main Screen */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/35 pb-3">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar tareas por período"
            >
              {PERIOD_FILTER_OPTIONS.map((opt) => {
                const active = periodFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriodFilter(opt.value)}
                    className={`m3-state-layer inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-primary/55 bg-primary-container text-on-primary-container"
                        : "border-outline-variant/55 bg-surface-container text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="tabular-nums opacity-80">
                      {periodCounts[opt.value]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar por categoría"
            >
              {CATEGORY_FILTER_OPTIONS.map((opt) => {
                const active = categoryFilter === opt.value;
                const count = categoryCounts[opt.value];
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(opt.value)}
                    className={`m3-state-layer inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? opt.activeClass
                        : "border-outline-variant/55 bg-surface-container text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="tabular-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setPeriodFilter("all");
                  setCategoryFilter("all");
                  setStatusFilter("all");
                  setSearchQuery("");
                }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </section>

        {/* Tasks List / Skeleton / Empty State */}
        <section aria-label="Lista de tareas" className="space-y-3">
          {loading ? (
            <div
              className="space-y-3"
              role="status"
              aria-label="Cargando tareas"
            >
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-outline-variant/35 bg-surface-container-low p-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="m3-shimmer mt-0.5 h-6 w-6 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2.5">
                      <div className="m3-shimmer h-4 w-2/3 rounded-full" />
                      <div className="m3-shimmer h-3 w-1/2 rounded-full" />
                      <div className="flex gap-2 pt-1">
                        <div className="m3-shimmer h-5 w-20 rounded-full" />
                        <div className="m3-shimmer h-5 w-24 rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="animate-m3-reveal flex flex-col items-center justify-center rounded-[28px] border border-dashed border-outline-variant/60 bg-surface-container-low/60 px-6 py-14 text-center">
              {/* Theme-Adaptive M3 Empty State Illustration */}
              <svg
                viewBox="0 0 120 120"
                fill="none"
                className="mb-4 h-24 w-24"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="var(--md-surface-container)"
                  stroke="var(--md-outline-variant)"
                  strokeWidth="1.5"
                />
                <rect
                  x="36"
                  y="34"
                  width="48"
                  height="54"
                  rx="10"
                  fill="var(--md-surface-container-high)"
                  stroke="var(--md-primary)"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
                <path
                  d="M47 50h26M47 61h18M47 72h22"
                  stroke="var(--md-on-surface-variant)"
                  strokeOpacity="0.55"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx="82"
                  cy="80"
                  r="14"
                  fill="var(--md-primary-container)"
                />
                <path
                  d="M76.5 80.5 80 84l7.5-8"
                  stroke="var(--md-on-primary-container)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <h3 className="font-display text-base font-semibold text-on-surface">
                {hasActiveFilters
                  ? "No hay tareas con estos filtros"
                  : "Tu día está despejado"}
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-on-surface-variant">
                {hasActiveFilters
                  ? "Cambia la categoría, el estado o limpia la búsqueda para ver tus demás tareas."
                  : "Agrega tu primera tarea arriba para organizar objetivos de Personal, Trabajo y Casa."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setPeriodFilter("all");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                  className="m3-state-layer mt-5 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container transition-colors"
                >
                  Ver todas las tareas
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1 text-xs text-on-surface-variant">
                <span>
                  Mostrando{" "}
                  <strong className="font-semibold tabular-nums text-on-surface">
                    {filteredTasks.length}
                  </strong>{" "}
                  {filteredTasks.length === 1 ? "tarea" : "tareas"}
                </span>
                {statusFilter === "all" && (
                  <span>Ordenadas por prioridad y horario</span>
                )}
              </div>

              {filteredTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggle={handleToggleTask}
                  onDelete={handleDeleteTask}
                  onEdit={handleStartEdit}
                  onSelect={(item) => setSelectedTaskId(item.id)}
                  isDeleting={Boolean(deletingIds[task.id])}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* M3 Edit Task Modal */}
      {editModal.mounted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="m3-edit-task-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTask(null);
          }}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-surface-dim/75 p-4 backdrop-blur-sm transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            editModal.visible ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div
            className={`m3-elevation-2 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-outline-variant/55 bg-surface-container p-6 transition-all duration-200 ease-out motion-reduce:transition-none ${
              editModal.visible
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-3 scale-95 opacity-0"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="m3-edit-task-title"
                className="font-display text-lg font-semibold text-on-surface"
              >
                Editar tarea
              </h2>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                aria-label="Cerrar edición"
                className="m3-state-layer flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label
                  htmlFor="m3-edit-title"
                  className="mb-1.5 block text-xs font-medium text-on-surface-variant"
                >
                  Título
                </label>
                <input
                  id="m3-edit-title"
                  type="text"
                  maxLength={140}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="m3-edit-desc"
                  className="mb-1.5 block text-xs font-medium text-on-surface-variant"
                >
                  Descripción
                </label>
                <textarea
                  id="m3-edit-desc"
                  rows={3}
                  maxLength={500}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="m3-edit-category"
                    className="mb-1.5 block text-xs font-medium text-on-surface-variant"
                  >
                    Categoría
                  </label>
                  <select
                    id="m3-edit-category"
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as TaskCategory)
                    }
                    className="w-full rounded-xl border border-outline-variant/60 bg-surface-container-low px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="personal">Personal</option>
                    <option value="trabajo">Trabajo</option>
                    <option value="casa">Casa</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="m3-edit-priority"
                    className="mb-1.5 block text-xs font-medium text-on-surface-variant"
                  >
                    Prioridad
                  </label>
                  <select
                    id="m3-edit-priority"
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(e.target.value as TaskPriority)
                    }
                    className="w-full rounded-xl border border-outline-variant/60 bg-surface-container-low px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="alta">Alta</option>
                    <option value="media">Media</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>
              </div>

              <CalendarTimePicker
                dueDate={editDueDate}
                dueTime={editDueTime}
                onChangeDate={setEditDueDate}
                onChangeTime={setEditDueTime}
                disabled={editSubmitting}
                variant="m3"
              />

              {editError && (
                <p role="alert" className="text-xs font-medium text-error">
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-outline-variant/35 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="rounded-full px-4 py-2 text-sm font-medium text-on-surface-variant hover:text-on-surface"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="m3-state-layer rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary-bright disabled:opacity-60"
                >
                  {editSubmitting ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Task Detail Modal */}
      <TaskDetailModal
        task={selectedTask}
        onClose={() => setSelectedTaskId(null)}
        onToggle={handleToggleTask}
        onDelete={handleDeleteTask}
        onEdit={handleStartEdit}
        isDeleting={selectedTask ? Boolean(deletingIds[selectedTask.id]) : false}
        variant="m3"
      />

      {/* Centered Feedback Modal (Success Green / Delete Red) */}
      <FeedbackModal
        state={feedbackModal}
        onClose={() => setFeedbackModal(null)}
        variant="m3"
      />

      {/* M3 Snackbar */}
      {snackbar && (
        <div
          role={snackbar.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className="fixed bottom-6 left-4 right-24 z-40 sm:left-1/2 sm:right-auto sm:-translate-x-1/2"
        >
          <div
            className={`animate-snackbar m3-elevation-2 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
              snackbar.tone === "error"
                ? "border-error/40 bg-error-container text-on-error-container"
                : "border-outline-variant/60 bg-surface-container-highest text-on-surface"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {snackbar.tone === "error" ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4 shrink-0 text-error"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v5M12 16h.01" strokeLinecap="round" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                >
                  <path d="M5 13l4 4L19 7" />
                </svg>
              )}
              <span>{snackbar.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setSnackbar(null)}
              aria-label="Cerrar notificación"
              className="rounded-full p-1 opacity-75 transition-opacity hover:opacity-100"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
