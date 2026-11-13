import React, { forwardRef } from "react";
import { cn } from '@/lib/utils';

interface TextareaProps {
  label?: string;
  placeholder?: string;
  rows?: number;
  value?: string;
  onChange?: (value: string) => void;
  className?: string;
  disabled?: boolean;
  error?: boolean | string;
  hint?: string;
  name?: string;
  id?: string;
  dir?: 'ltr' | 'rtl' | 'auto';
  required?: boolean;
}

const TextArea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      placeholder = "Enter your message",
      rows = 3,
      value = "",
      onChange,
      className = "",
      disabled = false,
      error = false,
      hint = "",
      name,
      id,
      dir,
      required = false,
    },
    ref,
  ) => {
    const hasError = Boolean(error);
    const resolvedHint = hint || (typeof error === 'string' ? error : '');

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (onChange) onChange(e.target.value);
    };

    return (
      <div className="form-field">
        {label ? (
          <label className="form-label" htmlFor={id}>
            {label} {required ? <span className="form-required">*</span> : null}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={id}
          name={name}
          dir={dir}
          required={required}
          placeholder={placeholder}
          rows={rows}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          className={cn(
            'min-h-[110px] w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs',
            'placeholder:text-text-secondary transition-colors hover:border-primary/45',
            'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
            disabled && 'cursor-not-allowed bg-surface-tertiary opacity-60',
            hasError && 'border-error-500 focus:border-error-500 focus:ring-error-500/20',
            className,
          )}
          aria-invalid={hasError || undefined}
        />
        {resolvedHint ? (
          <p className={cn('text-xs font-medium', hasError ? 'text-error-500' : 'text-text-secondary')}>
            {resolvedHint}
          </p>
        ) : null}
      </div>
    );
  },
);

TextArea.displayName = 'TextArea';

export default TextArea;
