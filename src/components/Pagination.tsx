import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const DEFAULT_PAGE_SIZE = 20;

/**
 * Splits `items` in pages. The page is kept in range when the list shrinks (a
 * delete, a narrower search); `setPage(Infinity)` goes to the last page, where
 * newly added items land.
 */
export function usePagination<T>(items: T[], pageSize = DEFAULT_PAGE_SIZE) {
  const [requested, setPage] = React.useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(Math.max(1, requested), totalPages);
  const start = (page - 1) * pageSize;

  return {
    page,
    setPage,
    totalPages,
    pageSize,
    total: items.length,
    pageItems: items.slice(start, start + pageSize),
  };
}

/** Page numbers to show: always the first, the last and the ones around the current page. */
export function pageNumbers(page: number, totalPages: number): (number | '…')[] {
  const shown = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);
  return shown.flatMap((p, i) => (i > 0 && p - shown[i - 1] > 1 ? ['…' as const, p] : [p]));
}

interface PaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Plural noun for the counter, e.g. "clientes". */
  itemLabel?: string;
}

export function Pagination({ page, totalPages, pageSize, total, onPageChange, itemLabel = 'itens' }: PaginationProps) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  const navButton =
    'p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer';

  return (
    <nav
      aria-label="Paginação"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-2 border-t border-slate-100 text-xs font-sans"
    >
      <span className="text-slate-500">
        Mostrando <strong className="text-slate-800">{first}–{last}</strong> de{' '}
        <strong className="text-slate-800">{total}</strong> {itemLabel}
      </span>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button className={navButton} onClick={() => onPageChange(page - 1)} disabled={page === 1} aria-label="Página anterior">
            <ChevronLeft size={14} />
          </button>
          {pageNumbers(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="px-1.5 text-slate-400">…</span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={`min-w-7 px-2 py-1 rounded-lg font-semibold transition cursor-pointer ${
                  p === page ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p}
              </button>
            ),
          )}
          <button
            className={navButton}
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages}
            aria-label="Próxima página"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </nav>
  );
}
