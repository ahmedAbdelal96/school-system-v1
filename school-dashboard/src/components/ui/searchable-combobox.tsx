'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ComboboxOption = {
  value: string;
  label: string;
  description?: string;
};

type SearchableComboboxProps = {
  value?: string;
  valueLabel?: string;
  options: ComboboxOption[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  loadingText?: string;
  loading?: boolean;
  disabled?: boolean;
  onChange: (value: string, option?: ComboboxOption) => void;
  onSearchChange?: (search: string) => void;
  searchValue?: string;
  className?: string;
  allowClear?: boolean;
  menuPosition?: 'overlay' | 'inline';
  /** Open focused on mount (cashier desk search). */
  autoFocus?: boolean;
  /** Enter in the search box picks the first result. */
  enterPicksFirst?: boolean;
};

export function SearchableCombobox({
  value,
  valueLabel,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  loadingText = 'Loading...',
  loading = false,
  disabled = false,
  onChange,
  onSearchChange,
  searchValue,
  className,
  allowClear = false,
  menuPosition = 'overlay',
  autoFocus = false,
  enterPicksFirst = false,
}: SearchableComboboxProps) {
  const [isOpen, setIsOpen] = useState(autoFocus);
  const [internalSearch, setInternalSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );

  const selectedLabel = valueLabel || selectedOption?.label || '';
  const search = searchValue !== undefined ? searchValue : internalSearch;

  const filteredOptions = useMemo(() => {
    if (onSearchChange) return options;

    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return options;

    return options.filter((option) => {
      const haystack = `${option.label} ${option.description || ''}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [onSearchChange, options, search]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  const setSearch = (nextValue: string) => {
    if (onSearchChange) {
      onSearchChange(nextValue);
      return;
    }

    setInternalSearch(nextValue);
  };

  const clearSelection = () => {
    onChange('');
    setSearch('');
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((current) => !current)}
        className={cn(
          'flex h-11 w-full items-center justify-between rounded-md border px-3 text-sm transition-colors',
          'border-border-light bg-surface-primary text-text-primary shadow-sm',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
          'disabled:cursor-not-allowed disabled:opacity-60',
        )}
      >
        <span className={cn('truncate', selectedLabel ? 'text-text-primary' : 'text-text-muted')}>
          {selectedLabel || placeholder}
        </span>
        <span className="ms-3 flex items-center gap-1">
          {allowClear && value ? (
            <span
              role="button"
              tabIndex={-1}
              onClick={(event) => {
                event.stopPropagation();
                clearSelection();
              }}
              className="rounded p-1 text-text-muted transition-colors hover:bg-surface-tertiary hover:text-text-primary"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <ChevronsUpDown className="h-4 w-4 text-text-muted" />
        </span>
      </button>

      {isOpen ? (
        <div className={cn(
          menuPosition === 'inline' ? 'relative z-10 mt-2' : 'absolute z-50 mt-2',
          'w-full rounded-xl border border-border-light bg-surface-primary shadow-theme-md',
        )}>
          <div className="border-b border-border-light p-2">
            <input
              ref={inputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (enterPicksFirst && event.key === 'Enter' && filteredOptions[0]) {
                  event.preventDefault();
                  onChange(filteredOptions[0].value, filteredOptions[0]);
                  setIsOpen(false);
                }
                if (event.key === 'Escape') setIsOpen(false);
              }}
              placeholder={searchPlaceholder}
              className={cn(
                'h-10 w-full rounded-md border px-3 text-sm',
                'border-border-light bg-surface-primary text-text-primary',
                'placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/25',
              )}
            />
          </div>

          <div className="max-h-72 overflow-auto p-1.5">
            {loading ? (
              <p className="px-3 py-2 text-sm text-text-muted">{loadingText}</p>
            ) : filteredOptions.length === 0 ? (
              <p className="px-3 py-2 text-sm text-text-muted">{emptyText}</p>
            ) : (
              filteredOptions.map((option) => {
                const isSelected = option.value === value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange(option.value, option);
                      setIsOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors',
                      isSelected
                        ? 'bg-primary/10 text-primary'
                        : 'text-text-primary hover:bg-surface-tertiary',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{option.label}</span>
                      {option.description ? (
                        <span className="mt-0.5 block truncate text-xs text-text-muted">
                          {option.description}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
