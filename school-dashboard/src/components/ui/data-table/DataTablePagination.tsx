/**
 * DataTable Pagination Component
 *
 * Reusable pagination controls for the DataTable.
 * Supports RTL/LTR, page info, and navigation.
 *
 * @author Senior Development Team
 */

'use client';

import { useLocale } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationConfig } from './types';
import { getPaginationPages } from './utils';

interface DataTablePaginationProps {
  /** Pagination configuration */
  pagination: PaginationConfig;

  /** Page change handler */
  onPageChange: (page: number) => void;

  /** Optional page-size change handler */
  onPageSizeChange?: (limit: number) => void;

  /** Page-size options */
  pageSizeOptions?: number[];

  /** Loading state */
  loading?: boolean;
}

export function DataTablePagination({
  pagination,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  loading = false,
}: DataTablePaginationProps) {
  const locale = useLocale();
  const rtl = locale.startsWith('ar');

  const {
    page,
    totalPages,
    total,
    hasNextPage,
    hasPrevPage,
  } = pagination;

  const canGoPrev = hasPrevPage ?? page > 1;
  const canGoNext = hasNextPage ?? page < totalPages;

  // Don't show pagination if no results
  if (total === 0) return null;

  // Get page numbers to display
  const pages = totalPages > 1 ? getPaginationPages(page, totalPages) : [];

  // Calculate range info
  const start = (page - 1) * pagination.limit + 1;
  const end = Math.min(page * pagination.limit, total);
  const canChangePageSize = typeof onPageSizeChange === 'function';

  return (
    <div className="px-6 py-4 border-t border-border-light bg-surface-secondary/70 flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Page Info + Page size */}
      <div className="flex items-center gap-3 text-sm text-text-secondary">
        <div>
          {rtl ? (
            <>عرض {start} إلى {end} من إجمالي {total}</>
          ) : (
            <>Showing {start} to {end} of {total} results</>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <span>{rtl ? 'عدد الصفوف' : 'Rows'}</span>
          <select
            value={pagination.limit}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            disabled={loading || !canChangePageSize}
            className="h-8 rounded-lg border border-border-light bg-surface-elevated px-2 text-text-primary outline-none ring-0 focus:border-primary disabled:opacity-60"
            aria-label={rtl ? 'عدد الصفوف لكل صفحة' : 'Rows per page'}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Navigation - only show if more than one page */}
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          {/* Mobile page-size */}
          <select
            value={pagination.limit}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            disabled={loading || !canChangePageSize}
            className="sm:hidden h-8 rounded-lg border border-border-light bg-surface-elevated px-2 text-text-primary outline-none ring-0 focus:border-primary disabled:opacity-60"
            aria-label={rtl ? 'عدد الصفوف لكل صفحة' : 'Rows per page'}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>

          {/* Previous Button */}
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={!canGoPrev || loading}
            className="px-3 py-1.5 text-sm border border-border-light rounded-lg text-text-primary hover:bg-surface-tertiary hover:border-border-strong disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            aria-label={rtl ? 'الصفحة السابقة' : 'Previous page'}
          >
            {rtl ? (
              <>
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </>
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </>
            )}
          </button>

          {/* Page Numbers */}
          <div className="hidden sm:flex items-center gap-1">
            {pages.map((pageNum, index) => {
              if (pageNum === '...') {
                return (
                  <span
                    key={`ellipsis-${index}`}
                    className="px-3 py-1 text-sm text-text-muted"
                  >
                    ...
                  </span>
                );
              }

              const isActive = pageNum === page;

              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  disabled={loading}
                  className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                    isActive
                      ? 'bg-primary text-white shadow-theme-xs'
                      : 'text-text-primary hover:bg-surface-tertiary'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  aria-label={`${rtl ? 'صفحة' : 'Page'} ${pageNum}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          {/* Current page indicator (mobile only) */}
          <div className="sm:hidden px-3 py-1 text-sm text-text-secondary">
            {page} / {totalPages}
          </div>

          {/* Next Button */}
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={!canGoNext || loading}
            className="px-3 py-1.5 text-sm border border-border-light rounded-lg text-text-primary hover:bg-surface-tertiary hover:border-border-strong disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            aria-label={rtl ? 'الصفحة التالية' : 'Next page'}
          >
            {rtl ? (
              <>
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
