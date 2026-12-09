"use client";

import { useEffect, useState } from "react";

type Theme = "dark" | "light";

interface ThemeToggleProps {
  variant?: "m3" | "shadcn";
}

export default function ThemeToggle({ variant = "m3" }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current =
      document.documentElement.getAttribute("data-theme") === "light"
        ? "light"
        : "dark";
    setTheme(current);
    setMounted(true);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
    const handleSystemChange = (event: MediaQueryListEvent) => {
      try {
        const stored = window.localStorage.getItem("theme");
        if (stored === "light" || stored === "dark") return;
      } catch {
        // Ignore storage errors
      }
      const next: Theme = event.matches ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.style.colorScheme = next;
      setTheme(next);
    };

    mediaQuery.addEventListener("change", handleSystemChange);
    return () => mediaQuery.removeEventListener("change", handleSystemChange);
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
    try {
      window.localStorage.setItem("theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  const isLight = mounted && theme === "light";

  if (variant === "shadcn") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
        aria-pressed={isLight}
        title={isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
        className="sm-btn-outline sm-focus-ring inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
      >
        <span className="relative flex h-4 w-4 items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`absolute h-4 w-4 transition-all duration-300 motion-reduce:transition-none ${
              isLight
                ? "rotate-0 scale-100 opacity-100"
                : "-rotate-90 scale-50 opacity-0"
            }`}
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
          </svg>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`absolute h-4 w-4 transition-all duration-300 motion-reduce:transition-none ${
              isLight
                ? "rotate-90 scale-50 opacity-0"
                : "rotate-0 scale-100 opacity-100"
            }`}
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
          </svg>
        </span>
        <span className="hidden sm:inline">
          {mounted ? (isLight ? "Claro" : "Oscuro") : "Tema"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
      aria-pressed={isLight}
      title={isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
      className="m3-state-layer inline-flex h-10 items-center gap-2 rounded-full border border-outline-variant/60 bg-surface-container px-3.5 text-xs font-medium text-on-surface transition-colors duration-200 hover:border-outline"
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        {/* Sun icon (visible in light mode) */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`absolute h-4 w-4 text-primary transition-all duration-300 motion-reduce:transition-none ${
            isLight
              ? "rotate-0 scale-100 opacity-100"
              : "-rotate-90 scale-50 opacity-0"
          }`}
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
        </svg>

        {/* Moon icon (visible in dark mode) */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`absolute h-4 w-4 text-primary transition-all duration-300 motion-reduce:transition-none ${
            isLight
              ? "rotate-90 scale-50 opacity-0"
              : "rotate-0 scale-100 opacity-100"
          }`}
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
        </svg>
      </span>
      <span className="hidden sm:inline">
        {mounted ? (isLight ? "Modo claro" : "Modo oscuro") : "Tema"}
      </span>
    </button>
  );
}
