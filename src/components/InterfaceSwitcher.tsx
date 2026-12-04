"use client";

export type UiStyle = "m3" | "shadcn";

interface InterfaceSwitcherProps {
  uiStyle: UiStyle;
  onToggleUiStyle: () => void;
  variant?: "m3" | "shadcn";
}

export default function InterfaceSwitcher({
  uiStyle,
  onToggleUiStyle,
  variant = "m3",
}: InterfaceSwitcherProps) {
  const isShadcn = uiStyle === "shadcn";
  const nextLabel = isShadcn ? "Material 3" : "Shadcn Admin";

  if (variant === "shadcn") {
    return (
      <button
        type="button"
        onClick={onToggleUiStyle}
        title={`Cambiar a interfaz ${nextLabel}`}
        aria-label={`Cambiar a interfaz ${nextLabel}`}
        className="sm-btn-outline sm-focus-ring inline-flex h-9 w-9 items-center justify-center p-0"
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
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggleUiStyle}
      title={`Cambiar a interfaz ${nextLabel}`}
      aria-label={`Cambiar a interfaz ${nextLabel}`}
      className="m3-state-layer inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant/60 bg-surface-container-low text-primary transition-colors hover:border-outline hover:bg-surface-container"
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
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    </button>
  );
}
