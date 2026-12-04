"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import CalendarTimePicker from "@/components/CalendarTimePicker";
import FeedbackModal, {
  type FeedbackModalState,
} from "@/components/FeedbackModal";
import InterfaceSwitcher, { type UiStyle } from "@/components/InterfaceSwitcher";
import TaskDetailModal from "@/components/TaskDetailModal";
import ThemeToggle from "@/components/ThemeToggle";
import {
  formatTaskDate,
  getTodayDateString,
  matchesPeriodFilter,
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
}: ShadcnTaskDashboardProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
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

  const mobileSidebarAnim = useAnimatedOpen(mobileMenuOpen, 220);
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

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (!response.ok) throw new Error("Error al cargar tareas");
      const data: TasksListResponse = await response.json();
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
    } catch {
      showToast("No se pudieron cargar las tareas.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  const handleOpenDrawer = () => {
    setEditingTaskId(null);
    setTitle("");
    setDescription("");
    setCategory(categoryFilter === "all" ? "personal" : categoryFilter);
    setPriority("media");
    setDueDate(getTodayDateString());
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

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks
      .filter((task) => {
        if (!matchesPeriodFilter(task, periodFilter)) return false;
        if (categoryFilter !== "all" && task.category !== categoryFilter) {
          return false;
        }
        if (statusFilter === "pending" && task.completed) return false;
        if (statusFilter === "completed" && !task.completed) return false;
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
    };
  }, [tasks]);

  const hasActiveFilters =
    periodFilter !== "all" ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    searchQuery.trim().length > 0;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Sidebar Header */}
      <div className="flex h-14 items-center gap-2.5 border-b px-4">
        <div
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
        <div className="min-w-0">
          <p className="sm-font-heading truncate text-sm font-semibold leading-tight">
            Gestión de Tareas
          </p>
          <p
            className="truncate text-[11px]"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Shadcn Admin UI
          </p>
        </div>
      </div>

      {/* Navigation Groups (+2pt font sizes) */}
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {/* Por período (Día / Semana / Mes) */}
        <div className="space-y-1">
          <p
            className="px-2 pb-1 text-[13px] font-medium"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Por período
          </p>
          {PERIOD_OPTIONS.map((opt) => {
            const active = periodFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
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

        <div className="space-y-1">
          <p
            className="px-2 pb-1 text-[13px] font-medium"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Estado
          </p>
          {(
            [
              { value: "all", label: "Todas las tareas", count: stats.total },
              { value: "pending", label: "Pendientes", count: stats.pending },
              {
                value: "completed",
                label: "Completadas",
                count: stats.completed,
              },
            ] as const
          ).map((item) => {
            const active =
              statusFilter === item.value && categoryFilter === "all";
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setStatusFilter(item.value);
                  setCategoryFilter("all");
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

        <div className="space-y-1">
          <p
            className="px-2 pb-1 text-[13px] font-medium"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Categorías
          </p>
          {(["personal", "trabajo", "casa"] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(active ? "all" : cat);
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
                    style={{ backgroundColor: CATEGORY_BG_COLORS[cat] }}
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

      {/* Sidebar Footer: Active User + Logout */}
      <div className="border-t p-3">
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
      </div>
    </div>
  );

  return (
    <div className="sm-shell relative z-10 flex min-h-svh w-full">
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Navegación lateral"
        className={`hidden shrink-0 border-r transition-[width] duration-200 lg:block ${
          sidebarOpen ? "w-64" : "w-0 overflow-hidden border-r-0"
        }`}
        style={{ backgroundColor: "var(--sm-sidebar)" }}
      >
        <div className="sticky top-0 h-svh w-64">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarAnim.mounted && (
        <div
          className={`fixed inset-0 z-50 flex transition-opacity duration-200 ease-out motion-reduce:transition-none lg:hidden ${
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
            className={`relative z-10 h-full w-64 border-r shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none ${
              mobileSidebarAnim.visible ? "translate-x-0" : "-translate-x-full"
            }`}
            style={{ backgroundColor: "var(--sm-sidebar)" }}
          >
            {sidebarContent}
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
          {/* Left: Sidebar Toggle + Brand Mark */}
          <div className="flex items-center gap-2.5">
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
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-md"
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
              >
                <path d="M9 11l3 3L21 5" />
                <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
              </svg>
            </span>
            <span className="sm-font-heading text-base font-semibold tracking-tight">
              Gestión de Tareas
            </span>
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

            <ThemeToggle />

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

        {/* Main Dashboard Body */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 sm:p-6">
          {/* Page Title & Primary Action */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="sm-font-heading text-2xl font-bold tracking-tight">
                Tareas
              </h1>
              <p
                className="text-sm"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Hola, {user.displayName}. Gestiona tus actividades personales,
                del trabajo y de casa.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenDrawer}
              className="sm-btn-primary sm-focus-ring inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium"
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
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Crear tarea</span>
            </button>
          </div>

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

          {/* Period Buttons (Día / Semana / Mes) + Search Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar tareas por período"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = periodFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriodFilter(opt.value)}
                    className="sm-focus-ring inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: active
                        ? "var(--sm-primary)"
                        : "var(--sm-card)",
                      color: active
                        ? "var(--sm-primary-foreground)"
                        : "var(--sm-foreground)",
                      borderColor: active
                        ? "var(--sm-primary)"
                        : "var(--sm-border)",
                    }}
                  >
                    <span>{opt.label}</span>
                    <span className="tabular-nums opacity-75">
                      {periodCounts[opt.value]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:max-w-xs">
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
          </div>

          {/* Faceted Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "personal", "trabajo", "casa"] as const).map((cat) => {
                const active = categoryFilter === cat;
                if (cat === "all") {
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategoryFilter(cat)}
                      className="sm-focus-ring inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active
                          ? "var(--sm-secondary)"
                          : "transparent",
                        borderColor: active
                          ? "var(--sm-ring)"
                          : "var(--sm-border)",
                        color: active
                          ? "var(--sm-secondary-foreground)"
                          : "var(--sm-muted-foreground)",
                      }}
                    >
                      <span>Todas</span>
                    </button>
                  );
                }

                const bg = CATEGORY_BG_COLORS[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(active ? "all" : cat)}
                    className={`sm-focus-ring inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold text-white transition-all ${
                      active ? "opacity-100" : "opacity-80 hover:opacity-100"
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

              <div
                className="mx-1 hidden h-4 w-px sm:block"
                style={{ backgroundColor: "var(--sm-border)" }}
              />

              {(
                [
                  { value: "all", label: "Estado: Todos" },
                  { value: "pending", label: "Pendientes" },
                  { value: "completed", label: "Completadas" },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.value)}
                    className="sm-focus-ring inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: active
                        ? "var(--sm-primary)"
                        : "transparent",
                      color: active
                        ? "var(--sm-primary-foreground)"
                        : "var(--sm-muted-foreground)",
                      borderColor: active
                        ? "var(--sm-primary)"
                        : "var(--sm-border)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setPeriodFilter("all");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                  className="sm-btn-ghost inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium"
                >
                  <span>Reiniciar</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>

            <span
              className="text-xs tabular-nums"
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
                    filteredTasks.map((task) => {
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

                          {/* Status with Icon */}
                          <td className="hidden whitespace-nowrap px-3 py-3 align-top text-xs sm:table-cell">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              {task.completed ? (
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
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
                                  className="h-4 w-4 text-amber-500"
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

                          {/* Priority */}
                          <td className="hidden whitespace-nowrap px-3 py-3 align-top text-xs md:table-cell">
                            <span
                              className="inline-flex items-center gap-1 font-medium"
                              style={{
                                color:
                                  task.priority === "alta"
                                    ? "var(--sm-destructive)"
                                    : "var(--sm-muted-foreground)",
                              }}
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
        </main>
      </div>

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
                  <label
                    htmlFor="sm-task-priority"
                    className="block text-xs font-medium"
                  >
                    Prioridad
                  </label>
                  <select
                    id="sm-task-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TaskPriority)
                    }
                    className="sm-input h-9 w-full px-2.5 text-sm"
                    style={{ backgroundColor: "var(--sm-background)" }}
                  >
                    <option value="alta">Alta</option>
                    <option value="media">Media</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>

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
