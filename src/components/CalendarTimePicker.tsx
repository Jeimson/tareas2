"use client";

import { useMemo, useState } from "react";
import {
  formatTaskDate,
  getTodayDateString,
  parseLocalDate,
  toLocalDateString,
} from "@/lib/task-dates";

interface CalendarTimePickerProps {
  dueDate: string;
  dueTime: string;
  onChangeDate: (date: string) => void;
  onChangeTime: (time: string) => void;
  disabled?: boolean;
  variant?: "m3" | "shadcn";
}

const WEEKDAYS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"] as const;
const QUICK_TIMES = ["08:00", "09:00", "12:00", "15:00", "18:00", "20:00"] as const;
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"] as const;

function buildCalendarGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }
  return cells;
}

export default function CalendarTimePicker({
  dueDate,
  dueTime,
  onChangeDate,
  onChangeTime,
  disabled = false,
  variant = "m3",
}: CalendarTimePickerProps) {
  const initialDate = useMemo(() => {
    return parseLocalDate(dueDate) ?? new Date();
  }, [dueDate]);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const todayStr = getTodayDateString();
  const cells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat("es-ES", {
      month: "long",
      year: "numeric",
    }).format(new Date(viewYear, viewMonth, 1));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewYear, viewMonth]);

  const [selectedHour, selectedMinute] = useMemo(() => {
    if (!dueTime || !dueTime.includes(":")) return ["09", "00"];
    const [h, m] = dueTime.split(":");
    return [h || "09", m || "00"];
  }, [dueTime]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const summaryLabel = useMemo(() => {
    const datePart = dueDate ? formatTaskDate(dueDate) : "Elegir fecha";
    const timePart = dueTime ? dueTime : "Sin hora";
    return `${datePart} · ${timePart}`;
  }, [dueDate, dueTime]);

  const isShadcn = variant === "shadcn";

  return (
    <div className="space-y-2">
      <span
        className={
          isShadcn
            ? "block text-xs font-medium"
            : "block text-xs font-medium text-on-surface-variant"
        }
      >
        Fecha y hora (Calendar Time)
      </span>

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={
          isShadcn
            ? "sm-input sm-focus-ring flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-xs font-medium disabled:opacity-50"
            : "flex w-full items-center justify-between gap-2 rounded-2xl border border-outline-variant/60 bg-surface-container-low px-3.5 py-2.5 text-left text-xs font-medium text-on-surface transition-colors hover:border-primary/60 focus:border-primary focus:outline-none disabled:opacity-50"
        }
      >
        <span className="flex items-center gap-2 truncate">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={
              isShadcn ? "h-4 w-4 shrink-0" : "h-4 w-4 shrink-0 text-primary"
            }
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span className="truncate tabular-nums">{summaryLabel}</span>
        </span>

        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {/* Visual Calendar + Time Picker Panel */}
      {open && (
        <div
          className={
            isShadcn
              ? "sm-card grid grid-cols-1 gap-4 p-3.5 sm:grid-cols-12"
              : "animate-m3-reveal grid grid-cols-1 gap-4 rounded-2xl border border-outline-variant/60 bg-surface-container-low p-3.5 sm:grid-cols-12"
          }
        >
          {/* Calendar Side */}
          <div className="sm:col-span-7">
            <div className="mb-2.5 flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Mes anterior"
                className={
                  isShadcn
                    ? "sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
                    : "flex h-7 w-7 items-center justify-center rounded-full border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                }
              >
                ‹
              </button>
              <span className="text-xs font-semibold">{monthLabel}</span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Mes siguiente"
                className={
                  isShadcn
                    ? "sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
                    : "flex h-7 w-7 items-center justify-center rounded-full border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                }
              >
                ›
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-medium opacity-70">
              {WEEKDAYS.map((wd) => (
                <span key={wd}>{wd}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell, idx) => {
                if (!cell) {
                  return <span key={`empty-${idx}`} className="h-7" />;
                }
                const cellStr = toLocalDateString(cell);
                const isSelected = cellStr === dueDate;
                const isToday = cellStr === todayStr;

                return (
                  <button
                    key={cellStr}
                    type="button"
                    onClick={() => onChangeDate(cellStr)}
                    className={
                      isShadcn
                        ? "h-7 rounded-md text-xs font-medium tabular-nums transition-colors"
                        : `h-7 rounded-full text-xs font-medium tabular-nums transition-colors ${
                            isSelected
                              ? "bg-primary font-semibold text-on-primary"
                              : isToday
                                ? "border border-primary/60 text-primary hover:bg-primary-container/50"
                                : "text-on-surface hover:bg-surface-container-high"
                          }`
                    }
                    style={
                      isShadcn
                        ? {
                            backgroundColor: isSelected
                              ? "var(--sm-primary)"
                              : isToday
                                ? "var(--sm-accent)"
                                : "transparent",
                            color: isSelected
                              ? "var(--sm-primary-foreground)"
                              : "var(--sm-foreground)",
                          }
                        : undefined
                    }
                  >
                    {cell.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t pt-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  onChangeDate(toLocalDateString(now));
                }}
                className={
                  isShadcn
                    ? "sm-btn-ghost px-2 py-1 text-[11px] font-medium"
                    : "rounded-full px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary-container/40"
                }
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => onChangeDate("")}
                className={
                  isShadcn
                    ? "sm-btn-ghost px-2 py-1 text-[11px] font-medium"
                    : "rounded-full px-2.5 py-1 text-[11px] font-medium text-on-surface-variant hover:text-on-surface"
                }
              >
                Sin fecha
              </button>
            </div>
          </div>

          {/* Time Picker Side */}
          <div className="flex flex-col justify-between border-t pt-3 sm:col-span-5 sm:border-l sm:border-t-0 sm:pl-3.5 sm:pt-0">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Hora</span>
                {dueTime && (
                  <button
                    type="button"
                    onClick={() => onChangeTime("")}
                    className="text-[11px] opacity-75 hover:opacity-100"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] opacity-75">
                    Hora
                  </label>
                  <select
                    aria-label="Seleccionar hora"
                    value={dueTime ? selectedHour : ""}
                    onChange={(e) => {
                      if (!e.target.value) {
                        onChangeTime("");
                      } else {
                        onChangeTime(`${e.target.value}:${selectedMinute}`);
                      }
                    }}
                    className={
                      isShadcn
                        ? "sm-input h-8 w-full px-2 text-xs tabular-nums"
                        : "w-full rounded-xl border border-outline-variant/60 bg-surface-container px-2 py-1.5 text-xs tabular-nums text-on-surface focus:border-primary focus:outline-none"
                    }
                    style={
                      isShadcn
                        ? { backgroundColor: "var(--sm-background)" }
                        : undefined
                    }
                  >
                    <option value="">--</option>
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] opacity-75">
                    Min
                  </label>
                  <select
                    aria-label="Seleccionar minutos"
                    value={dueTime ? selectedMinute : ""}
                    onChange={(e) => {
                      if (!e.target.value) {
                        onChangeTime("");
                      } else {
                        onChangeTime(`${selectedHour}:${e.target.value}`);
                      }
                    }}
                    className={
                      isShadcn
                        ? "sm-input h-8 w-full px-2 text-xs tabular-nums"
                        : "w-full rounded-xl border border-outline-variant/60 bg-surface-container px-2 py-1.5 text-xs tabular-nums text-on-surface focus:border-primary focus:outline-none"
                    }
                    style={
                      isShadcn
                        ? { backgroundColor: "var(--sm-background)" }
                        : undefined
                    }
                  >
                    <option value="">--</option>
                    {MINUTES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[11px] opacity-75">
                  Accesos rápidos
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_TIMES.map((qt) => {
                    const active = dueTime === qt;
                    return (
                      <button
                        key={qt}
                        type="button"
                        onClick={() => onChangeTime(qt)}
                        className={
                          isShadcn
                            ? "rounded-md border py-1 text-[11px] font-medium tabular-nums transition-colors"
                            : `rounded-full border py-1 text-[11px] font-medium tabular-nums transition-colors ${
                                active
                                  ? "border-primary bg-primary text-on-primary"
                                  : "border-outline-variant/55 text-on-surface-variant hover:text-on-surface"
                              }`
                        }
                        style={
                          isShadcn
                            ? {
                                backgroundColor: active
                                  ? "var(--sm-primary)"
                                  : "transparent",
                                color: active
                                  ? "var(--sm-primary-foreground)"
                                  : "var(--sm-foreground)",
                                borderColor: active
                                  ? "var(--sm-primary)"
                                  : "var(--sm-border)",
                              }
                            : undefined
                        }
                      >
                        {qt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className={
                isShadcn
                  ? "sm-btn-primary mt-3 h-8 w-full text-xs font-medium"
                  : "mt-3 w-full rounded-full bg-primary-container py-1.5 text-xs font-semibold text-on-primary-container"
              }
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
