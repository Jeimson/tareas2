"use client";

import { useEffect, useState } from "react";
import { formatTaskDate } from "@/lib/task-dates";
import type { Task, TaskCategory, TaskPriority } from "@/types/task";

interface TaskCardProps {
  task: Task;
  onToggle: (task: Task) => void;
  onDelete: (id: string) => void;
  onEdit?: (task: Task) => void;
  onSelect?: (task: Task) => void;
  isDeleting?: boolean;
}

const CATEGORY_STYLES: Record<
  TaskCategory,
  {
    label: string;
    badgeClass: string;
    iconColor: string;
    accentBarClass: string;
  }
> = {
  personal: {
    label: "Personal",
    badgeClass: "bg-[#7c3aed] text-white border-[#7c3aed]",
    iconColor: "text-white",
    accentBarClass: "bg-[#7c3aed]",
  },
  trabajo: {
    label: "Trabajo",
    badgeClass: "bg-[#2563eb] text-white border-[#2563eb]",
    iconColor: "text-white",
    accentBarClass: "bg-[#2563eb]",
  },
  casa: {
    label: "Casa",
    badgeClass: "bg-[#059669] text-white border-[#059669]",
    iconColor: "text-white",
    accentBarClass: "bg-[#059669]",
  },
};

const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; dotClass: string; pillClass: string }
> = {
  alta: {
    label: "Alta",
    dotClass: "bg-prio-alta",
    pillClass: "bg-prio-alta-container/80 text-prio-alta",
  },
  media: {
    label: "Media",
    dotClass: "bg-prio-media",
    pillClass: "bg-prio-media-container/80 text-prio-media",
  },
  baja: {
    label: "Baja",
    dotClass: "bg-prio-baja",
    pillClass: "bg-prio-baja-container text-prio-baja",
  },
};

function CategorySvg({ category }: { category: TaskCategory }) {
  if (category === "personal") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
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
        className="h-3.5 w-3.5"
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
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export default function TaskCard({
  task,
  onToggle,
  onDelete,
  onEdit,
  onSelect,
  isDeleting = false,
}: TaskCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = window.setTimeout(() => setConfirmingDelete(false), 4200);
    return () => window.clearTimeout(timer);
  }, [confirmingDelete]);

  const catStyle = CATEGORY_STYLES[task.category];
  const prioStyle = PRIORITY_STYLES[task.priority];

  return (
    <article
      className={`group relative flex items-start gap-3.5 overflow-hidden rounded-2xl border p-4 pl-5 transition-colors duration-200 ${
        task.completed
          ? "border-outline-variant/30 bg-surface-container-low/65 opacity-75"
          : "m3-elevation-1 border-outline-variant/45 bg-surface-container-low hover:border-outline-variant/85 hover:bg-surface-container"
      }`}
    >
      {/* Semantic Category Left Accent Bar */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-3 left-1.5 w-1 rounded-full transition-opacity duration-200 ${
          catStyle.accentBarClass
        } ${task.completed ? "opacity-35" : "opacity-85"}`}
      />

      {/* Material Design 3 Circular Checkbox */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(task);
        }}
        disabled={isDeleting}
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
        aria-pressed={task.completed}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 motion-reduce:transition-none ${
          task.completed
            ? "animate-check-pop border-primary bg-primary text-on-primary"
            : "border-outline text-transparent hover:border-primary hover:bg-primary/10"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none ${
            task.completed ? "scale-100" : "scale-50 opacity-0"
          }`}
          aria-hidden="true"
        >
          <path d="M5 13l4 4L19 7" />
        </svg>
      </button>

      {/* Main Content (clickable to inspect full task detail) */}
      <div
        className={`min-w-0 flex-1 ${onSelect ? "cursor-pointer" : ""}`}
        onClick={() => onSelect?.(task)}
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        onKeyDown={(e) => {
          if (onSelect && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onSelect(task);
          }
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            className={`text-[15px] font-semibold leading-snug transition-colors duration-200 ${
              task.completed
                ? "text-on-surface-variant line-through decoration-outline"
                : "text-on-surface"
            }`}
          >
            {task.title}
          </h3>

          {/* Edit & Delete Actions */}
          <div
            className="flex shrink-0 items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {onEdit && !confirmingDelete && (
              <button
                type="button"
                onClick={() => onEdit(task)}
                disabled={isDeleting}
                title={`Editar "${task.title}"`}
                aria-label={`Editar tarea: ${task.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant/75 transition-colors duration-150 hover:bg-primary-container/70 hover:text-primary focus-visible:opacity-100 sm:opacity-75 sm:group-hover:opacity-100"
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
            )}
            {confirmingDelete ? (
              <div className="flex items-center gap-1 rounded-full border border-error/30 bg-error-container px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDelete(task.id);
                  }}
                  disabled={isDeleting}
                  aria-label={`Confirmar eliminación de "${task.title}"`}
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-on-error-container transition-colors hover:bg-error/15"
                >
                  Eliminar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={isDeleting}
                  aria-label="Cancelar eliminación"
                  className="rounded-full p-1 text-on-error-container/80 transition-colors hover:bg-error/15 hover:text-on-error-container"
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
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                disabled={isDeleting}
                aria-label={`Eliminar tarea: ${task.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant/75 transition-colors duration-150 hover:bg-error-container/75 hover:text-error focus-visible:opacity-100 sm:opacity-75 sm:group-hover:opacity-100"
              >
                {isDeleting ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4 animate-spin text-error"
                    aria-hidden="true"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className="opacity-25"
                    />
                    <path
                      d="M21 12a9 9 0 0 0-9-9"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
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
                    <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>

        {task.description && (
          <p
            className={`mt-1 text-sm leading-relaxed ${
              task.completed
                ? "text-on-surface-variant/65 line-through"
                : "text-on-surface-variant"
            }`}
          >
            {task.description}
          </p>
        )}

        {/* Metadata Chips Row */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Category Badge */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${catStyle.badgeClass}`}
          >
            <span className={catStyle.iconColor}>
              <CategorySvg category={task.category} />
            </span>
            {catStyle.label}
          </span>

          {/* Status Badge with Icon */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              task.completed
                ? "bg-emerald-600/15 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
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
            {task.completed ? "Completada" : "Pendiente"}
          </span>

          {/* Priority Indicator */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${prioStyle.pillClass}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${prioStyle.dotClass}`}
              aria-hidden="true"
            />
            Prioridad {prioStyle.label}
          </span>

          {/* Due Date */}
          {task.dueDate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-medium tabular-nums text-on-surface-variant">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              {formatTaskDate(task.dueDate)}
            </span>
          )}

          {/* Due Time */}
          {task.dueTime && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-medium tabular-nums text-on-surface-variant">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              {task.dueTime}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
