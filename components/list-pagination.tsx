"use client";

export const DEFAULT_ROWS_PER_PAGE = 10;
export const ROWS_PER_PAGE_OPTIONS = [10, 12] as const;

export function getListPage<T>(items: readonly T[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / DEFAULT_ROWS_PER_PAGE));
  const page = Math.max(1, Math.min(requestedPage, pageCount));
  const start = (page - 1) * DEFAULT_ROWS_PER_PAGE;
  return { page, pageCount, start, rows: items.slice(start, start + DEFAULT_ROWS_PER_PAGE) };
}

export function ListPagination({ page, pageCount, total, label, onPageChange }: {
  page: number;
  pageCount: number;
  total: number;
  label: string;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  const buttonClass = "rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-semibold disabled:opacity-50";
  return (
    <nav aria-label={label} className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p role="status">
        Showing {(page - 1) * DEFAULT_ROWS_PER_PAGE + 1}–{Math.min(page * DEFAULT_ROWS_PER_PAGE, total)} of {total}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        <span>Page {page} of {pageCount}</span>
        <button type="button" className={buttonClass} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </nav>
  );
}
