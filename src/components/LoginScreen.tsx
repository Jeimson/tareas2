"use client";

import { useState, type FormEvent } from "react";
import InterfaceSwitcher, { type UiStyle } from "@/components/InterfaceSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import type { AuthResponse, AuthUser } from "@/types/auth";

interface LoginScreenProps {
  onSuccess: (user: AuthUser) => void;
  uiStyle?: UiStyle;
  onToggleUiStyle?: () => void;
}

const QUICK_PROFILES = [
  { username: "Jeimson", initials: "JE" },
  { username: "Luz", initials: "LU" },
] as const;

export default function LoginScreen({
  onSuccess,
  uiStyle = "m3",
  onToggleUiStyle,
}: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError("Ingresa tu usuario y contraseña para continuar.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | AuthResponse
        | { error?: string }
        | null;

      if (!response.ok || !data || !("user" in data)) {
        const message =
          data && "error" in data && data.error
            ? data.error
            : "Usuario o contraseña incorrectos.";
        setError(message);
        return;
      }

      onSuccess(data.user);
    } catch {
      setError("No se pudo conectar con el servidor. Intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      {/* Minimal Top Bar with Theme Toggle */}
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M9 11l3 3L21 5" />
              <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
            </svg>
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-on-surface">
            Gestión de Tareas
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onToggleUiStyle && (
            <InterfaceSwitcher
              uiStyle={uiStyle}
              onToggleUiStyle={onToggleUiStyle}
              variant="m3"
            />
          )}
          <ThemeToggle />
        </div>
      </header>

      {/* Centered M3 Login Surface */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <section
          aria-labelledby="login-heading"
          className="animate-m3-reveal m3-elevation-2 w-full max-w-[420px] rounded-[28px] border border-outline-variant/50 bg-surface-container-low/95 p-6 backdrop-blur-md sm:p-8"
        >
          {/* Header */}
          <div className="space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <rect x="4" y="11" width="16" height="10" rx="3" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                <circle cx="12" cy="16" r="1.25" fill="currentColor" />
              </svg>
            </div>

            <h1
              id="login-heading"
              className="pt-1 font-display text-2xl font-semibold tracking-tight text-on-surface sm:text-[1.75rem]"
            >
              Inicia sesión
            </h1>
            <p className="text-sm text-on-surface-variant">
              Accede a tu jornada de tareas personales, del trabajo y de casa.
            </p>
          </div>

          {/* Quick Account Selector Chips */}
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-on-surface-variant">
              Seleccionar cuenta
            </p>
            <div
              className="grid grid-cols-2 gap-2.5"
              role="group"
              aria-label="Cuentas disponibles"
            >
              {QUICK_PROFILES.map((profile) => {
                const isSelected =
                  username.trim().toLowerCase() ===
                  profile.username.toLowerCase();
                return (
                  <button
                    key={profile.username}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setUsername(profile.username);
                      setError(null);
                    }}
                    className={`m3-state-layer flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium transition-colors duration-150 ${
                      isSelected
                        ? "border-primary/60 bg-primary-container/80 text-on-primary-container"
                        : "border-outline-variant/55 bg-surface-container text-on-surface hover:border-outline"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        isSelected
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-highest text-on-surface-variant"
                      }`}
                    >
                      {profile.initials}
                    </span>
                    <span className="truncate">{profile.username}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-medium text-on-surface-variant"
              >
                Usuario
              </label>
              <div className="relative">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Jeimson o Luz"
                  aria-invalid={Boolean(error)}
                  disabled={submitting}
                  className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container py-3 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/60 transition-colors focus:border-primary focus:bg-surface-container-lowest focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-on-surface-variant"
              >
                Contraseña
              </label>
              <div className="relative">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                >
                  <rect x="4" y="11" width="16" height="10" rx="2.5" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Ingresa tu contraseña"
                  aria-invalid={Boolean(error)}
                  disabled={submitting}
                  className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container py-3 pl-10 pr-11 text-sm text-on-surface placeholder:text-on-surface-variant/60 transition-colors focus:border-primary focus:bg-surface-container-lowest focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-highest hover:text-on-surface"
                >
                  {showPassword ? (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8 1.02-2.89 2.99-5.26 5.56-6.64" />
                      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.05 11.05 0 0 1-2.16 3.19" />
                      <path d="m1 1 22 22" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="mt-0.5 h-4 w-4 shrink-0 text-error"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v5M12 16h.01" strokeLinecap="round" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="m3-state-layer m3-elevation-1 mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-opacity disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-on-primary/30 border-t-on-primary"
                  />
                  <span>Verificando...</span>
                </>
              ) : (
                <span>Iniciar sesión</span>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
