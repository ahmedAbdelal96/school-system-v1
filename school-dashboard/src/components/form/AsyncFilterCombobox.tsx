'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import {
  SearchableCombobox,
  type ComboboxOption,
} from '@/components/ui/searchable-combobox';

type AsyncFilterComboboxProps = {
  label?: string;
  value?: string;
  valueLabel?: string;
  placeholder: string;
  searchPlaceholder: string;
  disabled?: boolean;
  allowClear?: boolean;
  minChars?: number;
  debounceMs?: number;
  className?: string;
  onChange: (value: string, option?: ComboboxOption) => void;
  loadOptions: (search: string) => Promise<ComboboxOption[]>;
};

export default function AsyncFilterCombobox({
  label,
  value,
  valueLabel,
  placeholder,
  searchPlaceholder,
  disabled = false,
  allowClear = true,
  minChars = 2,
  debounceMs = 300,
  className,
  onChange,
  loadOptions,
}: AsyncFilterComboboxProps) {
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);

  const isArabic = locale.startsWith('ar');
  const minCharsHint = useMemo(
    () =>
      isArabic
        ? `اكتب ${minChars} أحرف على الأقل`
        : `Type at least ${minChars} characters`,
    [isArabic, minChars],
  );
  const loadingText = isArabic ? 'جارٍ التحميل...' : 'Loading...';
  const emptyAfterSearch = isArabic ? 'لا توجد نتائج' : 'No results found';

  useEffect(() => {
    const normalized = search.trim();

    if (normalized.length < minChars) {
      setOptions([]);
      setLoading(false);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const result = await loadOptions(normalized);
        if (currentRequestId !== requestIdRef.current) return;
        setOptions(result);
      } catch {
        if (currentRequestId !== requestIdRef.current) return;
        setOptions([]);
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [debounceMs, loadOptions, minChars, search]);

  useEffect(() => {
    if (!value) {
      setSearch('');
      setOptions([]);
      setLoading(false);
    }
  }, [value]);

  const emptyText = search.trim().length < minChars ? minCharsHint : emptyAfterSearch;

  return (
    <div className={className}>
      {label ? <label className="form-label">{label}</label> : null}
      <SearchableCombobox
        value={value}
        valueLabel={valueLabel}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
        loading={loading}
        loadingText={loadingText}
        onChange={onChange}
        onSearchChange={setSearch}
        searchValue={search}
        allowClear={allowClear}
        disabled={disabled}
      />
    </div>
  );
}
