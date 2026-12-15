"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import CalendarTimePicker from "@/components/CalendarTimePicker";
import FeedbackModal, {
  type FeedbackModalState,
} from "@/components/FeedbackModal";
import InterfaceSwitcher, { type UiStyle } from "@/components/InterfaceSwitcher";
import ShadcnCalendarView from "@/components/shadcn/ShadcnCalendarView";
import ShadcnDashboardCharts from "@/components/shadcn/ShadcnDashboardCharts";
import ShadcnFacetedFilter from "@/components/shadcn/ShadcnFacetedFilter";
import ShadcnTablePagination from "@/components/shadcn/ShadcnTablePagination";
import TaskDetailModal from "@/components/TaskDetailModal";
import ThemeToggle from "@/components/ThemeToggle";
import {
  formatTaskDate,
  getTodayDateString,
  matchesPeriodFilter,
  toLocalDateString,
} from "@/lib/task-dates";
import { useAnimatedOpen } from "@/lib/use-animated-modal";
import type { AuthUser } from "@/types/auth";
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

interface ShadcnTaskDashboardProps {
  user: AuthUser;
  onLogout: () => Promise<void>;
  uiStyle: UiStyle;
  onToggleUiStyle: () => void;
  initialTasks?: Task[] | null;
  onTasksSync?: (tasks: Task[]) => void;
}

type StatusFilter = "all" | "pending" | "completed";
type CategoryFilter = TaskCategory | "all";

interface ToastState {
  message: string;
  tone: "default" | "error";
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  alta: 0,
  media: 1,
  baja: 2,
};

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  personal: "Personal",
  trabajo: "Trabajo",
  casa: "Casa",
};

const CATEGORY_BG_COLORS: Record<TaskCategory, string> = {
  personal: "#9b72f8",
  trabajo: "#4f94f8",
  casa: "#2ec290",
};

const CATEGORY_DOT_COLORS: Record<TaskCategory, string> = {
  personal: "#9b72f8",
  trabajo: "#4f94f8",
  casa: "#2ec290",
};

function CategoryIcon({
  category,
  className = "h-3.5 w-3.5",
}: {
  category: TaskCategory;
  className?: string;
}) {
  if (category === "personal") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
    );
  }
  if (category === "trabajo") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <rect x="3" y="7" width="18" height="13" rx="2.5" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};

const PERIOD_OPTIONS: { value: TaskPeriodFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
];

export default function ShadcnTaskDashboard({
  user,
  onLogout,
  uiStyle,
  onToggleUiStyle,
  initialTasks = null,
  onTasksSync,
}: ShadcnTaskDashboardProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks ?? []);
  const [loading, setLoading] = useState(initialTasks === null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<
    "dashboard" | "tasks" | "calendar"
  >("dashboard");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [periodSectionOpen, setPeriodSectionOpen] = useState(true);
  const [statusSectionOpen, setStatusSectionOpen] = useState(true);
  const [categorySectionOpen, setCategorySectionOpen] = useState(true);
  const [categoryFilters, setCategoryFilters] = useState<TaskCategory[]>([]);
  const [statusFilters, setStatusFilters] = useState<
    ("pending" | "completed")[]
  >([]);
  const [priorityFilters, setPriorityFilters] = useState<TaskPriority[]>([]);
  const [periodFilter, setPeriodFilter] = useState<TaskPeriodFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const mobileSidebarAnim = useAnimatedOpen(mobileMenuOpen, 300);
  const mutateDrawerAnim = useAnimatedOpen(drawerOpen, 220);

  // Create form state inside Shadcn Drawer
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>("personal");
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [dueDate, setDueDate] = useState(() => getTodayDateString());
  const [dueTime, setDueTime] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        setMobileMenuOpen(false);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const hasInitialTasksRef = useRef(initialTasks !== null);

  useEffect(() => {
    if (!loading && onTasksSync) {
      onTasksSync(tasks);
    }
  }, [tasks, loading, onTasksSync]);

  const fetchTasks = useCallback(async () => {
    if (!hasInitialTasksRef.current) {
      setLoading(true);
    }
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (!response.ok) throw new Error("Error al cargar tareas");
      const data: TasksListResponse = await response.json();
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
    } catch {
      showToast("No se pudieron cargar las tareas.", "error");
    } finally {
      hasInitialTasksRef.current = true;
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  const handleOpenDrawer = (presetDate?: string) => {
    setEditingTaskId(null);
    setTitle("");
    setDescription("");
    setCategory(categoryFilters.length === 1 ? categoryFilters[0] : "personal");
    setPriority("media");
    setDueDate(presetDate ?? getTodayDateString());
    setDueTime("");
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleStartEdit = (task: Task) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description ?? "");
    setCategory(task.category);
    setPriority(task.priority);
    setDueDate(task.dueDate ?? "");
    setDueTime(task.dueTime ?? "");
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleSaveTaskSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Escribe un título para la tarea.");
      return;
    }
    if (trimmedTitle.length > 140) {
      setFormError("El título no puede superar los 140 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingTaskId) {
        const updatePayload: UpdateTaskInput = {
          title: trimmedTitle,
          description: description.trim(),
          category,
          priority,
          dueDate: dueDate.trim(),
          dueTime: dueTime.trim(),
        };
        const response = await fetch(
          `/api/tasks/${encodeURIComponent(editingTaskId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatePayload),
          }
        );

        if (!response.ok) {
          const err = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(err?.error || "No se pudo editar la tarea.");
        }

        const data: TaskResponse = await response.json();
        setTasks((prev) =>
          prev.map((item) => (item.id === editingTaskId ? data.task : item))
        );
        setDrawerOpen(false);
        setEditingTaskId(null);
        setFeedbackModal({
          message: "Tarea editada exitosamente",
          tone: "success",
        });
      } else {
        const createPayload: CreateTaskInput = {
          title: trimmedTitle,
          category,
          priority,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(dueDate.trim() ? { dueDate: dueDate.trim() } : {}),
          ...(dueTime.trim() ? { dueTime: dueTime.trim() } : {}),
        };

        const response = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(createPayload),
        });

        if (!response.ok) {
          const err = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(err?.error || "No se pudo crear la tarea.");
        }

        const data: TaskResponse = await response.json();
        setTasks((prev) => [data.task, ...prev]);
        setTitle("");
        setDescription("");
        setDueDate(getTodayDateString());
        setDueTime("");
        setPriority("media");
        setDrawerOpen(false);
        setFeedbackModal({
          message: "Tarea guardada exitosamente",
          tone: "success",
        });
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "No se pudo guardar la tarea."
      );
    } finally {
      setSubmitting(false);
    }
  };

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
        if (!response.ok) throw new Error();
        const data: TaskResponse = await response.json();
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? data.task : item))
        );
      } catch {
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? task : item))
        );
        showToast("No se pudo actualizar la tarea.", "error");
      }
    },
    [showToast]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      setDeletingIds((prev) => ({ ...prev, [id]: true }));
      try {
        const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error();
        const data: DeleteTaskResponse = await response.json();
        if (data.deleted) {
          setTasks((prev) => prev.filter((item) => item.id !== id));
          setConfirmDeleteId(null);
          setFeedbackModal({
            message: "Tarea eliminada exitosamente",
            tone: "danger",
          });
        }
      } catch {
        showToast("No se pudo eliminar la tarea.", "error");
      } finally {
        setDeletingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    },
    [showToast]
  );

  const todayDateStr = getTodayDateString();

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks
      .filter((task) => {
        if (activeSection === "dashboard") {
          const createdDate = new Date(task.createdAt);
          if (
            Number.isNaN(createdDate.getTime()) ||
            toLocalDateString(createdDate) !== todayDateStr
          ) {
            return false;
          }
        }
        if (!matchesPeriodFilter(task, periodFilter)) return false;
        if (
          categoryFilters.length > 0 &&
          !categoryFilters.includes(task.category)
        ) {
          return false;
        }
        if (statusFilters.length > 0) {
          const taskStatus = task.completed ? "completed" : "pending";
          if (!statusFilters.includes(taskStatus)) return false;
        }
        if (
          priorityFilters.length > 0 &&
          !priorityFilters.includes(task.priority)
        ) {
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
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const prioDiff =
          PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (prioDiff !== 0) return prioDiff;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
        if (a.dueTime) return -1;
        if (b.dueTime) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    tasks,
    activeSection,
    todayDateStr,
    periodFilter,
    categoryFilters,
    statusFilters,
    priorityFilters,
    searchQuery,
  ]);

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

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const highPriorityPending = tasks.filter(
      (t) => !t.completed && t.priority === "alta"
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      total,
      completed,
      pending,
      highPriorityPending,
      pct,
      byCat: {
        personal: tasks.filter((t) => t.category === "personal").length,
        trabajo: tasks.filter((t) => t.category === "trabajo").length,
        casa: tasks.filter((t) => t.category === "casa").length,
      },
      byPriority: {
        alta: tasks.filter((t) => t.priority === "alta").length,
        media: tasks.filter((t) => t.priority === "media").length,
        baja: tasks.filter((t) => t.priority === "baja").length,
      },
    };
  }, [tasks]);

  const hasActiveFilters =
    periodFilter !== "all" ||
    categoryFilters.length > 0 ||
    statusFilters.length > 0 ||
    priorityFilters.length > 0 ||
    searchQuery.trim().length > 0;

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeSection,
    periodFilter,
    categoryFilters,
    statusFilters,
    priorityFilters,
    searchQuery,
    pageSize,
  ]);

  const paginatedTasks = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredTasks.slice(start, start + pageSize);
  }, [filteredTasks, safeCurrentPage, pageSize]);

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Sidebar Header (h-16 aligned with dashboard header) */}
      <div
        className={`flex h-16 items-center border-b ${
          collapsed ? "justify-center px-2" : "gap-2.5 px-4"
        }`}
      >
        <div
          title="Gestión de Tareas"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
          style={{
            backgroundColor: "var(--sm-primary)",
            color: "var(--sm-primary-foreground)",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M9 11l3 3L21 5" />
            <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
          </svg>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="sm-font-heading truncate text-sm font-semibold leading-tight">
              Gestión de Tareas
            </p>
            <p
              className="truncate text-[11px]"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              Más Productivo y Proactivo
            </p>
          </div>
        )}
      </div>

      {/* Navigation Groups */}
      <div
        className={`flex-1 overflow-y-auto py-4 ${
          collapsed ? "space-y-4 px-2" : "space-y-5 px-3"
        }`}
      >
        {/* Primary Actions: Dashboard, Ver Tareas & Calendario */}
        <div className="space-y-1 border-b pb-4">
          <button
            type="button"
            title="Dashboard"
            aria-label="Dashboard"
            onClick={() => {
              setActiveSection("dashboard");
              setPeriodFilter("all");
              setCategoryFilters([]);
              setStatusFilters([]);
              setPriorityFilters([]);
              setSearchQuery("");
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`sm-focus-ring flex items-center rounded-md text-sm font-medium transition-colors hover:bg-[var(--sm-sidebar-accent)] hover:text-[var(--sm-sidebar-accent-foreground)] ${
              collapsed
                ? "mx-auto h-9 w-9 justify-center p-0"
                : "w-full gap-2.5 px-2.5 py-2"
            }`}
            style={{
              backgroundColor:
                activeSection === "dashboard"
                  ? "var(--sm-sidebar-accent)"
                  : "transparent",
              color:
                activeSection === "dashboard"
                  ? "var(--sm-sidebar-accent-foreground)"
                  : "var(--sm-foreground)",
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="9" rx="1.5" />
              <rect x="14" y="3" width="7" height="5" rx="1.5" />
              <rect x="14" y="12" width="7" height="9" rx="1.5" />
              <rect x="3" y="16" width="7" height="5" rx="1.5" />
            </svg>
            {!collapsed && <span>Dashboard</span>}
          </button>

          <button
            type="button"
            title="Ver Tareas"
            aria-label="Ver Tareas"
            onClick={() => {
              setActiveSection("tasks");
              setPeriodFilter("all");
              setCategoryFilters([]);
              setStatusFilters([]);
              setPriorityFilters([]);
              setSearchQuery("");
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`sm-focus-ring flex items-center rounded-md text-sm font-medium transition-colors hover:bg-[var(--sm-sidebar-accent)] hover:text-[var(--sm-sidebar-accent-foreground)] ${
              collapsed
                ? "mx-auto h-9 w-9 justify-center p-0"
                : "w-full gap-2.5 px-2.5 py-2"
            }`}
            style={{
              backgroundColor:
                activeSection === "tasks" && !hasActiveFilters
                  ? "var(--sm-sidebar-accent)"
                  : "transparent",
              color:
                activeSection === "tasks" && !hasActiveFilters
                  ? "var(--sm-sidebar-accent-foreground)"
                  : "var(--sm-foreground)",
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M9 6h11" />
              <path d="M9 12h11" />
              <path d="M9 18h11" />
              <path d="m3 6 1.5 1.5L7 5" />
              <path d="m3 12 1.5 1.5L7 11" />
              <path d="m3 18 1.5 1.5L7 17" />
            </svg>
            {!collapsed && <span>Ver Tareas</span>}
          </button>

          <button
            type="button"
            title="Calendario"
            aria-label="Calendario"
            onClick={() => {
              setActiveSection("calendar");
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`sm-focus-ring flex items-center rounded-md text-sm font-medium transition-colors hover:bg-[var(--sm-sidebar-accent)] hover:text-[var(--sm-sidebar-accent-foreground)] ${
              collapsed
                ? "mx-auto h-9 w-9 justify-center p-0"
                : "w-full gap-2.5 px-2.5 py-2"
            }`}
            style={{
              backgroundColor:
                activeSection === "calendar"
                  ? "var(--sm-sidebar-accent)"
                  : "transparent",
              color:
                activeSection === "calendar"
                  ? "var(--sm-sidebar-accent-foreground)"
                  : "var(--sm-foreground)",
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {!collapsed && <span>Calendario</span>}
          </button>
        </div>

        {collapsed ? (
          /* Collapsed Icon-Rail Quick Icons (desktop >= 1024px) */
          <div className="space-y-3">
            <button
              type="button"
              title="Por período"
              aria-label="Expandir menú para filtrar por período"
              onClick={() => {
                setSidebarOpen(true);
                setPeriodSectionOpen(true);
              }}
              className="sm-focus-ring mx-auto flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-[var(--sm-sidebar-accent)]"
              style={{ color: "var(--sm-muted-foreground)" }}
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
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            </button>

            <button
              type="button"
              title="Estado"
              aria-label="Expandir menú para filtrar por estado"
              onClick={() => {
                setSidebarOpen(true);
                setStatusSectionOpen(true);
              }}
              className="sm-focus-ring mx-auto flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-[var(--sm-sidebar-accent)]"
              style={{ color: "var(--sm-muted-foreground)" }}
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
                <circle cx="12" cy="12" r="9" />
                <path d="m8.5 12.5 2.5 2.5 4.5-5" />
              </svg>
            </button>

            <div className="space-y-1.5 border-t pt-3">
              {(["personal", "trabajo", "casa"] as const).map((cat) => {
                const active =
                  activeSection === "tasks" &&
                  categoryFilters.length === 1 &&
                  categoryFilters[0] === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    title={CATEGORY_LABELS[cat]}
                    aria-label={`Ver tareas de ${CATEGORY_LABELS[cat]}`}
                    onClick={() => {
                      setActiveSection("tasks");
                      setCategoryFilters(active ? [] : [cat]);
                    }}
                    className="sm-focus-ring mx-auto flex h-8 w-8 items-center justify-center rounded-md text-white transition-transform hover:scale-105"
                    style={{
                      backgroundColor: CATEGORY_BG_COLORS[cat],
                      boxShadow: active
                        ? `0 0 0 2px var(--sm-sidebar), 0 0 0 4px ${CATEGORY_BG_COLORS[cat]}`
                        : undefined,
                    }}
                  >
                    <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* Por período (Collapsible, expanded by default) */}
            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={periodSectionOpen}
                onClick={() => setPeriodSectionOpen((prev) => !prev)}
                className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] font-semibold transition-colors hover:bg-[var(--sm-sidebar-accent)]"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                <span className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>Por período</span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    periodSectionOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  periodSectionOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-1 pt-0.5">
                    {PERIOD_OPTIONS.map((opt) => {
                      const active =
                        activeSection === "tasks" && periodFilter === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setActiveSection("tasks");
                            setPeriodFilter(opt.value);
                            setMobileMenuOpen(false);
                          }}
                          className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors"
                          style={{
                            backgroundColor: active
                              ? "var(--sm-sidebar-accent)"
                              : "transparent",
                            color: active
                              ? "var(--sm-sidebar-accent-foreground)"
                              : "var(--sm-muted-foreground)",
                          }}
                        >
                          <span>
                            {opt.value === "all"
                              ? "Todas las tareas"
                              : `Tareas por ${opt.label.toLowerCase()}`}
                          </span>
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[13px] tabular-nums"
                            style={{
                              backgroundColor: active
                                ? "var(--sm-background)"
                                : "var(--sm-muted)",
                              color: "var(--sm-foreground)",
                            }}
                          >
                            {loading ? "–" : periodCounts[opt.value]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Estado (Collapsible, expanded by default) */}
            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={statusSectionOpen}
                onClick={() => setStatusSectionOpen((prev) => !prev)}
                className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] font-semibold transition-colors hover:bg-[var(--sm-sidebar-accent)]"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                <span className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8.5 12.5 2.5 2.5 4.5-5" />
                  </svg>
                  <span>Estado</span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    statusSectionOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  statusSectionOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-1 pt-0.5">
                    {(
                      [
                        {
                          value: "all",
                          label: "Todas las tareas",
                          count: stats.total,
                        },
                        {
                          value: "pending",
                          label: "Pendientes",
                          count: stats.pending,
                        },
                        {
                          value: "completed",
                          label: "Completadas",
                          count: stats.completed,
                        },
                      ] as const
                    ).map((item) => {
                      const active =
                        activeSection === "tasks" &&
                        categoryFilters.length === 0 &&
                        (item.value === "all"
                          ? statusFilters.length === 0
                          : statusFilters.length === 1 &&
                            statusFilters[0] === item.value);
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => {
                            setActiveSection("tasks");
                            setStatusFilters(
                              item.value === "all" ? [] : [item.value]
                            );
                            setCategoryFilters([]);
                            setMobileMenuOpen(false);
                          }}
                          className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors"
                          style={{
                            backgroundColor: active
                              ? "var(--sm-sidebar-accent)"
                              : "transparent",
                            color: active
                              ? "var(--sm-sidebar-accent-foreground)"
                              : "var(--sm-muted-foreground)",
                          }}
                        >
                          <span>{item.label}</span>
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[13px] tabular-nums"
                            style={{
                              backgroundColor: active
                                ? "var(--sm-background)"
                                : "var(--sm-muted)",
                              color: "var(--sm-foreground)",
                            }}
                          >
                            {loading ? "–" : item.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Categorías (Collapsible, expanded by default) */}
            <div className="space-y-1">
              <button
                type="button"
                aria-expanded={categorySectionOpen}
                onClick={() => setCategorySectionOpen((prev) => !prev)}
                className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] font-semibold transition-colors hover:bg-[var(--sm-sidebar-accent)]"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                <span className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
                    <circle cx="7.5" cy="7.5" r=".75" fill="currentColor" />
                  </svg>
                  <span>Categorías</span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    categorySectionOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  categorySectionOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-1 pt-0.5">
                    {(["personal", "trabajo", "casa"] as const).map((cat) => {
                      const active =
                        activeSection === "tasks" &&
                        categoryFilters.length === 1 &&
                        categoryFilters[0] === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setActiveSection("tasks");
                            setCategoryFilters(active ? [] : [cat]);
                            setMobileMenuOpen(false);
                          }}
                          className="sm-focus-ring flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors"
                          style={{
                            backgroundColor: active
                              ? "var(--sm-sidebar-accent)"
                              : "transparent",
                            color: active
                              ? "var(--sm-sidebar-accent-foreground)"
                              : "var(--sm-muted-foreground)",
                          }}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded text-white"
                              style={{
                                backgroundColor: CATEGORY_BG_COLORS[cat],
                              }}
                            >
                              <CategoryIcon category={cat} className="h-3 w-3" />
                            </span>
                            <span>{CATEGORY_LABELS[cat]}</span>
                          </span>
                          <span className="text-[13px] tabular-nums">
                            {loading ? "–" : stats.byCat[cat]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Sidebar Footer: Active User + Logout */}
      <div className={`border-t ${collapsed ? "p-2" : "p-3"}`}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <span
              title={`${user.displayName} (Sesión activa)`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-xs font-semibold"
              style={{
                backgroundColor: "var(--sm-primary)",
                color: "var(--sm-primary-foreground)",
              }}
            >
              {user.avatarInitials}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                await onLogout();
              }}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="sm-btn-ghost sm-focus-ring flex h-8 w-8 items-center justify-center disabled:opacity-50"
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
            </button>
          </div>
        ) : (
          <div
            className="flex items-center justify-between gap-2 rounded-md border p-2"
            style={{ backgroundColor: "var(--sm-card)" }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold"
                style={{
                  backgroundColor: "var(--sm-primary)",
                  color: "var(--sm-primary-foreground)",
                }}
              >
                {user.avatarInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">
                  {user.displayName}
                </p>
                <p
                  className="truncate text-[11px]"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  Sesión activa
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                await onLogout();
              }}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="sm-btn-ghost sm-focus-ring flex h-7 w-7 items-center justify-center disabled:opacity-50"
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
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="sm-shell relative z-10 flex min-h-svh w-full">
      {/* Desktop Collapsible Sidebar (Shadcn icon-rail w-16 on >= 1024px when collapsed) */}
      <aside
        aria-label="Navegación lateral"
        className={`hidden shrink-0 overflow-hidden border-r transition-[width] duration-200 ease-linear motion-reduce:transition-none lg:block ${
          sidebarOpen ? "w-64" : "w-16"
        }`}
        style={{ backgroundColor: "var(--sm-sidebar)" }}
      >
        <div
          className={`sticky top-0 h-svh transition-[width] duration-200 ease-linear motion-reduce:transition-none ${
            sidebarOpen ? "w-64" : "w-16"
          }`}
        >
          {renderSidebarContent(!sidebarOpen)}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay (Shadcn Sheet 300ms ease-in-out) */}
      {mobileSidebarAnim.mounted && (
        <div
          className={`fixed inset-0 z-50 flex transition-opacity duration-300 ease-in-out motion-reduce:transition-none lg:hidden ${
            mobileSidebarAnim.visible
              ? "opacity-100"
              : "pointer-events-none opacity-0"
          }`}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            aria-label="Menú móvil"
            className={`relative z-10 h-full w-64 border-r shadow-xl transition-transform duration-300 ease-in-out motion-reduce:transition-none ${
              mobileSidebarAnim.visible ? "translate-x-0" : "-translate-x-full"
            }`}
            style={{ backgroundColor: "var(--sm-sidebar)" }}
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Unified Shadcn Header (same structure as M3, Shadcn styling) */}
        <header
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 sm:px-6"
          style={{
            backgroundColor:
              "color-mix(in oklab, var(--sm-background) 85%, transparent)",
            backdropFilter: "blur(8px)",
          }}
        >
          {/* Left: Original Shadcn PanelLeft Sidebar Toggle only (brand lives in sidebar header) */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen((prev) => !prev);
                } else {
                  setSidebarOpen((prev) => !prev);
                }
              }}
              aria-label="Alternar menú lateral"
              className="sm-btn-outline sm-focus-ring flex h-9 w-9 items-center justify-center"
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
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18" />
              </svg>
            </button>
          </div>

          {/* Right Controls: Progress Pill + User + Icon Switcher + Theme + Logout */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className="hidden items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs md:inline-flex"
              style={{
                backgroundColor: "var(--sm-card)",
                color: "var(--sm-muted-foreground)",
              }}
            >
              <span
                className="font-semibold tabular-nums"
                style={{ color: "var(--sm-foreground)" }}
              >
                {loading ? "–" : `${stats.completed}/${stats.total}`}
              </span>
              <span>completadas</span>
            </div>

            <div
              className="flex items-center gap-2 rounded-md border py-1 pl-1.5 pr-3 text-xs font-medium"
              style={{ backgroundColor: "var(--sm-card)" }}
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-sm text-[11px] font-semibold"
                style={{
                  backgroundColor: "var(--sm-primary)",
                  color: "var(--sm-primary-foreground)",
                }}
              >
                {user.avatarInitials}
              </span>
              <span className="hidden sm:inline">{user.displayName}</span>
            </div>

            <InterfaceSwitcher
              uiStyle={uiStyle}
              onToggleUiStyle={onToggleUiStyle}
              variant="shadcn"
            />

            <ThemeToggle variant="shadcn" />

            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                await onLogout();
              }}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="sm-btn-outline sm-focus-ring inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-60"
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
          </div>
        </header>

        {/* Main Dashboard / Calendar Body */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 pb-24 sm:p-6 sm:pb-24">
          {activeSection === "calendar" ? (
            <ShadcnCalendarView
              tasks={tasks}
              onSelectTask={(item) => setSelectedTaskId(item.id)}
              onToggleTask={(item) => void handleToggleTask(item)}
              onCreateForDate={(dateStr) => handleOpenDrawer(dateStr)}
            />
          ) : (
            <>
              {/* Page Title */}
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="sm-font-heading text-2xl font-bold tracking-tight">
                    {activeSection === "dashboard"
                      ? "Dashboard"
                      : "Todas las tareas"}
                  </h1>
                  <p
                    className="text-sm"
                    style={{ color: "var(--sm-muted-foreground)" }}
                  >
                    {activeSection === "dashboard"
                      ? `Hola, ${user.displayName}. Resumen general y tareas creadas hoy.`
                      : `Hola, ${user.displayName}. Explora y filtra todas tus tareas registradas.`}
                  </p>
                </div>
              </div>

          {activeSection === "dashboard" && (
            <>
              {/* 4 Shadcn KPI Cards (+2pt count size) */}
          <section
            aria-label="Indicadores de tareas"
            className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
          >
            <div className="sm-card p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  Total tareas
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--sm-chart-1)" }}
                />
              </div>
              <p className="sm-font-heading mt-2 text-[28px] font-bold leading-tight tabular-nums">
                {loading ? "–" : stats.total}
              </p>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Personal, Trabajo y Casa
              </p>
            </div>

            <div className="sm-card p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  Completadas
                </span>
                <span className="text-xs font-semibold tabular-nums">
                  {loading ? "–" : `${stats.pct}%`}
                </span>
              </div>
              <p className="sm-font-heading mt-2 text-[28px] font-bold leading-tight tabular-nums">
                {loading ? "–" : stats.completed}
              </p>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--sm-muted)" }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${loading ? 0 : stats.pct}%`,
                    backgroundColor: "var(--sm-chart-2)",
                  }}
                />
              </div>
            </div>

            <div className="sm-card p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  Pendientes
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--sm-chart-3)" }}
                />
              </div>
              <p className="sm-font-heading mt-2 text-[28px] font-bold leading-tight tabular-nums">
                {loading ? "–" : stats.pending}
              </p>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Por finalizar hoy
              </p>
            </div>

            <div className="sm-card p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  Prioridad alta
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--sm-chart-5)" }}
                />
              </div>
              <p className="sm-font-heading mt-2 text-[28px] font-bold leading-tight tabular-nums">
                {loading ? "–" : stats.highPriorityPending}
              </p>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Pendientes prioritarias
              </p>
            </div>
          </section>

          {/* 2 Interactive Charts below KPI Cards: Bar (Monthly) + Pie (Category) + Line (Weekly Full-Width) */}
          <ShadcnDashboardCharts tasks={tasks} />

          {/* Section sub-header for Dashboard's today-only tasks */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <h2 className="sm-font-heading text-base font-semibold">
                Tareas creadas hoy
              </h2>
              <p
                className="text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Mostrando únicamente las tareas creadas en el día en curso.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSection("tasks");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="sm-btn-outline h-8 px-3 text-xs font-medium"
            >
              Ver todas las tareas
            </button>
          </div>
            </>
          )}

          {/* Users-style DataTableToolbar:
              Mobile -> Row 1: Search (left) + Total results (right) | Row 2: 4 filters on 1 single line
              Desktop -> Single row: Search + 4 filters + Reset | Total results (right) */}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {/* Row 1 on mobile: Search Input (left) + Mobile Total Results (right) */}
            <div className="flex items-center gap-2 sm:contents">
              <div className="relative flex-1 sm:w-48 sm:flex-none lg:w-64">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: "var(--sm-muted-foreground)" }}
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar tareas..."
                  aria-label="Buscar tareas"
                  className="sm-input h-8 w-full pl-8 pr-3 text-xs"
                />
              </div>

              <span
                className="shrink-0 whitespace-nowrap text-xs font-medium tabular-nums sm:hidden"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                {filteredTasks.length}{" "}
                {filteredTasks.length === 1 ? "resultado" : "resultados"}
              </span>
            </div>

            {/* Row 2 on mobile (single line, 4 columns) / Inline on desktop */}
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="grid w-full grid-cols-4 gap-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2">
                {/* 1. Período */}
                <ShadcnFacetedFilter
                  title="Período"
                  selectionMode="single"
                  mobileAlign="left"
                  selectedValues={periodFilter === "all" ? [] : [periodFilter]}
                  onChange={(vals) =>
                    setPeriodFilter((vals[0] as TaskPeriodFilter) ?? "all")
                  }
                  options={[
                    { value: "day", label: "Día", count: periodCounts.day },
                    { value: "week", label: "Semana", count: periodCounts.week },
                    { value: "month", label: "Mes", count: periodCounts.month },
                  ]}
                />

                {/* 2. Categoría */}
                <ShadcnFacetedFilter
                  title="Categoría"
                  mobileAlign="left"
                  selectedValues={categoryFilters}
                  onChange={(vals) => setCategoryFilters(vals as TaskCategory[])}
                  options={(["personal", "trabajo", "casa"] as const).map(
                    (cat) => ({
                      value: cat,
                      label: CATEGORY_LABELS[cat],
                      count: stats.byCat[cat],
                      icon: (
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded text-white"
                          style={{ backgroundColor: CATEGORY_BG_COLORS[cat] }}
                        >
                          <CategoryIcon category={cat} className="h-2.5 w-2.5" />
                        </span>
                      ),
                    })
                  )}
                />

                {/* 3. Estado */}
                <ShadcnFacetedFilter
                  title="Estado"
                  mobileAlign="right"
                  selectedValues={statusFilters}
                  onChange={(vals) =>
                    setStatusFilters(vals as ("pending" | "completed")[])
                  }
                  options={[
                    {
                      value: "pending",
                      label: "Pendientes",
                      count: stats.pending,
                      icon: (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3.5 w-3.5 text-amber-500"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                      ),
                    },
                    {
                      value: "completed",
                      label: "Completadas",
                      count: stats.completed,
                      icon: (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path d="m8.5 12.5 2.5 2.5 4.5-5" />
                        </svg>
                      ),
                    },
                  ]}
                />

                {/* 4. Prioridad */}
                <ShadcnFacetedFilter
                  title="Prioridad"
                  mobileAlign="right"
                  selectedValues={priorityFilters}
                  onChange={(vals) =>
                    setPriorityFilters(vals as TaskPriority[])
                  }
                  options={[
                    {
                      value: "alta",
                      label: "Alta",
                      count: stats.byPriority.alta,
                      icon: (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: "var(--sm-destructive)" }}
                        >
                          ↑
                        </span>
                      ),
                    },
                    {
                      value: "media",
                      label: "Media",
                      count: stats.byPriority.media,
                      icon: (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          →
                        </span>
                      ),
                    },
                    {
                      value: "baja",
                      label: "Baja",
                      count: stats.byPriority.baja,
                      icon: (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          ↓
                        </span>
                      ),
                    },
                  ]}
                />
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setPeriodFilter("all");
                    setCategoryFilters([]);
                    setStatusFilters([]);
                    setPriorityFilters([]);
                    setSearchQuery("");
                  }}
                  className="sm-btn-ghost inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium"
                >
                  <span>Reiniciar</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>

            {/* Desktop Total Results on the Right */}
            <span
              className="ms-auto hidden whitespace-nowrap text-xs font-medium tabular-nums sm:inline"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              {filteredTasks.length}{" "}
              {filteredTasks.length === 1 ? "resultado" : "resultados"}
            </span>
          </div>

          {/* Shadcn Data Table */}
          <section
            aria-label="Tabla de tareas"
            className="sm-card overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="border-b text-xs font-medium"
                    style={{
                      backgroundColor: "var(--sm-muted)",
                      color: "var(--sm-muted-foreground)",
                    }}
                  >
                    <th className="w-11 px-4 py-2.5 text-center">
                      <span className="sr-only">Completar</span>
                    </th>
                    <th className="px-3 py-2.5">Tarea</th>
                    <th className="hidden px-3 py-2.5 sm:table-cell">Estado</th>
                    <th className="hidden px-3 py-2.5 md:table-cell">
                      Prioridad
                    </th>
                    <th className="hidden px-3 py-2.5 lg:table-cell">
                      Fecha / Hora
                    </th>
                    <th className="px-4 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    [0, 1, 2, 3].map((idx) => (
                      <tr key={idx} className="border-b last:border-b-0">
                        <td className="px-4 py-3.5 text-center">
                          <div
                            className="mx-auto h-4 w-4 animate-pulse rounded"
                            style={{ backgroundColor: "var(--sm-muted)" }}
                          />
                        </td>
                        <td className="px-3 py-3.5" colSpan={5}>
                          <div
                            className="h-4 w-2/3 animate-pulse rounded"
                            style={{ backgroundColor: "var(--sm-muted)" }}
                          />
                        </td>
                      </tr>
                    ))
                  ) : filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <p className="text-sm font-medium">
                          No se encontraron tareas
                        </p>
                        <p
                          className="mt-1 text-xs"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          {hasActiveFilters
                            ? "Prueba limpiando los filtros actuales."
                            : "Crea tu primera tarea usando el botón superior."}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedTasks.map((task) => {
                      const isDeleting = Boolean(deletingIds[task.id]);
                      const isConfirming = confirmDeleteId === task.id;
                      return (
                        <tr
                          key={task.id}
                          className="border-b transition-colors last:border-b-0"
                          style={{
                            opacity: isDeleting ? 0.5 : 1,
                            backgroundColor: task.completed
                              ? "var(--sm-completed-row)"
                              : undefined,
                          }}
                        >
                          {/* Checkbox */}
                          <td className="px-4 py-3 text-center align-top">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={task.completed}
                              title={
                                task.completed
                                  ? "Marcar como no realizada"
                                  : "Marcar como completada"
                              }
                              aria-label={
                                task.completed
                                  ? `Marcar "${task.title}" como no realizada`
                                  : `Marcar "${task.title}" como completada`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleTask(task);
                              }}
                              className="sm-focus-ring mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors"
                              style={{
                                backgroundColor: task.completed
                                  ? "var(--sm-primary)"
                                  : "transparent",
                                borderColor: task.completed
                                  ? "var(--sm-primary)"
                                  : "var(--sm-ring)",
                                color: "var(--sm-primary-foreground)",
                              }}
                            >
                              {task.completed && (
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                >
                                  <path d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </button>
                          </td>

                          {/* Title + Category Badge + Description (clickable for full detail) */}
                          <td
                            className="cursor-pointer px-3 py-3 align-top"
                            onClick={() => setSelectedTaskId(task.id)}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold text-white"
                                style={{
                                  backgroundColor:
                                    CATEGORY_BG_COLORS[task.category],
                                }}
                              >
                                <CategoryIcon
                                  category={task.category}
                                  className="h-3 w-3"
                                />
                                {CATEGORY_LABELS[task.category]}
                              </span>
                              <span
                                className={`font-medium ${
                                  task.completed ? "line-through opacity-70" : ""
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>
                            {task.description && (
                              <p
                                className="mt-1 line-clamp-1 text-xs"
                                style={{ color: "var(--sm-muted-foreground)" }}
                              >
                                {task.description}
                              </p>
                            )}
                          </td>

                          {/* Status with Users-style Outline Badge */}
                          <td className="hidden whitespace-nowrap px-3 py-3 align-top text-xs sm:table-cell">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
                                task.completed
                                  ? "sm-badge-status-completed"
                                  : "sm-badge-status-pending"
                              }`}
                            >
                              {task.completed ? (
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                >
                                  <circle cx="12" cy="12" r="9" />
                                  <path d="m8.5 12.5 2.5 2.5 4.5-5" />
                                </svg>
                              ) : (
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.1"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                >
                                  <circle cx="12" cy="12" r="9" />
                                  <path d="M12 7v5l3 2" />
                                </svg>
                              )}
                              <span>
                                {task.completed ? "Completada" : "Pendiente"}
                              </span>
                            </span>
                          </td>

                          {/* Priority with Users-style Outline Badge */}
                          <td className="hidden whitespace-nowrap px-3 py-3 align-top text-xs md:table-cell">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                                task.priority === "alta"
                                  ? "sm-badge-prio-alta"
                                  : task.priority === "media"
                                    ? "sm-badge-prio-media"
                                    : "sm-badge-prio-baja"
                              }`}
                            >
                              <span aria-hidden="true">
                                {task.priority === "alta"
                                  ? "↑"
                                  : task.priority === "media"
                                    ? "→"
                                    : "↓"}
                              </span>
                              <span>{PRIORITY_LABELS[task.priority]}</span>
                            </span>
                          </td>

                          {/* Due Date & Time */}
                          <td
                            className="hidden whitespace-nowrap px-3 py-3 align-top text-xs tabular-nums lg:table-cell"
                            style={{ color: "var(--sm-muted-foreground)" }}
                          >
                            {task.dueDate || task.dueTime
                              ? [
                                  task.dueDate
                                    ? formatTaskDate(task.dueDate)
                                    : null,
                                  task.dueTime || null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")
                              : "—"}
                          </td>

                          {/* Actions: Edit + Delete */}
                          <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteTask(task.id)}
                                  className="rounded-md px-2 py-1 text-xs font-medium"
                                  style={{
                                    backgroundColor: "var(--sm-destructive)",
                                    color: "var(--sm-destructive-foreground)",
                                  }}
                                >
                                  Eliminar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="sm-btn-outline px-2 py-1 text-xs font-medium"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(task)}
                                  title={`Editar "${task.title}"`}
                                  aria-label={`Editar "${task.title}"`}
                                  className="sm-btn-ghost sm-focus-ring inline-flex h-7 w-7 items-center justify-center"
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  >
                                    <path d="M12 20h9" />
                                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(task.id)}
                                  title={`Eliminar "${task.title}"`}
                                  aria-label={`Eliminar "${task.title}"`}
                                  className="sm-btn-ghost sm-focus-ring inline-flex h-7 w-7 items-center justify-center"
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  >
                                    <path d="M3 6h18" />
                                    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                  </svg>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Shadcn DataTable Pagination */}
          {!loading && filteredTasks.length > 0 && (
            <ShadcnTablePagination
              currentPage={safeCurrentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
            />
          )}
            </>
          )}
        </main>
      </div>

      {/* Floating Action Button: Crear tarea (icon-only, bottom-right) */}
      <button
        type="button"
        onClick={() => handleOpenDrawer()}
        title="Crear tarea"
        aria-label="Crear tarea"
        className="sm-btn-primary sm-focus-ring fixed bottom-6 right-6 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full shadow-xl transition-transform duration-150 hover:scale-105 active:scale-95"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      {/* Shadcn Right Mutate Drawer (Create / Edit Task) */}
      {mutateDrawerAnim.mounted && (
        <div
          className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            mutateDrawerAnim.visible
              ? "opacity-100"
              : "pointer-events-none opacity-0"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sm-drawer-title"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            className={`relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none ${
              mutateDrawerAnim.visible ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ backgroundColor: "var(--sm-background)" }}
          >
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2
                  id="sm-drawer-title"
                  className="sm-font-heading text-base font-semibold"
                >
                  {editingTaskId ? "Editar tarea" : "Nueva tarea"}
                </h2>
                <p
                  className="text-xs"
                  style={{ color: "var(--sm-muted-foreground)" }}
                >
                  {editingTaskId
                    ? "Modifica los datos de la tarea y guarda los cambios."
                    : "Agrega una tarea y se guardará de inmediato en tu lista."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar panel"
                className="sm-btn-ghost flex h-8 w-8 items-center justify-center"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSaveTaskSubmit}
              className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
            >
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="sm-task-title"
                    className="block text-xs font-medium"
                  >
                    Título
                  </label>
                  <input
                    id="sm-task-title"
                    type="text"
                    maxLength={140}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Ej. Enviar reporte semanal"
                    className="sm-input h-9 w-full px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="sm-task-desc"
                    className="block text-xs font-medium"
                  >
                    Descripción (opcional)
                  </label>
                  <textarea
                    id="sm-task-desc"
                    rows={3}
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detalles o notas importantes..."
                    className="sm-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium">Categoría</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["personal", "trabajo", "casa"] as const).map((cat) => {
                      const active = category === cat;
                      const bg = CATEGORY_BG_COLORS[cat];
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCategory(cat)}
                          className={`sm-focus-ring flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold text-white transition-all ${
                            active
                              ? "opacity-100"
                              : "opacity-70 hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: bg,
                            boxShadow: active
                              ? `0 0 0 2px var(--sm-background), 0 0 0 4px ${bg}`
                              : undefined,
                          }}
                        >
                          <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                          <span>{CATEGORY_LABELS[cat]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium">Prioridad</span>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Seleccionar prioridad"
                  >
                    {(
                      [
                        {
                          value: "alta",
                          label: "Alta",
                          arrow: "↑",
                          badgeClass: "sm-badge-prio-alta",
                        },
                        {
                          value: "media",
                          label: "Media",
                          arrow: "→",
                          badgeClass: "sm-badge-prio-media",
                        },
                        {
                          value: "baja",
                          label: "Baja",
                          arrow: "↓",
                          badgeClass: "sm-badge-prio-baja",
                        },
                      ] as const
                    ).map((opt) => {
                      const active = priority === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPriority(opt.value)}
                          className={`sm-focus-ring flex items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-medium transition-all ${
                            opt.badgeClass
                          } ${active ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
                          style={{
                            boxShadow: active
                              ? "0 0 0 2px var(--sm-background), 0 0 0 3.5px var(--sm-ring)"
                              : undefined,
                          }}
                        >
                          <span aria-hidden="true">{opt.arrow}</span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {editingTaskId && (() => {
                  const editingCurrent = tasks.find(
                    (t) => t.id === editingTaskId
                  );
                  if (!editingCurrent) return null;
                  return (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium">
                        Estado actual
                      </span>
                      <div>
                        <button
                          type="button"
                          onClick={() => void handleToggleTask(editingCurrent)}
                          title="Cambiar estado de la tarea"
                          className={`sm-focus-ring inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-85 ${
                            editingCurrent.completed
                              ? "sm-badge-status-completed"
                              : "sm-badge-status-pending"
                          }`}
                        >
                          {editingCurrent.completed ? (
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="9" />
                              <path d="m8.5 12.5 2.5 2.5 4.5-5" />
                            </svg>
                          ) : (
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="9" />
                              <path d="M12 7v5l3 2" />
                            </svg>
                          )}
                          <span>
                            {editingCurrent.completed
                              ? "Completada"
                              : "Pendiente"}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <CalendarTimePicker
                  dueDate={dueDate}
                  dueTime={dueTime}
                  onChangeDate={setDueDate}
                  onChangeTime={setDueTime}
                  disabled={submitting}
                  variant="shadcn"
                />

                {formError && (
                  <div
                    role="alert"
                    className="rounded-md border px-3 py-2 text-xs font-medium"
                    style={{
                      borderColor: "var(--sm-destructive)",
                      color: "var(--sm-destructive)",
                    }}
                  >
                    {formError}
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="sm-btn-outline h-9 px-4 text-xs font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="sm-btn-primary h-9 px-4 text-xs font-medium disabled:opacity-50"
                >
                  {submitting
                    ? "Guardando..."
                    : editingTaskId
                      ? "Guardar cambios"
                      : "Guardar tarea"}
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
        variant="shadcn"
      />

      {/* Centered Feedback Modal (Success Green / Delete Red) */}
      <FeedbackModal
        state={feedbackModal}
        onClose={() => setFeedbackModal(null)}
        variant="shadcn"
      />

      {/* Sonner-style Toast */}
      {toast && (
        <div
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className="sm-animate-toast fixed bottom-5 right-5 z-50"
        >
          <div
            className="sm-card flex items-center gap-3 px-4 py-3 text-xs font-medium shadow-lg"
            style={{
              borderColor:
                toast.tone === "error"
                  ? "var(--sm-destructive)"
                  : "var(--sm-border)",
              color:
                toast.tone === "error"
                  ? "var(--sm-destructive)"
                  : "var(--sm-foreground)",
            }}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar aviso"
              className="opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
