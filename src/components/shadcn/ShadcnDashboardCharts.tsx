"use client";

import { useMemo, useState } from "react";
import { getTaskEffectiveDate } from "@/lib/task-dates";
import type { Task, TaskCategory } from "@/types/task";

interface ShadcnDashboardChartsProps {
  tasks: Task[];
}

type PieMode = "all" | "completed" | "pending";

const MONTH_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const;

const WEEKDAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

const CATEGORY_META: {
  key: TaskCategory;
  label: string;
  color: string;
}[] = [
  { key: "personal", label: "Personal", color: "#9b72f8" },
  { key: "trabajo", label: "Trabajo", color: "#4f94f8" },
  { key: "casa", label: "Casa", color: "#2ec290" },
];

function getMondayOfWeek(reference: Date): Date {
  const d = new Date(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate()
  );
  const day = d.getDay(); // 0 = Sun, 1 = Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline (same smooth curve math as
 * Recharts `<Area type="monotone" />` in Shadcn's Traffic Overview).
 */
function buildMonotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = pts[i + 1].x - pts[i].x;
    const dyi = pts[i + 1].y - pts[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (slopes[i - 1] + slopes[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        tangents[i] = t * a * slopes[i];
        tangents[i + 1] = t * b * slopes[i];
      }
    }
  }

  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const seg = dx[i] / 3;
    const cp1x = p0.x + seg;
    const cp1y = p0.y + tangents[i] * seg;
    const cp2x = p1.x - seg;
    const cp2y = p1.y - tangents[i + 1] * seg;
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildMonotoneAreaPath(
  pts: { x: number; y: number }[],
  baselineY: number
): string {
  if (pts.length === 0) return "";
  const line = buildMonotonePath(pts);
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${line} L${last.x.toFixed(1)},${baselineY.toFixed(1)} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describePieSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  const largeArc = sweep > 180 ? 1 : 0;
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export default function ShadcnDashboardCharts({
  tasks,
}: ShadcnDashboardChartsProps) {
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [weekOffset, setWeekOffset] = useState(0);
  const [pieMode, setPieMode] = useState<PieMode>("all");
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<TaskCategory | null>(
    null
  );
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  // 1. Bar Chart Data: Total tasks per month for selectedYear
  const monthlyData = useMemo(() => {
    const counts = Array.from({ length: 12 }, (_, monthIdx) => ({
      monthIdx,
      label: MONTH_SHORT[monthIdx],
      total: 0,
      completed: 0,
      pending: 0,
    }));

    for (const task of tasks) {
      const d = getTaskEffectiveDate(task);
      if (d.getFullYear() === selectedYear) {
        const entry = counts[d.getMonth()];
        entry.total += 1;
        if (task.completed) entry.completed += 1;
        else entry.pending += 1;
      }
    }

    const maxTotal = Math.max(4, ...counts.map((c) => c.total));
    const yearTotal = counts.reduce((acc, c) => acc + c.total, 0);
    return { counts, maxTotal, yearTotal };
  }, [tasks, selectedYear]);

  // 2. Pie Chart Data: Tasks by category (totales, completadas, pendientes)
  const categoryPieData = useMemo(() => {
    const breakdown = CATEGORY_META.map((meta) => {
      const catTasks = tasks.filter((t) => t.category === meta.key);
      const total = catTasks.length;
      const completed = catTasks.filter((t) => t.completed).length;
      const pending = total - completed;
      const value =
        pieMode === "all" ? total : pieMode === "completed" ? completed : pending;
      return {
        ...meta,
        total,
        completed,
        pending,
        value,
      };
    });

    const sum = breakdown.reduce((acc, item) => acc + item.value, 0);
    let currentAngle = 0;
    const slices = breakdown.map((item) => {
      const pct = sum > 0 ? Math.round((item.value / sum) * 100) : 0;
      const angle = sum > 0 ? (item.value / sum) * 360 : 0;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;
      return {
        ...item,
        pct,
        startAngle,
        endAngle,
      };
    });

    return { slices, sum };
  }, [tasks, pieMode]);

  // 3. Full-width Line/Area Chart Data: Completed & Pending per day for selected week
  const weeklyData = useMemo(() => {
    const baseMonday = getMondayOfWeek(now);
    const weekStart = addDays(baseMonday, weekOffset * 7);
    const weekEnd = addDays(weekStart, 6);

    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      return {
        idx: i,
        label: WEEKDAY_SHORT[i],
        dayNum: date.getDate(),
        date,
        completed: 0,
        pending: 0,
      };
    });

    for (const task of tasks) {
      const d = getTaskEffectiveDate(task);
      if (d >= weekStart && d <= weekEnd) {
        const diffDays = Math.round(
          (d.getTime() - weekStart.getTime()) / 86_400_000
        );
        if (diffDays >= 0 && diffDays < 7) {
          if (task.completed) days[diffDays].completed += 1;
          else days[diffDays].pending += 1;
        }
      }
    }

    const maxVal = Math.max(
      4,
      ...days.map((d) => Math.max(d.completed, d.pending))
    );

    const fmt = new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
    });
    const rangeLabel = `${fmt.format(weekStart)} – ${fmt.format(weekEnd)}`;
    const totalCompleted = days.reduce((s, d) => s + d.completed, 0);
    const totalPending = days.reduce((s, d) => s + d.pending, 0);

    return { days, maxVal, rangeLabel, totalCompleted, totalPending };
  }, [tasks, now, weekOffset]);

  // Full-width SVG Line Chart geometry (Traffic Overview proportions)
  const lineChartW = 820;
  const lineChartH = 230;
  const padL = 38;
  const padR = 26;
  const padT = 20;
  const padB = 38;
  const plotW = lineChartW - padL - padR;
  const plotH = lineChartH - padT - padB;
  const baselineY = padT + plotH;

  const getLineCoords = (values: number[]) =>
    values.map((val, i) => {
      const x = padL + (i / 6) * plotW;
      const y = padT + plotH - (val / weeklyData.maxVal) * plotH;
      return { x, y, val };
    });

  const completedCoords = getLineCoords(
    weeklyData.days.map((d) => d.completed)
  );
  const pendingCoords = getLineCoords(weeklyData.days.map((d) => d.pending));

  const completedLinePath = buildMonotonePath(completedCoords);
  const completedAreaPath = buildMonotoneAreaPath(completedCoords, baselineY);
  const pendingLinePath = buildMonotonePath(pendingCoords);
  const pendingAreaPath = buildMonotoneAreaPath(pendingCoords, baselineY);

  const activeHoveredSlice = hoveredCategory
    ? categoryPieData.slices.find((s) => s.key === hoveredCategory) ?? null
    : null;

  return (
    <section
      aria-label="Gráficos de rendimiento de tareas"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {/* Chart 1: Bar Chart — Total de tareas por mes */}
      <div className="sm-card flex flex-col justify-between p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="sm-font-heading text-sm font-semibold">
              Total de tareas por mes
            </h2>
            <p
              className="text-xs"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              {hoveredMonth !== null
                ? `${MONTH_SHORT[hoveredMonth]} ${selectedYear}: ${monthlyData.counts[hoveredMonth].total} total (${monthlyData.counts[hoveredMonth].completed} comp., ${monthlyData.counts[hoveredMonth].pending} pend.)`
                : `Total en ${selectedYear}: ${monthlyData.yearTotal} ${
                    monthlyData.yearTotal === 1 ? "tarea" : "tareas"
                  }`}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              aria-label="Año anterior"
              className="sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
            >
              ‹
            </button>
            <span className="px-2 text-xs font-semibold tabular-nums">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
            >
              ›
            </button>
          </div>
        </div>

        {/* SVG Bar Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 420 194"
            className="h-52 w-full min-w-[300px]"
            role="img"
            aria-label={`Gráfico de barras de tareas por mes en ${selectedYear}`}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = 20 + (1 - ratio) * 136;
              const tickVal = Math.round(monthlyData.maxTotal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1="32"
                    x2="412"
                    y1={y}
                    y2={y}
                    stroke="var(--sm-border)"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  />
                  <text
                    x="26"
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11.5"
                    fill="var(--sm-muted-foreground)"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {monthlyData.counts.map((item, idx) => {
              const colW = 380 / 12;
              const barW = 18;
              const x = 32 + idx * colW + (colW - barW) / 2;
              const barH = (item.total / monthlyData.maxTotal) * 136;
              const y = 156 - barH;
              const isCurrent =
                selectedYear === now.getFullYear() && idx === now.getMonth();
              const isHovered = hoveredMonth === idx;

              return (
                <g
                  key={item.label}
                  onMouseEnter={() => setHoveredMonth(idx)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={32 + idx * colW}
                    y="12"
                    width={colW}
                    height="164"
                    fill="transparent"
                  />
                  <rect
                    x={x}
                    y={barH > 0 ? y : 154}
                    width={barW}
                    height={barH > 0 ? barH : 2}
                    rx="4"
                    fill={
                      isHovered || isCurrent
                        ? "#4f94f8"
                        : "var(--sm-chart-1)"
                    }
                    fillOpacity={barH > 0 ? (isHovered ? 1 : 0.85) : 0.22}
                  />
                  {item.total > 0 && (
                    <text
                      x={x + barW / 2}
                      y={Math.max(14, y - 5)}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="600"
                      fill="var(--sm-foreground)"
                    >
                      {item.total}
                    </text>
                  )}
                  <text
                    x={x + barW / 2}
                    y="178"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight={isCurrent ? "700" : "500"}
                    fill={
                      isCurrent
                        ? "var(--sm-foreground)"
                        : "var(--sm-muted-foreground)"
                    }
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Chart 2: Pie Chart — Tareas por categoría (Totales, Completadas, Pendientes) */}
      <div className="sm-card flex flex-col justify-between p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="sm-font-heading text-sm font-semibold">
              Tareas por categoría
            </h2>
            <p
              className="text-xs"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              {activeHoveredSlice
                ? `${activeHoveredSlice.label}: ${activeHoveredSlice.total} total · ${activeHoveredSlice.completed} comp. · ${activeHoveredSlice.pending} pend.`
                : "Distribución por Personal, Trabajo y Casa"}
            </p>
          </div>

          {/* Mode Tabs: Totales / Completadas / Pendientes */}
          <div
            className="inline-flex rounded-md border p-0.5"
            style={{ backgroundColor: "var(--sm-muted)" }}
            role="group"
            aria-label="Filtrar gráfico circular por estado"
          >
            {(
              [
                { value: "all", label: "Totales" },
                { value: "completed", label: "Completadas" },
                { value: "pending", label: "Pendientes" },
              ] as const
            ).map((tab) => {
              const active = pieMode === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPieMode(tab.value)}
                  className="rounded-sm px-2 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor: active
                      ? "var(--sm-background)"
                      : "transparent",
                    color: active
                      ? "var(--sm-foreground)"
                      : "var(--sm-muted-foreground)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pie SVG + Detailed Breakdown Legend */}
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 180 180"
              className="h-44 w-44"
              role="img"
              aria-label="Gráfico circular de tareas por categoría"
            >
              {categoryPieData.sum === 0 ? (
                <circle
                  cx="90"
                  cy="90"
                  r="64"
                  fill="none"
                  stroke="var(--sm-muted)"
                  strokeWidth="22"
                />
              ) : (
                categoryPieData.slices.map((slice) => {
                  if (slice.value === 0) return null;
                  const isHovered = hoveredCategory === slice.key;
                  const outerR = isHovered ? 78 : 74;
                  const innerR = 46;

                  // Full 360° single-category ring case
                  if (slice.value === categoryPieData.sum) {
                    return (
                      <circle
                        key={slice.key}
                        cx="90"
                        cy="90"
                        r={(outerR + innerR) / 2}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={outerR - innerR}
                        onMouseEnter={() => setHoveredCategory(slice.key)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        className="cursor-pointer transition-all duration-150"
                      />
                    );
                  }

                  return (
                    <path
                      key={slice.key}
                      d={describePieSlice(
                        90,
                        90,
                        outerR,
                        innerR,
                        slice.startAngle,
                        slice.endAngle
                      )}
                      fill={slice.color}
                      stroke="var(--sm-card)"
                      strokeWidth="2"
                      onMouseEnter={() => setHoveredCategory(slice.key)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className="cursor-pointer transition-all duration-150"
                    />
                  );
                })
              )}
            </svg>

            {/* Center Metric */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="sm-font-heading text-2xl font-bold leading-none tabular-nums">
                {activeHoveredSlice
                  ? activeHoveredSlice.value
                  : categoryPieData.sum}
              </span>
              <span
                className="mt-1 text-[11px] font-medium"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                {activeHoveredSlice
                  ? activeHoveredSlice.label
                  : pieMode === "all"
                    ? "Totales"
                    : pieMode === "completed"
                      ? "Completadas"
                      : "Pendientes"}
              </span>
            </div>
          </div>

          {/* Right Legend with Total / Completed / Pending per Category */}
          <div className="w-full flex-1 space-y-2">
            {categoryPieData.slices.map((slice) => {
              const isHovered = hoveredCategory === slice.key;
              return (
                <div
                  key={slice.key}
                  onMouseEnter={() => setHoveredCategory(slice.key)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors"
                  style={{
                    backgroundColor: isHovered
                      ? "var(--sm-accent)"
                      : "transparent",
                    borderColor: isHovered
                      ? "var(--sm-ring)"
                      : "var(--sm-border)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-semibold">{slice.label}</span>
                    </div>
                    <p
                      className="mt-0.5 text-[11px] tabular-nums"
                      style={{ color: "var(--sm-muted-foreground)" }}
                    >
                      {slice.completed} comp. · {slice.pending} pend.
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold">{slice.value}</p>
                    <p
                      className="text-[11px]"
                      style={{ color: "var(--sm-muted-foreground)" }}
                    >
                      {slice.pct}%
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chart 3: Full-Width Line/Area Chart — Traffic Overview Style */}
      <div className="sm-card flex flex-col justify-between p-4 sm:p-5 lg:col-span-2">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="sm-font-heading text-sm font-semibold">
              Completadas y pendientes por semana
            </h2>
            <p
              className="text-xs"
              style={{ color: "var(--sm-muted-foreground)" }}
            >
              {hoveredDayIdx !== null
                ? `${weeklyData.days[hoveredDayIdx].label} ${weeklyData.days[hoveredDayIdx].dayNum}: ${weeklyData.days[hoveredDayIdx].completed} completadas · ${weeklyData.days[hoveredDayIdx].pending} pendientes`
                : `${weeklyData.rangeLabel} (${weeklyData.totalCompleted} comp. · ${weeklyData.totalPending} pend.)`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Legend */}
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "#2ec290" }}
                />
                <span>Completadas ({weeklyData.totalCompleted})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "#f59e0b" }}
                />
                <span>Pendientes ({weeklyData.totalPending})</span>
              </span>
            </div>

            {/* Week Switcher Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Semana anterior"
                title="Semana anterior"
                className="sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                disabled={weekOffset === 0}
                className="sm-btn-outline h-7 px-2 text-[11px] font-medium disabled:opacity-50"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Semana siguiente"
                title="Semana siguiente"
                className="sm-btn-outline flex h-7 w-7 items-center justify-center text-xs"
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* Full-width SVG Dual Area Chart (Shadcn Traffic Overview style) */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineChartW} ${lineChartH}`}
            className="h-56 w-full min-w-[460px]"
            role="img"
            aria-label={`Gráfico de líneas de tareas completadas y pendientes para la semana ${weeklyData.rangeLabel}`}
          >
            {/* Clean Y-axis labels only (no axis line, no tick lines) */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + (1 - ratio) * plotH;
              const tickVal = Math.round(weeklyData.maxVal * ratio);
              return (
                <text
                  key={ratio}
                  x={padL - 10}
                  y={y + 4.5}
                  textAnchor="end"
                  fontSize="13.5"
                  fill="#888888"
                >
                  {tickVal}
                </text>
              );
            })}

            {/* Monotone Area Fills */}
            <path d={pendingAreaPath} fill="#f59e0b" fillOpacity="0.12" />
            <path d={completedAreaPath} fill="#2ec290" fillOpacity="0.16" />

            {/* Smooth Monotone Strokes */}
            <path
              d={pendingLinePath}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={completedLinePath}
              fill="none"
              stroke="#2ec290"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Hover Columns & Clean X-axis Labels */}
            {weeklyData.days.map((day, idx) => {
              const compPt = completedCoords[idx];
              const pendPt = pendingCoords[idx];
              const isHovered = hoveredDayIdx === idx;
              return (
                <g
                  key={`${day.label}-${day.dayNum}`}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="cursor-pointer"
                >
                  {isHovered && (
                    <>
                      <line
                        x1={compPt.x}
                        x2={compPt.x}
                        y1={padT}
                        y2={baselineY}
                        stroke="var(--sm-border)"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={pendPt.x}
                        cy={pendPt.y}
                        r="4.5"
                        fill="#f59e0b"
                        stroke="var(--sm-card)"
                        strokeWidth="2"
                      />
                      <circle
                        cx={compPt.x}
                        cy={compPt.y}
                        r="4.5"
                        fill="#2ec290"
                        stroke="var(--sm-card)"
                        strokeWidth="2"
                      />
                    </>
                  )}
                  <rect
                    x={compPt.x - 54}
                    y={padT}
                    width="108"
                    height={plotH + 28}
                    fill="transparent"
                  />
                  <text
                    x={compPt.x}
                    y={lineChartH - 8}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight={isHovered ? "600" : "400"}
                    fill={isHovered ? "var(--sm-foreground)" : "#888888"}
                  >
                    {day.label} {day.dayNum}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
