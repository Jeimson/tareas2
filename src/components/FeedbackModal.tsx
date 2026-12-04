"use client";

import { useEffect } from "react";
import { useAnimatedValue } from "@/lib/use-animated-modal";

export interface FeedbackModalState {
  message: string;
  tone: "success" | "danger";
}

interface FeedbackModalProps {
  state: FeedbackModalState | null;
  onClose: () => void;
  variant?: "m3" | "shadcn";
}

export default function FeedbackModal({
  state,
  onClose,
  variant = "m3",
}: FeedbackModalProps) {
  const { mounted, visible, value: displayState } = useAnimatedValue(state, 200);

  useEffect(() => {
    if (!state) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state, onClose]);

  if (!mounted || !displayState) return null;

  const isSuccess = displayState.tone === "success";
  const isShadcn = variant === "shadcn";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-message"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:transition-none ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div
        className={`transition-all duration-200 ease-out motion-reduce:transition-none ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-2 scale-95 opacity-0"
        } ${
          isShadcn
            ? "sm-card w-full max-w-sm p-6 text-center shadow-2xl"
            : "m3-elevation-2 w-full max-w-sm rounded-[28px] border border-outline-variant/55 bg-surface-container p-6 text-center"
        }`}
      >
        {/* Centered Green or Red Icon */}
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
          style={{
            backgroundColor: isSuccess
              ? "rgba(22, 163, 74, 0.16)"
              : "rgba(220, 38, 38, 0.16)",
            color: isSuccess ? "#16a34a" : "#dc2626",
          }}
        >
          {isSuccess ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-9 w-9"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.5" />
              <path d="m8.5 12.5 2.5 2.5 4.8-5.5" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-9 w-9"
              aria-hidden="true"
            >
              <path d="M3 6h18" />
              <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
            </svg>
          )}
        </div>

        <p
          id="feedback-modal-message"
          className={
            isShadcn
              ? "sm-font-heading text-base font-semibold"
              : "font-display text-base font-semibold text-on-surface"
          }
        >
          {displayState.message}
        </p>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className={
              isShadcn
                ? "sm-btn-primary sm-focus-ring h-9 min-w-[120px] px-6 text-sm font-medium"
                : "m3-state-layer min-w-[120px] rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-bright"
            }
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
