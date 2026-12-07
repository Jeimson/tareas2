"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAnimatedOpen } from "@/lib/use-animated-modal";

export interface FacetedFilterOption {
  value: string;
  label: string;
  count?: number;
  icon?: ReactNode;
}

interface ShadcnFacetedFilterProps {
  title: string;
  options: FacetedFilterOption[];
  selectedValues: string[];
  onChange: (nextValues: string[]) => void;
  selectionMode?: "multiple" | "single";
  mobileAlign?: "left" | "right";
}

export default function ShadcnFacetedFilter({
  title,
  options,
  selectedValues,
  onChange,
  selectionMode = "multiple",
  mobileAlign = "left",
}: ShadcnFacetedFilterProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popover = useAnimatedOpen(open, 150);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const handleToggleOption = (value: string) => {
    if (selectionMode === "single") {
      if (selectedSet.has(value)) {
        onChange([]);
      } else {
        onChange([value]);
      }
      setOpen(false);
      return;
    }

    const next = new Set(selectedSet);
    if (next.has(value)) {
      next.delete(value);
    } else {
      next.add(value);
    }
    onChange(Array.from(next));
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Button (Shadcn dashed outline style, compact on mobile) */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="sm-btn-outline sm-focus-ring inline-flex h-8 w-full items-center justify-center gap-1 px-1.5 text-[11px] font-medium sm:w-auto sm:justify-start sm:gap-1.5 sm:px-2.5 sm:text-xs"
        style={{
          borderStyle: "dashed",
          borderColor:
            selectedValues.length > 0 ? "var(--sm-ring)" : "var(--sm-border)",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
        <span className="truncate">{title}</span>

        {selectedValues.length > 0 && (
          <>
            <span
              aria-hidden="true"
              className="mx-0.5 hidden h-4 w-px sm:mx-1 sm:inline-block"
              style={{ backgroundColor: "var(--sm-border)" }}
            />
            <span
              className="rounded-sm px-1 py-0.5 text-[10px] font-normal sm:px-1.5 sm:text-[11px] lg:hidden"
              style={{
                backgroundColor: "var(--sm-secondary)",
                color: "var(--sm-secondary-foreground)",
              }}
            >
              {selectedValues.length}
            </span>
            <div className="hidden items-center gap-1 lg:flex">
              {selectedValues.length > 2 ? (
                <span
                  className="rounded-sm px-1.5 py-0.5 text-[11px] font-normal"
                  style={{
                    backgroundColor: "var(--sm-secondary)",
                    color: "var(--sm-secondary-foreground)",
                  }}
                >
                  {selectedValues.length} sel.
                </span>
              ) : (
                options
                  .filter((opt) => selectedSet.has(opt.value))
                  .map((opt) => (
                    <span
                      key={opt.value}
                      className="rounded-sm px-1.5 py-0.5 text-[11px] font-normal"
                      style={{
                        backgroundColor: "var(--sm-secondary)",
                        color: "var(--sm-secondary-foreground)",
                      }}
                    >
                      {opt.label}
                    </span>
                  ))
              )}
            </div>
          </>
        )}
      </button>

      {/* Popover Command List */}
      {popover.mounted && (
        <div
          role="listbox"
          aria-label={`Filtrar por ${title}`}
          className={`absolute top-full z-40 mt-1.5 w-52 overflow-hidden rounded-lg border shadow-lg transition-all duration-150 ease-out motion-reduce:transition-none ${
            mobileAlign === "right" ? "right-0 sm:left-0 sm:right-auto" : "left-0"
          } ${
            popover.visible
              ? "translate-y-0 scale-100 opacity-100"
              : "pointer-events-none -translate-y-1 scale-95 opacity-0"
          }`}
          style={{
            backgroundColor: "var(--sm-popover)",
            color: "var(--sm-popover-foreground)",
            borderColor: "var(--sm-border)",
          }}
        >
          {/* Search inside popover */}
          <div className="flex items-center border-b px-2.5 py-1.5">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mr-2 h-3.5 w-3.5 shrink-0 opacity-60"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={title}
              aria-label={`Buscar en ${title}`}
              className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
            />
          </div>

          {/* Options */}
          <div className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <p
                className="py-4 text-center text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                Sin resultados.
              </p>
            ) : (
              filteredOptions.map((option) => {
                const isSelected = selectedSet.has(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleToggleOption(option.value)}
                    className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors hover:bg-[var(--sm-accent)] hover:text-[var(--sm-accent-foreground)]"
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--sm-primary)"
                          : "transparent",
                        borderColor: isSelected
                          ? "var(--sm-primary)"
                          : "var(--sm-ring)",
                        color: "var(--sm-primary-foreground)",
                      }}
                    >
                      {isSelected && (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3 w-3"
                          aria-hidden="true"
                        >
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>

                    {option.icon && (
                      <span className="flex shrink-0 items-center">
                        {option.icon}
                      </span>
                    )}

                    <span className="truncate">{option.label}</span>

                    {typeof option.count === "number" && (
                      <span
                        className="ms-auto font-mono text-[11px] tabular-nums"
                        style={{ color: "var(--sm-muted-foreground)" }}
                      >
                        {option.count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Clear Filter Footer */}
          {selectedValues.length > 0 && (
            <div className="border-t p-1">
              <button
                type="button"
                onClick={() => {
                  onChange([]);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-center rounded-sm py-1.5 text-xs font-medium transition-colors hover:bg-[var(--sm-accent)] hover:text-[var(--sm-accent-foreground)]"
              >
                Limpiar filtro
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
