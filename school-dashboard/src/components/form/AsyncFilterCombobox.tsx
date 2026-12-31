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
  /** Resolve the label for a value set externally (preset / edit form). */
  resolveLabel?: (value: string) => Promise<string | undefined>;
  autoFocus?: boolean;
  enterPicksFirst?: boolean;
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
  resolveLabel,
  autoFocus = false,
  enterPicksFirst = false,
}: AsyncFilterComboboxProps) {
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [selectedOption, setSelectedOption] = useState<{ value: string; label: string } | null>(null);
  const requestIdRef = useRef(0);
  const loadOptionsRef = useRef(loadOptions);
  loadOptionsRef.current = loadOptions;
  const resolveLabelRef = useRef(resolveLabel);
  resolveLabelRef.current = resolveLabel;
  const resolvedForRef = useRef('');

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
  const errorText = isArabic
    ? 'تعذّر تحميل النتائج، تحقق من الاتصال وحاول مرة أخرى'
    : 'Could not load results, check your connection and try again';

  useEffect(() => {
    const normalized = search.trim();

    if (normalized.length < minChars) {
      setOptions([]);
      setLoading(false);
      setHasError(false);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setHasError(false);

    const timer = window.setTimeout(async () => {
      try {
        const result = await loadOptionsRef.current(normalized);
        if (currentRequestId !== requestIdRef.current) return;
        setOptions(result);
      } catch {
        if (currentRequestId !== requestIdRef.current) return;
        setOptions([]);
        setHasError(true);
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [debounceMs, minChars, search]);

  useEffect(() => {
    if (!value) {
      setSearch('');
      setOptions([]);
      setLoading(false);
      setSelectedOption(null);
      resolvedForRef.current = '';
    }
  }, [value]);

  // Keep the chosen label visible after the dropdown closes / options reset,
  // so callers do not need separate label state for the common filter flow.
  useEffect(() => {
    if (!value) return;
    const match = options.find((option) => option.value === value);
    if (match) setSelectedOption({ value: match.value, label: match.label });
  }, [options, value]);

  useEffect(() => {
    if (!value || valueLabel || selectedOption?.value === value) return;
    if (!resolveLabelRef.current || resolvedForRef.current === value) return;
    resolvedForRef.current = value;
    let cancelled = false;
    resolveLabelRef.current(value)
      .then((label) => {
        if (!cancelled && label) setSelectedOption({ value, label });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectedOption, value, valueLabel]);

  const handleChange = (nextValue: string, option?: ComboboxOption) => {
    setSelectedOption(
      nextValue
        ? { value: nextValue, label: option?.label || selectedOption?.label || '' }
        : null,
    );
    onChange(nextValue, option);
  };

  const emptyText =
    search.trim().length < minChars ? minCharsHint : hasError ? errorText : emptyAfterSearch;

  return (
    <div className={className}>
      {label ? <label className="form-label">{label}</label> : null}
      <SearchableCombobox
        value={value}
        valueLabel={(selectedOption?.value === value ? selectedOption?.label : valueLabel) || undefined}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
        loading={loading}
        loadingText={loadingText}
        onChange={handleChange}
        onSearchChange={setSearch}
        searchValue={search}
        allowClear={allowClear}
        disabled={disabled}
        autoFocus={autoFocus}
        enterPicksFirst={enterPicksFirst}
      />
    </div>
  );
}
