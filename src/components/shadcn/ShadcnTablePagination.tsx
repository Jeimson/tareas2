"use client";

interface ShadcnTablePaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

function getPageNumbers(
  currentPage: number,
  totalPages: number
): (number | "...")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 4, "...", totalPages];
  }
  if (currentPage >= totalPages - 2) {
    return [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

export default function ShadcnTablePagination({
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: ShadcnTablePaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const pageNumbers = getPageNumbers(currentPage, safeTotalPages);
  const canPrevious = currentPage > 1;
  const canNext = currentPage < safeTotalPages;

  return (
    <div className="flex flex-col-reverse items-center justify-between gap-4 px-1 pt-2 sm:flex-row">
      {/* Left: Page size selector */}
      <div className="flex w-full items-center justify-between sm:w-auto sm:justify-start sm:gap-2">
        <div className="text-xs font-medium sm:hidden">
          Página {currentPage} de {safeTotalPages}
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filas por página"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="sm-input h-8 w-[70px] px-2 text-xs font-medium tabular-nums"
            style={{ backgroundColor: "var(--sm-background)" }}
          >
            {[5, 10, 20, 30, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <p className="hidden text-xs font-medium sm:block">
            Filas por página
          </p>
        </div>
      </div>

      {/* Right: Page info + Navigation buttons (Shadcn DataTablePagination style) */}
      <div className="flex items-center sm:space-x-6 lg:space-x-8">
        <div className="hidden text-xs font-medium sm:block">
          Página {currentPage} de {safeTotalPages}
        </div>
        <div className="flex items-center space-x-1.5">
          {/* First page */}
          <button
            type="button"
            disabled={!canPrevious}
            onClick={() => onPageChange(1)}
            aria-label="Ir a la primera página"
            className="sm-btn-outline sm-focus-ring hidden h-8 w-8 items-center justify-center text-xs disabled:opacity-40 sm:inline-flex"
          >
            «
          </button>
          {/* Previous page */}
          <button
            type="button"
            disabled={!canPrevious}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Página anterior"
            className="sm-btn-outline sm-focus-ring inline-flex h-8 w-8 items-center justify-center text-xs disabled:opacity-40"
          >
            ‹
          </button>

          {/* Numbered Page Buttons */}
          {pageNumbers.map((num, idx) =>
            num === "..." ? (
              <span
                key={`dots-${idx}`}
                className="px-1 text-xs"
                style={{ color: "var(--sm-muted-foreground)" }}
              >
                ...
              </span>
            ) : (
              <button
                key={num}
                type="button"
                aria-current={currentPage === num ? "page" : undefined}
                onClick={() => onPageChange(num)}
                className={`sm-focus-ring inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-medium tabular-nums ${
                  currentPage === num ? "sm-btn-primary" : "sm-btn-outline"
                }`}
              >
                {num}
              </button>
            )
          )}

          {/* Next page */}
          <button
            type="button"
            disabled={!canNext}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Página siguiente"
            className="sm-btn-outline sm-focus-ring inline-flex h-8 w-8 items-center justify-center text-xs disabled:opacity-40"
          >
            ›
          </button>
          {/* Last page */}
          <button
            type="button"
            disabled={!canNext}
            onClick={() => onPageChange(safeTotalPages)}
            aria-label="Ir a la última página"
            className="sm-btn-outline sm-focus-ring hidden h-8 w-8 items-center justify-center text-xs disabled:opacity-40 sm:inline-flex"
          >
            »
          </button>
        </div>
      </div>
    </div>
  );
}
