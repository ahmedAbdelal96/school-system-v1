/**
 * DataTable Component
 * 
 * Reusable, feature-rich data table component.
 * 
 * Features:
 * - Generic type support
 * - Customizable columns
 * - Loading, empty, and error states
 * - Pagination
 * - Sorting & filtering
 * - Export to Excel
 * - RTL/LTR support
 * - Dark mode support
 * - Responsive design
 * - Accessibility compliant
 * 
 * @author Senior Development Team
 * @version 1.0.0
 */

'use client';

import { useState, useMemo, useEffect } from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { DataTableProps } from './types';
import { DataTableLoading } from './DataTableLoading';
import { DataTableEmpty } from './DataTableEmpty';
import { DataTablePagination } from './DataTablePagination';
import { DataTableExport } from './DataTableExport';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import {
  getColumnAlignment,
  sortData,
  filterData,
  getSizeClasses,
} from './utils';

/**
 * Main DataTable Component
 * 
 * @example
 * ```tsx
 * <DataTable
 *   data={users}
 *   columns={[
 *     { id: 'name', header: 'Name', accessor: (row) => row.name },
 *     { id: 'email', header: 'Email', accessor: (row) => row.email },
 *   ]}
 *   getRowId={(row) => row.id}
 *   pagination={paginationConfig}
 *   onPageChange={handlePageChange}
 * />
 * ```
 */
export function DataTable<T = any>({
  // Data
  data,
  columns,
  getRowId,
  
  // States
  loading = false,
  error = null,
  emptyState,
  
  // Pagination
  pagination,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  
  // Sorting
  sortConfig,
  onSortChange,
  
  // Filtering
  filters,
  onFilterChange,
  
  // Selection
  selectable = false,
  selectedRows = [],
  onSelectionChange,
  
  // Actions
  onRowClick,
  rowActions,
  
  // Export
  exportConfig,
  printTitle,
  printContextLines,
  printDocumentType,
  printOrientation,
  
  // Styling
  className = '',
  striped = false,
  hoverable = true,
  size = 'md',
  stickyHeader = false,
  maxHeight,
  
  // Accessibility
  ariaLabel,
  caption,
}: DataTableProps<T>) {
  // Runtime guard: some API consumers may accidentally pass wrapped payloads.
  // Keep table stable and fail-safe by coercing to an empty array.
  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const getColumnId = (column: any): string =>
    column.id || String(column.accessorKey || '');

  const getCellValue = (row: T, column: any) => {
    if (column.accessor) return column.accessor(row);
    const key = String(column.accessorKey || getColumnId(column));
    return (row as any)[key];
  };

  const isActionColumnId = (columnId: string): boolean => {
    const normalized = String(columnId).toLowerCase();
    return (
      normalized === 'actions' ||
      normalized === 'action' ||
      normalized.includes('action') ||
      normalized.includes('operation')
    );
  };

  const locale = useLocale();
  const t = useTranslations('common');
  const rtl = locale.startsWith('ar');
  const retryText = rtl ? 'حاول مرة أخرى' : 'Please try again';
  const selectAllText = rtl ? 'تحديد الكل' : 'Select all';
  const actionsText = rtl ? 'الإجراءات' : 'Actions';
  
  // Get size classes
  const sizeClasses = getSizeClasses(size);
  
  // Local state for uncontrolled features
  const [localSort, setLocalSort] = useState(sortConfig || null);
  const [localFilters, setLocalFilters] = useState(filters || []);
  
  // Use controlled or uncontrolled sort
  const activeSort = sortConfig !== undefined ? sortConfig : localSort;
  const activeFilters = filters !== undefined ? filters : localFilters;
  
  // Process data: filter -> sort
  const processedData = useMemo(() => {
    let result = [...safeData];
    
    // Apply filters
    if (activeFilters.length > 0) {
      result = filterData(result, activeFilters, columns);
    }
    
    // Apply sort
    if (activeSort) {
      result = sortData(result, activeSort, columns);
    }
    
    return result;
  }, [safeData, activeFilters, activeSort, columns]);
  
  // Unified print outlet data: string-headed, non-action columns and
  // the exact rows on screen (filtered/sorted as displayed).
  const printableColumns = useMemo(
    () =>
      columns.filter(
        (column: any) =>
          typeof column.header === 'string' &&
          column.header.trim() &&
          !isActionColumnId(getColumnId(column)) &&
          (column.accessor || column.accessorKey || getColumnId(column)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns],
  );
  const printableRows = useMemo(
    () =>
      processedData.map((row) =>
        printableColumns.map((column: any) => {
          const value = getCellValue(row, column);
          if (value === null || value === undefined) return '—';
          if (typeof value === 'boolean') return value ? '✓' : '—';
          if (typeof value === 'object') return '—';
          return String(value);
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [processedData, printableColumns],
  );

  // Handle sort column click
  const handleSortClick = (columnId: string) => {
    const column = columns.find((col) => getColumnId(col) === columnId);
    if (!column?.sortable) return;
    
    const newSort = {
      column: columnId,
      direction:
        activeSort?.column === columnId && activeSort.direction === 'asc'
          ? ('desc' as const)
          : ('asc' as const),
    };
    
    if (onSortChange) {
      onSortChange(newSort);
    } else {
      setLocalSort(newSort);
    }
  };
  
  // Loading state
  if (loading) {
    return (
      <DataTableLoading
        rows={5}
        columns={columns.length}
        size={size}
      />
    );
  }
  
  // Error state
  if (error) {
    return (
      <DataTableEmpty
        title={t('messages.error')}
        description={
          typeof error === 'string'
            ? error
            : error.message || retryText
        }
      />
    );
  }
  
  // Empty state
  if (processedData.length === 0) {
    return (
      <DataTableEmpty
        icon={emptyState?.icon}
        title={emptyState?.title || t('messages.noData')}
        description={emptyState?.description}
        action={emptyState?.action}
      />
    );
  }
  
  return (
    <div className={`${className}`}>
      {/* Toolbar: unified print/PDF + Excel, and legacy export */}
      {(printTitle || exportConfig?.enabled) && (
        <div className="mb-4 flex flex-wrap justify-end gap-2">
          {printTitle ? (
            <>
              <PrintButton
                size="sm"
                title={printTitle}
                contextLines={printContextLines}
                overview={[
                  {
                    label: rtl ? 'عدد الصفوف' : 'Rows',
                    value: String(printableRows.length),
                  },
                ]}
                documentType={printDocumentType ?? 'report-table'}
                defaultOrientation={
                  printOrientation ??
                  (printableColumns.length > 6 ? 'landscape' : 'portrait')
                }
                showSignatures={false}
                content={
                  <PrintTable
                    headers={printableColumns.map(
                      (column: any) => column.header as string,
                    )}
                    rows={printableRows}
                    fontSize={printableColumns.length > 7 ? 11 : 13}
                  />
                }
              />
              <ExcelButton
                size="sm"
                filename={printTitle}
                sheets={() => [
                  {
                    name: printTitle,
                    title: printTitle,
                    contextLines: printContextLines,
                    headers: printableColumns.map(
                      (column: any) => column.header as string,
                    ),
                    rows: printableRows,
                  },
                ]}
              />
            </>
          ) : null}
          {exportConfig?.enabled && (
            <DataTableExport
              data={processedData}
              columns={columns}
              config={exportConfig}
            />
          )}
        </div>
      )}
      
      {/* Table Container */}
      <div className="bg-surface-elevated rounded-2xl border border-border-light overflow-hidden shadow-theme-xs">
        <div
          className="overflow-x-auto"
          style={{ maxHeight: maxHeight }}
        >
          <table
            className="w-full"
            role="table"
            aria-label={ariaLabel}
          >
            {/* Caption for accessibility */}
            {caption && <caption className="sr-only">{caption}</caption>}
            
            {/* Table Header */}
            <thead
              className={`bg-surface-tertiary border-b border-border-light ${
                stickyHeader ? 'sticky top-0 z-10' : ''
              }`}
            >
              <tr role="row">
                {/* Selection checkbox column */}
                {selectable && (
                  <th className={`${sizeClasses.header} w-12`} role="columnheader">
                    <input
                      type="checkbox"
                      checked={
                        selectedRows.length > 0 &&
                        selectedRows.length === processedData.length
                      }
                      onChange={(e) => {
                        if (onSelectionChange) {
                          if (e.target.checked) {
                            onSelectionChange(
                              processedData.map((row, index) =>
                                getRowId(row, index)
                              )
                            );
                          } else {
                            onSelectionChange([]);
                          }
                        }
                      }}
                      className="w-4 h-4 text-primary border-border-light rounded focus:ring-primary"
                      aria-label={selectAllText}
                    />
                  </th>
                )}
                
                {/* Data columns */}
                {columns.map((column) => {
                  const alignment = getColumnAlignment(column, rtl);
                  const columnId = getColumnId(column);
                  const isActionColumn = isActionColumnId(columnId);
                  const hasCustomHeader =
                    column.header !== undefined &&
                    column.header !== null &&
                    String(column.header).trim() !== '';
                  const headerContent =
                    isActionColumn && !hasCustomHeader ? actionsText : column.header;
                  const isSorted = activeSort?.column === columnId;
                  const sortDirection = activeSort?.direction;
                  
                  return (
                    <th
                      key={columnId}
                      role="columnheader"
                      className={`
                ${sizeClasses.header}
                        font-semibold text-text-secondary uppercase tracking-wide text-xs
                        ${column.headerClassName || ''}
                        ${isActionColumn ? 'text-center' : alignment === 'right' ? 'text-right' : alignment === 'center' ? 'text-center' : 'text-left'}
                        ${column.sortable ? 'cursor-pointer select-none hover:bg-surface/50' : ''}
                        ${column.hideOnMobile ? 'hidden md:table-cell' : ''}
                      `}
                      style={{ width: column.width }}
                      onClick={() => column.sortable && handleSortClick(columnId)}
                      aria-sort={
                        isSorted
                          ? sortDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                    >
                      <div className={`flex items-center gap-2 ${isActionColumn ? 'justify-center' : ''}`}>
                        <span>{headerContent as any}</span>
                        {column.sortable && (
                          <span className="inline-flex flex-col">
                            {isSorted && sortDirection === 'asc' ? (
                              <ArrowUp className="w-3 h-3" />
                            ) : isSorted && sortDirection === 'desc' ? (
                              <ArrowDown className="w-3 h-3" />
                            ) : (
                              <span className="w-3 h-3 opacity-30">
                                <ArrowUp className="w-3 h-3" />
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
                
                {/* Actions column */}
                {rowActions && (
                  <th
                    className={`${sizeClasses.header} text-center`}
                    role="columnheader"
                  >
                    {actionsText}
                  </th>
                )}
              </tr>
            </thead>
            
            {/* Table Body */}
            <tbody className="divide-y divide-border-light">
              {processedData.map((row, index) => {
                const rowId = getRowId(row, index);
                const isSelected = selectedRows.includes(rowId);
                
                return (
                  <tr
                    key={rowId}
                    role="row"
                    onClick={() => onRowClick?.(row)}
                    className={`
                      transition-colors
                      ${hoverable ? 'hover:bg-primary-light/50' : ''}
                      ${striped && index % 2 === 1 ? 'bg-surface/30' : ''}
                      ${onRowClick ? 'cursor-pointer' : ''}
                      ${isSelected ? 'bg-primary-light/60' : ''}
                    `}
                  >
                    {/* Selection checkbox */}
                    {selectable && (
                      <td className={sizeClasses.cell} role="cell">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (onSelectionChange) {
                              if (e.target.checked) {
                                onSelectionChange([...selectedRows, rowId]);
                              } else {
                                onSelectionChange(
                                  selectedRows.filter((id) => id !== rowId)
                                );
                              }
                            }
                          }}
                          className="w-4 h-4 text-primary border-border-light rounded focus:ring-primary"
                          aria-label={`${rtl ? 'تحديد' : 'Select'} ${rowId}`}
                        />
                      </td>
                    )}
                    
                    {/* Data cells */}
                    {columns.map((column) => {
                      const alignment = getColumnAlignment(column, rtl);
                      const columnId = getColumnId(column);
                      const isActionColumn = isActionColumnId(columnId);
                      
                      // Get cell value
                      const value = getCellValue(row, column);
                      
                      // Render cell content
                      const cellArg =
                        row && typeof row === 'object'
                          ? {
                              ...(row as any),
                              row: { original: row },
                              getValue: () => value,
                              value,
                            }
                          : row;
                      const cellContent = column.cell
                        ? column.cell(cellArg, value)
                        : value;
                      
                      return (
                        <td
                          key={columnId}
                          role="cell"
                          className={`
                            ${sizeClasses.cell}
                            ${column.className || ''}
                            ${isActionColumn ? 'data-table-action-cell' : ''}
                            ${isActionColumn ? 'text-center' : alignment === 'right' ? 'text-right' : alignment === 'center' ? 'text-center' : 'text-left'}
                            ${column.hideOnMobile ? 'hidden md:table-cell' : ''}
                          `}
                        >
                          {isActionColumn ? (
                            <div className="flex items-center justify-center gap-2">
                              {cellContent}
                            </div>
                          ) : (
                            cellContent
                          )}
                        </td>
                      );
                    })}
                    
                    {/* Actions cell */}
                    {rowActions && (
                      <td
                        className={`${sizeClasses.cell} data-table-action-cell text-center`}
                        role="cell"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-2">
                          {rowActions(row)}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {pagination && onPageChange && (
          <DataTablePagination
            pagination={pagination}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange ?? pagination.onPageSizeChange}
            pageSizeOptions={pageSizeOptions ?? pagination.pageSizeOptions}
            loading={loading}
          />
        )}
      </div>
    </div>
  );
}

export default DataTable;

