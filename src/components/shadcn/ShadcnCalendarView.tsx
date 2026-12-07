"use client";

import { useMemo, useState } from "react";
import {
  formatFullDateTime,
  getTaskEffectiveDate,
  getTodayDateString,
  toLocalDateString,
} from "@/lib/task-dates";
import type { Task, TaskCategory } from "@/types/task";

interface ShadcnCalendarViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
  onToggleTask: (task: Task) => void;
  onCreateForDate: (dateStr: string) => void;
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;
const CATEGORY_COLORS: Record<TaskCategory, string> = {
  personal: "#9b72f8",
  trabajo: "#4f94f8",
  casa: "#2ec290",
};
const CATEGORY_LABELS: Record<TaskCategory, string> = {
  personal: "Personal",
  trabajo: "Trabajo",
  casa: "Casa",
};

function buildMonthCells(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }
  return cells;
}

export default function ShadcnCalendarView({
  tasks,
  onSelectTask,
  onToggleTask,
  onCreateForDate,
}: ShadcnCalendarViewProps) {
  const todayStr = getTodayDateString();
  const now = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [calendarMode, setCalendarMode] = useState<"month" | "day">("month");

  // Group tasks by effective YYYY-MM-DD date
  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      const key = toLocalDateString(getTaskEffectiveDate(task));
      const existing = map.get(key) ?? [];
      existing.push(task);
      map.set(key, existing);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
        if (a.dueTime) return -1;
        if (b.dueTime) return 1;
        return a.title.localeCompare(b.title);
      });
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  const monthCells = useMemo(
    () => buildMonthCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat("es-ES", {
      month: "long",
      year: "numeric",
    }).format(new Date(viewYear, viewMonth, 1));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewYear, viewMonth]);

  const selectedDayTasks = useMemo(
    () => tasksByDate.get(selectedDateStr) ?? [],
    [tasksByDate, selectedDateStr]
  );

  const { untimedTasks, timedByHour, visibleHours } = useMemo(() => {
    const untimed: Task[] = [];
    const byHour = new Map<number, Task[]>();
    const activeHours = new Set<number>();

    for (const task of selectedDayTasks) {
      if (task.dueTime && task.dueTime.includes(":")) {
        const hour = Number(task.dueTime.split(":")[0]);
        if (!Number.isNaN(hour) && hour >= 0 && hour <= 23) {
          const list = byHour.get(hour) ?? [];
          list.push(task);
          byHour.set(hour, list);
          activeHours.add(hour);
          continue;
        }
      }
      untimed.push(task);
    }

    // Standard daytime hours 07:00 - 22:00 plus any active early/late hours
    const hours: number[] = [];
    for (let h = 0; h < 24; h++) {
      if ((h >= 7 && h <= 22) || activeHours.has(h)) {
        hours.push(h);
      }
    }

    return { untimedTasks: untimed, timedByHour: byHour, visibleHours: hours };
  }, [selectedDayTasks]);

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

  const shiftSelectedDay = (deltaDays: number) => {
    const [y, m, d] = selectedDateStr.split("-").map(Number);
    const next = new Date(y, m - 1, d + deltaDays);
    setSelectedDateStr(toLocalDateString(next));
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const goToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateStr(toLocalDateString(today));
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="sm-font-heading text-2xl font-bold tracking-tight">
            Calendario
          </h1>
          <p
            className="text-sm"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Visualiza y organiza tus tareas por mes, día y hora.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div
            className="inline-flex rounded-md border p-0.5"
            style={{ backgroundColor: "var(--sm-muted)" }}
          >
            <button
              type="button"
              onClick={() => setCalendarMode("month")}
              className="rounded-sm px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor:
                  calendarMode === "month"
                    ? "var(--sm-background)"
                    : "transparent",
                color:
                  calendarMode === "month"
                    ? "var(--sm-foreground)"
                    : "var(--sm-muted-foreground)",
              }}
            >
              Mes y día
            </button>
            <button
              type="button"
              onClick={() => setCalendarMode("day")}
              className="rounded-sm px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor:
                  calendarMode === "day"
                    ? "var(--sm-background)"
                    : "transparent",
                color:
                  calendarMode === "day"
                    ? "var(--sm-foreground)"
                    : "var(--sm-muted-foreground)",
              }}
            >
              Día y hora
            </button>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="sm-btn-outline h-8 px-3 text-xs font-medium"
          >
            Hoy
          </button>
        </div>
      </div>

      {/* Main Calendar Layout */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          calendarMode === "month" ? "xl:grid-cols-12" : ""
        }`}
      >
        {/* Monthly Grid */}
        {calendarMode === "month" && (
          <section
            aria-label="Calendario mensual"
            className="sm-card p-4 sm:p-5 xl:col-span-7"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="sm-font-heading text-base font-semibold">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Mes anterior"
                  className="sm-btn-outline flex h-8 w-8 items-center justify-center text-sm"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Mes siguiente"
                  className="sm-btn-outline flex h-8 w-8 items-center justify-center text-sm"
                >
                  ›
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div
              className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-medium"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Cells */}
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell, idx) => {
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[76px] rounded-md opacity-30 sm:min-h-[92px]"
                    />
                  );
                }

                const dateKey = toLocalDateString(cell);
                const dayTasks = tasksByDate.get(dateKey) ?? [];
                const isSelected = dateKey === selectedDateStr;
                const isToday = dateKey === todayStr;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDateStr(dateKey)}
                    className="sm-focus-ring flex min-h-[76px] flex-col items-stretch rounded-md border p-1.5 text-left transition-colors sm:min-h-[92px]"
                    style={{
                      backgroundColor: isSelected
                        ? "var(--sm-accent)"
                        : "var(--sm-card)",
                      borderColor: isSelected
                        ? "var(--sm-ring)"
                        : isToday
                          ? "var(--sm-primary)"
                          : "var(--sm-border)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
                        style={{
                          backgroundColor: isToday
                            ? "var(--sm-primary)"
                            : "transparent",
                          color: isToday
                            ? "var(--sm-primary-foreground)"
                            : "var(--sm-foreground)",
                        }}
                      >
                        {cell.getDate()}
                      </span>
                      {dayTasks.length > 0 && (
                        <span
                          className="text-[10px] font-semibold tabular-nums"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 space-y-1 overflow-hidden">
                      {dayTasks.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDateStr(dateKey);
                            onSelectTask(t);
                          }}
                          className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white ${
                            t.completed ? "line-through opacity-60" : ""
                          }`}
                          style={{
                            backgroundColor: CATEGORY_COLORS[t.category],
                          }}
                          title={`${t.dueTime ? `${t.dueTime} · ` : ""}${t.title}`}
                        >
                          {t.dueTime ? `${t.dueTime} ` : ""}
                          {t.title}
                        </div>
                      ))}
                      {dayTasks.length > 2 && (
                        <p
                          className="px-1 text-[10px] font-medium"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          +{dayTasks.length - 2} más
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Day & Hourly Agenda Panel */}
        <section
          aria-label="Agenda del día por hora"
          className={`sm-card flex flex-col p-4 sm:p-5 ${
            calendarMode === "month" ? "xl:col-span-5" : ""
          }`}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <p
                className="text-xs font-medium"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Agenda por día y hora
              </p>
              <h2 className="sm-font-heading text-sm font-semibold capitalize">
                {formatFullDateTime(selectedDateStr)}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftSelectedDay(-1)}
                aria-label="Día anterior"
                className="sm-btn-outline flex h-8 w-8 items-center justify-center text-sm"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => shiftSelectedDay(1)}
                aria-label="Día siguiente"
                className="sm-btn-outline flex h-8 w-8 items-center justify-center text-sm"
              >
                ›
              </button>
              <button
                type="button"
                onClick={() => onCreateForDate(selectedDateStr)}
                className="sm-btn-primary h-8 px-3 text-xs font-medium"
              >
                + Agregar
              </button>
            </div>
          </div>

          {/* Untimed Tasks (Todo el día) */}
          {untimedTasks.length > 0 && (
            <div className="mb-4 space-y-1.5">
              <p
                className="text-[11px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Sin hora específica ({untimedTasks.length})
              </p>
              <div className="space-y-1.5">
                {untimedTasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 text-xs transition-colors hover:bg-[var(--sm-accent)]"
                    style={{
                      backgroundColor: task.completed
                        ? "var(--sm-completed-row)"
                        : "var(--sm-card)",
                    }}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={task.completed}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(task);
                      }}
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border"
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
                      {task.completed && "✓"}
                    </button>
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                      style={{
                        backgroundColor: CATEGORY_COLORS[task.category],
                      }}
                    >
                      {CATEGORY_LABELS[task.category]}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate font-medium ${
                        task.completed ? "line-through opacity-65" : ""
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hourly Timeline */}
          <div className="max-h-[460px] flex-1 space-y-1 overflow-y-auto pr-1">
            {visibleHours.map((hour) => {
              const hourLabel = `${String(hour).padStart(2, "0")}:00`;
              const hourTasks = timedByHour.get(hour) ?? [];

              return (
                <div
                  key={hour}
                  className="flex min-h-[40px] items-start gap-3 border-t py-1.5"
                >
                  <span
                    className="w-11 shrink-0 pt-0.5 text-xs font-medium tabular-nums"
                    style={{ color: "var(--sm-muted-foreground)" }}
                  >
                    {hourLabel}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {hourTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => onSelectTask(task)}
                        className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors hover:bg-[var(--sm-accent)]"
                        style={{
                          borderLeftWidth: "3px",
                          borderLeftColor: CATEGORY_COLORS[task.category],
                          backgroundColor: task.completed
                            ? "var(--sm-completed-row)"
                            : "var(--sm-card)",
                        }}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={task.completed}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTask(task);
                          }}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border"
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
                          {task.completed && "✓"}
                        </button>
                        <span
                          className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
                          style={{ color: "var(--sm-muted-foreground)" }}
                        >
                          {task.dueTime}
                        </span>
                        <span
                          className={`min-w-0 flex-1 truncate font-medium ${
                            task.completed ? "line-through opacity-65" : ""
                          }`}
                        >
                          {task.title}
                        </span>
                        <span
                          className="hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white sm:inline"
                          style={{
                            backgroundColor: CATEGORY_COLORS[task.category],
                          }}
                        >
                          {CATEGORY_LABELS[task.category]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
