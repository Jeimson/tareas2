"use client";

import { useEffect, useState } from "react";
import { formatFullDateTime } from "@/lib/task-dates";
import { useAnimatedValue } from "@/lib/use-animated-modal";
import type { Task, TaskCategory, TaskPriority } from "@/types/task";

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onToggle: (task: Task) => void;
  onDelete: (id: string) => void;
  onEdit?: (task: Task) => void;
  isDeleting?: boolean;
  variant?: "m3" | "shadcn";
}

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  personal: "Personal",
  trabajo: "Trabajo",
  casa: "Casa",
};

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  personal: "#9b72f8",
  trabajo: "#4f94f8",
  casa: "#2ec290",
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};

const PRIORITY_ARROWS: Record<TaskPriority, string> = {
  alta: "↑",
  media: "→",
  baja: "↓",
};

export default function TaskDetailModal({
  task: taskProp,
  onClose,
  onToggle,
  onDelete,
  onEdit,
  isDeleting = false,
  variant = "m3",
}: TaskDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { mounted, visible, value: displayTask } = useAnimatedValue(
    taskProp,
    200
  );

  useEffect(() => {
    setConfirmDelete(false);
  }, [taskProp?.id]);

  useEffect(() => {
    if (!taskProp) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [taskProp, onClose]);

  if (!mounted || !displayTask) return null;

  const task = displayTask;

  if (variant === "shadcn") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sm-task-detail-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className={`fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:transition-none ${
          visible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div
          className={`sm-card w-full max-w-lg overflow-hidden shadow-2xl transition-all duration-200 ease-out motion-reduce:transition-none ${
            visible
              ? "translate-y-0 scale-100 opacity-100"
              : "translate-y-3 scale-95 opacity-0"
          }`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: CATEGORY_COLORS[task.category] }}
                >
                  {CATEGORY_LABELS[task.category]}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    task.priority === "alta"
                      ? "sm-badge-prio-alta"
                      : task.priority === "media"
                        ? "sm-badge-prio-media"
                        : "sm-badge-prio-baja"
                  }`}
                >
                  <span aria-hidden="true">{PRIORITY_ARROWS[task.priority]}</span>
                  <span>Prioridad {PRIORITY_LABELS[task.priority]}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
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
                  <span>{task.completed ? "Completada" : "Pendiente"}</span>
                </span>
              </div>
              <h2
                id="sm-task-detail-title"
                className="sm-font-heading pt-1 text-lg font-semibold leading-snug"
              >
                {task.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle"
              className="sm-btn-ghost flex h-8 w-8 shrink-0 items-center justify-center text-base"
            >
              ×
            </button>
          </div>

          {/* Body */}
          <div className="space-y-4 px-6 py-5">
            <div>
              <p
                className="mb-1 text-xs font-medium"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Descripción
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {task.description || "Sin descripción registrada."}
              </p>
            </div>

            <div
              className="grid grid-cols-1 gap-3 rounded-lg border p-3.5 text-xs sm:grid-cols-2"
              style={{
                backgroundColor: "var(--sm-muted)",
                borderColor: "var(--sm-border)",
              }}
            >
              <div>
                <span style={{ color: "var(--sm-muted-foreground)" }}>
                  Fecha programada
                </span>
                <p className="mt-0.5 font-medium capitalize">
                  {task.dueDate
                    ? formatFullDateTime(task.dueDate)
                    : "Sin fecha asignada"}
                </p>
              </div>
              <div>
                <span style={{ color: "var(--sm-muted-foreground)" }}>
                  Hora
                </span>
                <p className="mt-0.5 font-medium tabular-nums">
                  {task.dueTime || "Sin hora asignada"}
                </p>
              </div>
              <div>
                <span style={{ color: "var(--sm-muted-foreground)" }}>
                  Creada
                </span>
                <p className="mt-0.5 font-medium">
                  {formatFullDateTime(task.createdAt)}
                </p>
              </div>
              <div>
                <span style={{ color: "var(--sm-muted-foreground)" }}>
                  Última actualización
                </span>
                <p className="mt-0.5 font-medium">
                  {formatFullDateTime(task.updatedAt)}
                </p>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-6 py-4">
            <div>
              {confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => {
                      onDelete(task.id);
                      onClose();
                    }}
                    className="rounded-md px-3 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--sm-destructive)",
                      color: "var(--sm-destructive-foreground)",
                    }}
                  >
                    Confirmar eliminar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="sm-btn-outline px-3 py-1.5 text-xs font-medium"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDelete(true)}
                  className="sm-btn-outline px-3 py-1.5 text-xs font-medium"
                  style={{ color: "var(--sm-destructive)" }}
                >
                  Eliminar
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(task);
                  }}
                  className="sm-btn-outline sm-focus-ring inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                  <span>Editar tarea</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggle(task)}
                className="sm-btn-primary px-3.5 py-2 text-xs font-medium"
              >
                {task.completed
                  ? "Marcar como no realizada"
                  : "Marcar como completada"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Material Design 3 Variant
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="m3-task-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-surface-dim/75 p-4 backdrop-blur-sm transition-opacity duration-200 ease-out motion-reduce:transition-none ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div
        className={`m3-elevation-2 w-full max-w-lg overflow-hidden rounded-[28px] border border-outline-variant/55 bg-surface-container transition-all duration-200 ease-out motion-reduce:transition-none ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-3 scale-95 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant/40 px-6 py-5">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-0.5 text-xs font-medium text-on-primary-container">
                {CATEGORY_LABELS[task.category]}
              </span>
              <span className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-0.5 text-xs font-medium text-on-surface-variant">
                Prioridad {PRIORITY_LABELS[task.priority]}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-medium ${
                  task.completed
                    ? "bg-cat-casa-container text-cat-casa-on-container"
                    : "bg-surface-container-highest text-on-surface"
                }`}
              >
                {task.completed ? "Completada" : "Pendiente"}
              </span>
            </div>
            <h2
              id="m3-task-detail-title"
              className="font-display text-xl font-semibold leading-snug text-on-surface"
            >
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle de tarea"
            className="m3-state-layer flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          <div>
            <p className="mb-1 text-xs font-medium text-on-surface-variant">
              Descripción completa
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-on-surface">
              {task.description || "Sin descripción registrada."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-on-surface-variant">Fecha programada</span>
              <p className="mt-0.5 font-medium capitalize text-on-surface">
                {task.dueDate
                  ? formatFullDateTime(task.dueDate)
                  : "Sin fecha asignada"}
              </p>
            </div>
            <div>
              <span className="text-on-surface-variant">Hora</span>
              <p className="mt-0.5 font-medium tabular-nums text-on-surface">
                {task.dueTime || "Sin hora asignada"}
              </p>
            </div>
            <div>
              <span className="text-on-surface-variant">Creada</span>
              <p className="mt-0.5 font-medium text-on-surface">
                {formatFullDateTime(task.createdAt)}
              </p>
            </div>
            <div>
              <span className="text-on-surface-variant">
                Última actualización
              </span>
              <p className="mt-0.5 font-medium text-on-surface">
                {formatFullDateTime(task.updatedAt)}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-outline-variant/40 px-6 py-4">
          <div>
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    onDelete(task.id);
                    onClose();
                  }}
                  className="rounded-full bg-error-container px-3.5 py-2 text-xs font-semibold text-on-error-container"
                >
                  Confirmar eliminar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-full px-3 py-2 text-xs font-medium text-on-surface-variant hover:text-on-surface"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(true)}
                className="rounded-full px-3.5 py-2 text-xs font-medium text-error transition-colors hover:bg-error-container/60"
              >
                Eliminar tarea
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(task);
                }}
                className="m3-state-layer inline-flex items-center gap-1.5 rounded-full border border-outline-variant/70 bg-surface-container-low px-4 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-primary/60 hover:text-primary"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                <span>Editar tarea</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggle(task)}
              className="m3-state-layer rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-bright"
            >
              {task.completed
                ? "Marcar como no realizada"
                : "Marcar como completada"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
