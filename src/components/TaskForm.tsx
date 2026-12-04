"use client";

import { useEffect, useState, type FormEvent } from "react";
import CalendarTimePicker from "@/components/CalendarTimePicker";
import { getTodayDateString } from "@/lib/task-dates";
import { useAnimatedOpen } from "@/lib/use-animated-modal";
import type { CreateTaskInput, TaskCategory, TaskPriority } from "@/types/task";

interface TaskFormProps {
  onCreateTask: (input: CreateTaskInput) => Promise<boolean>;
  defaultCategory?: TaskCategory;
}

const CATEGORIES: {
  value: TaskCategory;
  label: string;
  selectedClass: string;
}[] = [
  {
    value: "personal",
    label: "Personal",
    selectedClass:
      "bg-cat-personal-container text-cat-personal-on-container border-cat-personal/60",
  },
  {
    value: "trabajo",
    label: "Trabajo",
    selectedClass:
      "bg-cat-trabajo-container text-cat-trabajo-on-container border-cat-trabajo/60",
  },
  {
    value: "casa",
    label: "Casa",
    selectedClass:
      "bg-cat-casa-container text-cat-casa-on-container border-cat-casa/60",
  },
];

const PRIORITIES: {
  value: TaskPriority;
  label: string;
  dotClass: string;
  selectedClass: string;
}[] = [
  {
    value: "alta",
    label: "Alta",
    dotClass: "bg-prio-alta",
    selectedClass:
      "bg-prio-alta-container text-prio-alta border-prio-alta/50",
  },
  {
    value: "media",
    label: "Media",
    dotClass: "bg-prio-media",
    selectedClass:
      "bg-prio-media-container text-prio-media border-prio-media/50",
  },
  {
    value: "baja",
    label: "Baja",
    dotClass: "bg-prio-baja",
    selectedClass:
      "bg-prio-baja-container text-prio-baja border-outline/50",
  },
];

export default function TaskForm({
  onCreateTask,
  defaultCategory = "personal",
}: TaskFormProps) {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileSheet = useAnimatedOpen(mobileOpen, 220);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>(defaultCategory);
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [dueDate, setDueDate] = useState(() => getTodayDateString());
  const [dueTime, setDueTime] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("media");
    setDueDate(getTodayDateString());
    setDueTime("");
    setValidationError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setValidationError("Escribe un título para tu tarea.");
      return;
    }
    if (trimmedTitle.length > 140) {
      setValidationError("El título no puede superar los 140 caracteres.");
      return;
    }

    setValidationError(null);
    setSubmitting(true);

    try {
      const payload: CreateTaskInput = {
        title: trimmedTitle,
        category,
        priority,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(dueDate ? { dueDate } : {}),
        ...(dueTime ? { dueTime } : {}),
      };

      const ok = await onCreateTask(payload);
      if (ok) {
        resetForm();
        setExpanded(false);
        setMobileOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderFormFields = (idPrefix: string, isModal: boolean) => (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Title input */}
      <div>
        <label htmlFor={`${idPrefix}-title`} className="sr-only">
          Título de la tarea
        </label>
        <div className="relative">
          <input
            id={`${idPrefix}-title`}
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onFocus={() => {
              if (!isModal) setExpanded(true);
            }}
            placeholder="¿Qué necesitas hacer hoy?"
            maxLength={140}
            disabled={submitting}
            autoComplete="off"
            aria-invalid={Boolean(validationError)}
            aria-describedby={
              validationError ? `${idPrefix}-title-error` : undefined
            }
            className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-[15px] text-on-surface placeholder:text-on-surface-variant/65 transition-colors focus:border-primary focus:bg-surface-container-lowest focus:outline-none"
          />
          {title.length >= 110 && (
            <span
              aria-live="polite"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs tabular-nums text-on-surface-variant"
            >
              {title.length}/140
            </span>
          )}
        </div>
        {validationError && (
          <p
            id={`${idPrefix}-title-error`}
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-error"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16h.01" strokeLinecap="round" />
            </svg>
            {validationError}
          </p>
        )}
      </div>

      {/* Expandable Details */}
      {(expanded || isModal) && (
        <div className="animate-m3-reveal space-y-4">
          {/* Optional Description */}
          <div>
            <label
              htmlFor={`${idPrefix}-desc`}
              className="mb-1.5 block text-xs font-medium text-on-surface-variant"
            >
              Descripción{" "}
              <span className="font-normal opacity-75">(opcional)</span>
            </label>
            <textarea
              id={`${idPrefix}-desc`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Añade detalles, notas o pasos clave..."
              rows={2}
              maxLength={500}
              disabled={submitting}
              className="w-full resize-none rounded-2xl border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/65 transition-colors focus:border-primary focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>

          {/* Category, Priority, Date & Optional Time Controls */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            {/* Category Radio Chips */}
            <div className="sm:col-span-6">
              <span className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Categoría
              </span>
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label="Seleccionar categoría"
              >
                {CATEGORIES.map((item) => {
                  const selected = category === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={submitting}
                      onClick={() => setCategory(item.value)}
                      className={`m3-state-layer inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? item.selectedClass
                          : "border-outline-variant/60 bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {selected && (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3 w-3"
                          aria-hidden="true"
                        >
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Priority Radio Chips */}
            <div className="sm:col-span-6">
              <span className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Prioridad
              </span>
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label="Seleccionar prioridad"
              >
                {PRIORITIES.map((item) => {
                  const selected = priority === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={submitting}
                      onClick={() => setPriority(item.value)}
                      className={`m3-state-layer inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? item.selectedClass
                          : "border-outline-variant/60 bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${item.dotClass}`}
                        aria-hidden="true"
                      />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Calendar Time Picker */}
            <div className="sm:col-span-12">
              <CalendarTimePicker
                dueDate={dueDate}
                dueTime={dueTime}
                onChangeDate={setDueDate}
                onChangeTime={setDueTime}
                disabled={submitting}
                variant="m3"
              />
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-end gap-2.5 border-t border-outline-variant/35 pt-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                resetForm();
                if (isModal) {
                  setMobileOpen(false);
                } else {
                  setExpanded(false);
                }
              }}
              className="m3-state-layer rounded-full px-4 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="m3-state-layer inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-bright disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4 animate-spin"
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
                  Guardando...
                </>
              ) : (
                <>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Agregar tarea
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </form>
  );

  return (
    <>
      {/* Elevated M3 Quick-Add Surface */}
      <section
        aria-label="Crear nueva tarea"
        className="m3-elevation-1 rounded-[28px] border border-outline-variant/45 bg-surface-container p-4 sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <h2 className="font-display text-sm font-semibold text-on-surface">
              Nueva tarea
            </h2>
          </div>

          {!expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="m3-state-layer rounded-full bg-surface-container-high px-3 py-1 text-xs font-medium text-primary transition-colors"
            >
              Más opciones
            </button>
          )}
        </div>

        {renderFormFields("desktop", false)}
      </section>

      {/* Mobile M3 Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir formulario para nueva tarea"
        className="m3-fab-shadow fixed bottom-6 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-on-primary transition-transform duration-200 hover:scale-105 active:scale-95 motion-reduce:transition-none sm:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      {/* Mobile M3 Glass-Backdrop Bottom Sheet */}
      {mobileSheet.mounted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-task-form-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileOpen(false);
            }
          }}
          className={`fixed inset-0 z-50 flex items-end justify-center bg-surface-dim/75 backdrop-blur-sm transition-opacity duration-200 ease-out motion-reduce:transition-none sm:hidden ${
            mobileSheet.visible ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div
            className={`m3-elevation-2 w-full rounded-t-[28px] border-t border-outline-variant/55 bg-surface-container p-5 pb-8 transition-transform duration-200 ease-out motion-reduce:transition-none ${
              mobileSheet.visible ? "translate-y-0" : "translate-y-full"
            }`}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-outline-variant/80" />
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="mobile-task-form-title"
                className="font-display text-base font-semibold text-on-surface"
              >
                Nueva tarea
              </h2>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar formulario"
                className="m3-state-layer flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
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
            {renderFormFields("mobile", true)}
          </div>
        </div>
      )}
    </>
  );
}
