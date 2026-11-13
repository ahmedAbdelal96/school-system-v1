import React, { useMemo, useState } from "react";
import NativeSelect from "@/components/ui/native-select";
import { cn } from '@/lib/utils';
import { useLocale } from 'next-intl';

interface Option {
  value: string;
  label: string;
}

interface SelectProps {
  options: Option[];
  placeholder?: string;
  onChange: (value: string) => void;
  className?: string;
  defaultValue?: string;
  value?: string; // Add value prop
  label?: string;
  error?: string | boolean;
  disabled?: boolean;
}

const Select: React.FC<SelectProps> = ({
  options,
  placeholder,
  onChange,
  className = "",
  defaultValue = "",
  value, // Destructure value
  label,
  error,
  disabled = false,
}) => {
  const locale = useLocale();
  // Manage the selected value
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const fallbackPlaceholder = useMemo(
    () => (locale.startsWith('ar') ? 'اختر خياراً' : 'Select an option'),
    [locale],
  );
  const hasEmptyOption = options.some((option) => option.value === '');
  const resolvedPlaceholder = placeholder ?? (!hasEmptyOption ? fallbackPlaceholder : '');

  const selectedValue = value !== undefined ? value : internalValue;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newValue = e.target.value;
    if (value === undefined) {
        setInternalValue(newValue);
    }
    onChange(newValue); // Trigger parent handler
  };

  const hasError = Boolean(error);

  return (
    <div className="form-field">
      {label ? (
        <label className="form-label">{label}</label>
      ) : null}
      <NativeSelect
        className={cn(
          'appearance-none rounded-xl ltr:pr-11 rtl:pl-11',
          selectedValue ? 'text-text-primary' : 'text-text-muted',
          disabled && 'cursor-not-allowed opacity-60',
          hasError && 'border-error-500 focus:border-error-500 focus:ring-error-500/20',
          className,
        )}
        value={selectedValue}
        onChange={handleChange}
        disabled={disabled}
        aria-invalid={hasError || undefined}
      >
        {/* Placeholder option */}
        {resolvedPlaceholder ? (
          <option value="" disabled className="bg-surface-primary text-text-muted">
            {resolvedPlaceholder}
          </option>
        ) : null}
        {/* Map over options */}
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-surface-primary text-text-primary">
            {option.label}
          </option>
        ))}
      </NativeSelect>
      {typeof error === 'string' && error ? (
        <p className="text-xs font-medium text-error-500">{error}</p>
      ) : null}
    </div>
  );
};

export default Select;
