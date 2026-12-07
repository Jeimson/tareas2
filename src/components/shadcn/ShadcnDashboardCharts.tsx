"use client";

import { useMemo, useState } from "react";
import { getTaskEffectiveDate } from "@/lib/task-dates";
import type { Task } from "@/types/task";

interface ShadcnDashboardChartsProps {
  tasks: Task[];
}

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

export default function ShadcnDashboardCharts({
  tasks,
}: ShadcnDashboardChartsProps) {
  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [weekOffset, setWeekOffset] = useState(0);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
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

  // 2. Line Chart Data: Completed & Pending per day for the selected week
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

  // SVG Line Chart geometry
  const lineChartW = 420;
  const lineChartH = 180;
  const padL = 28;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = lineChartW - padL - padR;
  const plotH = lineChartH - padT - padB;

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

  const toPolyline = (pts: { x: number; y: number }[]) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  const toAreaPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    const baseline = padT + plotH;
    const linePart = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    return `${linePart} L${pts[pts.length - 1].x.toFixed(1)},${baseline} L${pts[0].x.toFixed(1)},${baseline} Z`;
  };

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
            viewBox="0 0 420 185"
            className="h-48 w-full min-w-[300px]"
            role="img"
            aria-label={`Gráfico de barras de tareas por mes en ${selectedYear}`}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = 16 + (1 - ratio) * 136;
              const tickVal = Math.round(monthlyData.maxTotal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1="28"
                    x2="412"
                    y1={y}
                    y2={y}
                    stroke="var(--sm-border)"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  />
                  <text
                    x="22"
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="var(--sm-muted-foreground)"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {/* 12 Month Bars */}
            {monthlyData.counts.map((item, idx) => {
              const colW = 384 / 12;
              const barW = 18;
              const x = 28 + idx * colW + (colW - barW) / 2;
              const barH = (item.total / monthlyData.maxTotal) * 136;
              const y = 152 - barH;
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
                  {/* Invisible hover column */}
                  <rect
                    x={28 + idx * colW}
                    y="12"
                    width={colW}
                    height="156"
                    fill="transparent"
                  />
                  <rect
                    x={x}
                    y={barH > 0 ? y : 150}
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
                      y={Math.max(12, y - 4)}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill="var(--sm-foreground)"
                    >
                      {item.total}
                    </text>
                  )}
                  <text
                    x={x + barW / 2}
                    y="170"
                    textAnchor="middle"
                    fontSize="9.5"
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

      {/* Chart 2: Line Chart — Completadas y pendientes por semana */}
      <div className="sm-card flex flex-col justify-between p-4 sm:p-5">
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

        {/* Legend */}
        <div className="mb-1 flex items-center gap-4 text-[11px] font-medium">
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

        {/* SVG Dual Line Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineChartW} ${lineChartH}`}
            className="h-44 w-full min-w-[300px]"
            role="img"
            aria-label={`Gráfico de líneas de tareas completadas y pendientes para la semana ${weeklyData.rangeLabel}`}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + (1 - ratio) * plotH;
              const tickVal = Math.round(weeklyData.maxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    x2={lineChartW - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--sm-border)"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="var(--sm-muted-foreground)"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {/* Area fills */}
            <path d={toAreaPath(pendingCoords)} fill="#f59e0b" fillOpacity="0.1" />
            <path
              d={toAreaPath(completedCoords)}
              fill="#2ec290"
              fillOpacity="0.12"
            />

            {/* Pending Line */}
            <polyline
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={toPolyline(pendingCoords)}
            />

            {/* Completed Line */}
            <polyline
              fill="none"
              stroke="#2ec290"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={toPolyline(completedCoords)}
            />

            {/* Interactive Day Points & X Labels */}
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
                    <line
                      x1={compPt.x}
                      x2={compPt.x}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="var(--sm-ring)"
                      strokeDasharray="2 2"
                    />
                  )}
                  <rect
                    x={compPt.x - 24}
                    y={padT}
                    width="48"
                    height={plotH + 24}
                    fill="transparent"
                  />
                  <circle
                    cx={pendPt.x}
                    cy={pendPt.y}
                    r={isHovered ? 4.5 : 3.2}
                    fill="#f59e0b"
                    stroke="var(--sm-card)"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={compPt.x}
                    cy={compPt.y}
                    r={isHovered ? 4.5 : 3.2}
                    fill="#2ec290"
                    stroke="var(--sm-card)"
                    strokeWidth="1.5"
                  />
                  <text
                    x={compPt.x}
                    y={lineChartH - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={isHovered ? "700" : "500"}
                    fill={
                      isHovered
                        ? "var(--sm-foreground)"
                        : "var(--sm-muted-foreground)"
                    }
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
