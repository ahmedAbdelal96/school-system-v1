'use client';

import React from 'react';
import { Link } from '@/i18n/navigation';
import { Search, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ColumnDef<T = any> {
  id: string;
  header: string | React.ReactNode;
  accessor?: (row: T) => any;
  cell?: (row: T) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
  width?: string;
}

export interface DataTablePaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export interface DataTableWidgetProps<T = any> {
  title?: string;
  subtitle?: string;
  data: T[];
  columns: ColumnDef<T>[];
  getRowId?: (row: T, index: number) => string;
  isLoading?: boolean;
  pagination?: DataTablePaginationProps;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  searchPlaceholder?: string;
  headerActions?: React.ReactNode;
  emptyMessage?: string;
  emptyCta?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function DataTableWidget<T = any>({
  title,
  subtitle,
  data = [],
  columns = [],
  getRowId,
  isLoading,
  pagination,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  headerActions,
  emptyMessage = 'No records found',
  emptyCta,
  className = '',
}: DataTableWidgetProps<T>) {
  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs flex flex-col justify-between overflow-hidden ${className}`}
    >
      {/* Header Bar */}
      {(title || subtitle || onSearchChange || headerActions) && (
        <div className="p-5 sm:p-6 border-b border-border-light flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            {title && (
              <h3 className="text-sm sm:text-base font-bold text-text-primary">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-theme-xs text-text-muted mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onSearchChange && (
              <div className="relative min-w-[200px] sm:min-w-[240px]">
                <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
                <input
                  type="text"
                  value={searchQuery || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-9 rtl:pl-3 rtl:pr-9 pr-3 py-1.5 rounded-xl border border-border-light bg-surface-secondary text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand-500 transition-colors"
                />
              </div>
            )}
            {headerActions}
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left rtl:text-right border-collapse">
          <thead>
            <tr className="border-b border-border-light bg-surface-secondary/60">
              {columns.map((col) => (
                <th
                  key={col.id}
                  className={`px-4 sm:px-6 py-3 text-xs font-bold text-text-secondary uppercase tracking-wider ${
                    col.align === 'center'
                      ? 'text-center'
                      : col.align === 'right'
                      ? 'text-right rtl:text-left'
                      : 'text-left rtl:text-right'
                  } ${col.className || ''}`}
                  style={{ width: col.width }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-border-light text-xs text-text-primary">
            {isLoading ? (
              [1, 2, 3, 4, 5].map((i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((col) => (
                    <td key={col.id} className="px-4 sm:px-6 py-4">
                      <div className="h-4 w-24 bg-surface-tertiary rounded" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <AlertCircle className="h-6 w-6 text-text-muted/60" />
                    <p className="text-xs text-text-muted">{emptyMessage}</p>
                    {emptyCta && (
                      emptyCta.href ? (
                        <Link href={emptyCta.href}>
                          <Button size="sm" variant="outline">
                            {emptyCta.label}
                          </Button>
                        </Link>
                      ) : (
                        <Button size="sm" variant="outline" onClick={emptyCta.onClick}>
                          {emptyCta.label}
                        </Button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, index) => {
                const key = getRowId ? getRowId(row, index) : (row as any)?.id || index;
                return (
                  <tr
                    key={key}
                    className="hover:bg-surface-secondary/40 transition-colors"
                  >
                    {columns.map((col) => {
                      const content = col.cell
                        ? col.cell(row)
                        : col.accessor
                        ? col.accessor(row)
                        : (row as any)[col.id];

                      return (
                        <td
                          key={col.id}
                          className={`px-4 sm:px-6 py-3.5 ${
                            col.align === 'center'
                              ? 'text-center'
                              : col.align === 'right'
                              ? 'text-right rtl:text-left'
                              : 'text-left rtl:text-right'
                          } ${col.className || ''}`}
                        >
                          {content}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {pagination && pagination.totalPages > 1 && (
        <div className="p-4 sm:px-6 border-t border-border-light flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-text-muted">
          <div>
            Showing{' '}
            <span className="font-semibold text-text-primary">
              {(pagination.page - 1) * pagination.pageSize + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-text-primary">
              {Math.min(pagination.page * pagination.pageSize, pagination.totalItems)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-text-primary">
              {pagination.totalItems}
            </span>{' '}
            records
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              className="h-8 px-2.5"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </Button>
            <span className="font-semibold text-text-primary px-2">
              {pagination.page} / {pagination.totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              className="h-8 px-2.5"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTableWidget;
