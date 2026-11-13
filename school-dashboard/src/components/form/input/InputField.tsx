"use client";

import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input as BaseInput } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  success?: boolean;
  error?: boolean | string;
  hint?: string; // Optional hint text
  label?: string; // Optional label
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      type = 'text',
      className = '',
      disabled = false,
      success = false,
      error = false,
      hint,
      label,
      ...props
    },
    ref
  ) => {
    const hasError = Boolean(error);
    const resolvedHint = hint ?? (typeof error === 'string' ? error : '');
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';

    const inputClasses = cn(
      'h-11 w-full appearance-none',
      hasError && 'border-error-500 focus:border-error-500 focus:ring-error-500/20',
      success && !hasError && 'border-success-500 focus:border-success-500 focus:ring-success-500/20',
      className,
    );

    return (
      <div className="form-field">
        {label && (
          <label className="form-label">
            {label} {props.required && <span className="form-required">*</span>}
          </label>
        )}
        <div className="relative">
        <BaseInput
          ref={ref}
          type={isPassword ? (showPassword ? 'text' : 'password') : type}
          disabled={disabled}
          className={cn(inputClasses, isPassword && 'ltr:pr-10 rtl:pl-10')}
          aria-invalid={hasError || undefined}
          {...props}
        />

        {/* Password Toggle Button */}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute top-1/2 -translate-y-1/2 text-text-muted transition-colors hover:text-text-primary ltr:right-3 rtl:left-3"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
        </div>

        {/* Optional Hint Text */}
        {resolvedHint && (
          <p
            className={cn(
              'text-xs font-medium',
              hasError ? 'text-error-500' : success ? 'text-success-500' : 'text-text-secondary',
            )}
          >
            {resolvedHint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

export { Input };
export default Input;
