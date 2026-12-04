"use client";

import { useEffect, useState } from "react";
import type { Task, TaskCategory } from "@/types/task";

interface StatsHeaderProps {
  tasks: Task[];
  loading: boolean;
  activeCategory: TaskCategory | "all";
  onSelectCategory: (category: TaskCategory | "all") => void;
  userName?: string;
}

interface GreetingInfo {
  greeting: string;
  dateLabel: string;
}

function getGreetingInfo(now: Date): GreetingInfo {
  const hour = now.getHours();
  let greeting = "Buenas noches";
  if (hour >= 5 && hour < 12) {
    greeting = "Buenos días";
  } else if (hour >= 12 && hour < 20) {
    greeting = "Buenas tardes";
  }

  const formatted = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  const dateLabel = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  return { greeting, dateLabel };
}

const CATEGORY_META: Record<
  TaskCategory,
  {
    label: string;
    containerClass: string;
    activeRingClass: string;
    textClass: string;
    badgeBgClass: string;
  }
> = {
  personal: {
    label: "Personal",
    containerClass:
      "bg-surface-container border-outline-variant/45 hover:border-cat-personal/50",
    activeRingClass:
      "bg-cat-personal-container/75 border-cat-personal/70 ring-1 ring-cat-personal/35",
    textClass: "text-cat-personal",
    badgeBgClass: "bg-cat-personal-container text-cat-personal-on-container",
  },
  trabajo: {
    label: "Trabajo",
    containerClass:
      "bg-surface-container border-outline-variant/45 hover:border-cat-trabajo/50",
    activeRingClass:
      "bg-cat-trabajo-container/75 border-cat-trabajo/70 ring-1 ring-cat-trabajo/35",
    textClass: "text-cat-trabajo",
    badgeBgClass: "bg-cat-trabajo-container text-cat-trabajo-on-container",
  },
  casa: {
    label: "Casa",
    containerClass:
      "bg-surface-container border-outline-variant/45 hover:border-cat-casa/50",
    activeRingClass:
      "bg-cat-casa-container/75 border-cat-casa/70 ring-1 ring-cat-casa/35",
    textClass: "text-cat-casa",
    badgeBgClass: "bg-cat-casa-container text-cat-casa-on-container",
  },
};

function CategoryIcon({
  category,
  className = "h-4 w-4",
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
        strokeWidth="1.9"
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
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <rect x="3" y="7" width="18" height="13" rx="2.5" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <path d="M3 12h18" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

export default function StatsHeader({
  tasks,
  loading,
  activeCategory,
  onSelectCategory,
  userName,
}: StatsHeaderProps) {
  const [info, setInfo] = useState<GreetingInfo>({
    greeting: "Tu día",
    dateLabel: "Organización diaria",
  });

  useEffect(() => {
    setInfo(getGreetingInfo(new Date()));
  }, []);

  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const statsByCategory: Record<
    TaskCategory,
    { pending: number; total: number }
  > = {
    personal: {
      pending: tasks.filter((t) => t.category === "personal" && !t.completed)
        .length,
      total: tasks.filter((t) => t.category === "personal").length,
    },
    trabajo: {
      pending: tasks.filter((t) => t.category === "trabajo" && !t.completed)
        .length,
      total: tasks.filter((t) => t.category === "trabajo").length,
    },
    casa: {
      pending: tasks.filter((t) => t.category === "casa" && !t.completed)
        .length,
      total: tasks.filter((t) => t.category === "casa").length,
    },
  };

  // Progress ring geometry
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  let progressMessage = "Agrega tu primera tarea para comenzar la jornada";
  if (total > 0 && pending === 0) {
    progressMessage = "Todas las tareas de hoy están completadas";
  } else if (total > 0 && percentage >= 60) {
    progressMessage = `Buen ritmo: solo ${pending === 1 ? "queda" : "quedan"} ${pending} ${
      pending === 1 ? "pendiente" : "pendientes"
    }`;
  } else if (total > 0) {
    progressMessage = `Tienes ${pending} ${
      pending === 1 ? "tarea pendiente" : "tareas pendientes"
    } por completar`;
  }

  return (
    <header className="space-y-5">
      {/* Greeting & Date */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-on-surface sm:text-[2.15rem]">
            {userName ? `${info.greeting}, ${userName}` : info.greeting}
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            {info.dateLabel}
          </p>
        </div>
      </div>

      {/* M3 Tonal Hero Progress Surface */}
      <section
        aria-label="Resumen de progreso diario"
        className="m3-elevation-2 rounded-[28px] border border-outline-variant/45 bg-surface-container-low p-5 sm:p-6"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Fluid SVG Radial Progress Ring + Daily Summary */}
          <div className="flex items-center gap-5">
            <div className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
              <svg
                className="h-[88px] w-[88px] -rotate-90"
                viewBox="0 0 88 88"
                role="img"
                aria-label={`Progreso diario: ${percentage} por ciento completado`}
              >
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7.5"
                  className="text-surface-container-highest"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="url(#m3-progress-gradient)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={loading ? circumference : strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
                />
                <defs>
                  <linearGradient
                    id="m3-progress-gradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="var(--md-ring-start)" />
                    <stop offset="100%" stopColor="var(--md-ring-end)" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute font-display text-lg font-semibold tabular-nums text-on-surface">
                {loading ? "--" : `${percentage}%`}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-medium text-primary">
                Progreso del día
              </p>
              <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-on-surface sm:text-2xl">
                {loading
                  ? "Cargando tareas..."
                  : `${completed} de ${total} ${
                      total === 1 ? "tarea" : "tareas"
                    }`}
              </p>
              <p className="mt-1 max-w-md text-sm text-on-surface-variant">
                {loading ? "Sincronizando estado actual" : progressMessage}
              </p>
            </div>
          </div>

          {/* Interactive Category Breakdown Cards */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:min-w-[310px]">
            {(["personal", "trabajo", "casa"] as const).map((cat) => {
              const meta = CATEGORY_META[cat];
              const isSelected = activeCategory === cat;
              const { pending: catPending, total: catTotal } =
                statsByCategory[cat];

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? "all" : cat)}
                  aria-pressed={isSelected}
                  className={`m3-state-layer flex flex-col items-start justify-between rounded-[20px] border p-3.5 text-left transition-colors duration-200 ${
                    isSelected ? meta.activeRingClass : meta.containerClass
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className={meta.textClass}>
                      <CategoryIcon category={cat} className="h-[18px] w-[18px]" />
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${meta.badgeBgClass}`}
                    >
                      {loading ? "–" : catPending}
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-semibold text-on-surface">
                      {meta.label}
                    </p>
                    <p className="text-xs tabular-nums text-on-surface-variant">
                      {loading
                        ? "..."
                        : `${catPending} pend. / ${catTotal}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </header>
  );
}
