"use client";

import { useState, type FormEvent } from "react";
import InterfaceSwitcher, { type UiStyle } from "@/components/InterfaceSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import type { AuthResponse, AuthUser } from "@/types/auth";

interface ShadcnLoginScreenProps {
  onSuccess: (user: AuthUser) => void;
  uiStyle: UiStyle;
  onToggleUiStyle: () => void;
}

const QUICK_PROFILES = [
  { username: "Jeimson", initials: "JE" },
  { username: "Luz", initials: "LU" },
] as const;

export default function ShadcnLoginScreen({
  onSuccess,
  uiStyle,
  onToggleUiStyle,
}: ShadcnLoginScreenProps) {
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
    <div className="sm-shell relative z-10 flex min-h-svh flex-col">
      {/* Crisp Shadcn Top Header (h-16) */}
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b px-4 sm:px-6" style={{ backgroundColor: "color-mix(in oklab, var(--sm-background) 85%, transparent)", backdropFilter: "blur(8px)" }}>
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-md"
            style={{
              backgroundColor: "var(--sm-primary)",
              color: "var(--sm-primary-foreground)",
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M9 11l3 3L21 5" />
              <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
            </svg>
          </div>
          <span className="sm-font-heading text-sm font-semibold tracking-tight">
            Gestión de Tareas
          </span>
        </div>

        <div className="flex items-center gap-2">
          <InterfaceSwitcher
            uiStyle={uiStyle}
            onToggleUiStyle={onToggleUiStyle}
            variant="shadcn"
          />
          <ThemeToggle variant="shadcn" />
        </div>
      </header>

      {/* Shadcn AuthLayout */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm space-y-5">
          {/* Brand Heading */}
          <div className="flex items-center justify-center gap-2">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
            </svg>
            <span className="sm-font-heading text-lg font-semibold tracking-tight">
              Más Productivo y Proactivo
            </span>
          </div>

          {/* Shadcn Card */}
          <section
            aria-labelledby="sm-login-title"
            className="sm-card p-6"
          >
            <div className="space-y-1.5">
              <h1
                id="sm-login-title"
                className="sm-font-heading text-lg font-semibold tracking-tight"
              >
                Iniciar sesión
              </h1>
              <p
                className="text-sm"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Ingresa tu usuario y contraseña para acceder a tu panel de tareas.
              </p>
            </div>

            {/* Quick Account Buttons */}
            <div className="mt-5 grid grid-cols-2 gap-2">
              {QUICK_PROFILES.map((profile) => {
                const selected =
                  username.trim().toLowerCase() ===
                  profile.username.toLowerCase();
                return (
                  <button
                    key={profile.username}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setUsername(profile.username);
                      setError(null);
                    }}
                    className="sm-focus-ring flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: selected
                        ? "var(--sm-accent)"
                        : "transparent",
                      borderColor: selected
                        ? "var(--sm-ring)"
                        : "var(--sm-border)",
                      color: "var(--sm-foreground)",
                    }}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold"
                      style={{
                        backgroundColor: selected
                          ? "var(--sm-primary)"
                          : "var(--sm-muted)",
                        color: selected
                          ? "var(--sm-primary-foreground)"
                          : "var(--sm-muted-foreground)",
                      }}
                    >
                      {profile.initials}
                    </span>
                    <span>{profile.username}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="sm-username"
                  className="block text-xs font-medium"
                >
                  Usuario
                </label>
                <input
                  id="sm-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Jeimson o Luz"
                  disabled={submitting}
                  className="sm-input h-9 w-full px-3 text-sm disabled:opacity-50"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sm-password"
                  className="block text-xs font-medium"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="sm-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="********"
                    disabled={submitting}
                    className="sm-input h-9 w-full pl-3 pr-9 text-sm disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    className="sm-btn-ghost absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center"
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
                  className="rounded-md border px-3 py-2 text-xs font-medium"
                  style={{
                    borderColor: "var(--sm-destructive)",
                    color: "var(--sm-destructive)",
                    backgroundColor:
                      "color-mix(in oklab, var(--sm-destructive) 10%, transparent)",
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="sm-btn-primary sm-focus-ring flex h-9 w-full items-center justify-center gap-2 text-sm font-medium disabled:opacity-50"
              >
                {submitting ? "Verificando..." : "Iniciar sesión"}
              </button>
            </form>
          </section>

          <p
            className="text-center text-xs"
            style={{ color: "var(--sm-muted-foreground)" }}
          >
            Estilo replicado de Shadcn Admin · Usa el botón del header para volver a Material 3.
          </p>
        </div>
      </main>
    </div>
  );
}
