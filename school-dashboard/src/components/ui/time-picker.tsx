'use client';

import * as React from 'react';
import { useLocale } from 'next-intl';
import * as Popover from '@radix-ui/react-popover';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  formatTimeDisplay,
  minutesToTimeString,
  timeStringToMinutes,
} from '@/lib/utils/schedule-calculator';

export interface TimePickerProps {
  value?: string; // Strictly HH:mm
  onChange?: (value: string) => void;
  disabled?: boolean;
  error?: boolean | string;
  placeholder?: string;
  className?: string;
}

const COMMON_PRESETS = [
  '07:00',
  '07:30',
  '08:00',
  '08:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
];

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

export function TimePicker({
  value = '08:00',
  onChange,
  disabled = false,
  error = false,
  placeholder = 'HH:mm',
  className,
}: TimePickerProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [inputValue, setInputValue] = React.useState(value);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setInputValue(value);
  }, [value]);

  const currentHour = React.useMemo(() => {
    if (!value || !value.includes(':')) return '08';
    return value.split(':')[0];
  }, [value]);

  const currentMinute = React.useMemo(() => {
    if (!value || !value.includes(':')) return '00';
    return value.split(':')[1];
  }, [value]);

  const handleSelectTime = (timeStr: string) => {
    setInputValue(timeStr);
    onChange?.(timeStr);
    setOpen(false);
  };

  const handleHourSelect = (h: string) => {
    const nextValue = `${h}:${currentMinute}`;
    setInputValue(nextValue);
    onChange?.(nextValue);
  };

  const handleMinuteSelect = (m: string) => {
    const nextValue = `${currentHour}:${m}`;
    setInputValue(nextValue);
    onChange?.(nextValue);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);

    // Validate manual HH:mm format
    if (/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(val.trim())) {
      const normalized = val.trim().padStart(5, '0');
      onChange?.(normalized);
    }
  };

  const displayLabel = React.useMemo(
    () => formatTimeDisplay(inputValue || value, locale),
    [inputValue, value, locale]
  );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn('relative w-full', className)}>
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            disabled={disabled}
            placeholder={placeholder}
            className={cn(
              'h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 pe-10 text-sm text-text-primary shadow-theme-xs',
              'placeholder:text-text-secondary transition-colors',
              'hover:border-primary/45 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
              Boolean(error) && 'border-error-500 hover:border-error-500 focus:border-error-500 focus:ring-error-500/20',
              'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-surface-tertiary'
            )}
          />

          <Popover.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              className="absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-tertiary hover:text-text-primary focus:outline-none disabled:pointer-events-none"
              aria-label="Open time picker"
            >
              <Clock className="h-4 w-4" />
            </button>
          </Popover.Trigger>
        </div>
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-72 rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-lg backdrop-blur animate-in fade-in-50 zoom-in-95"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          {/* Active 12-hour formatted header */}
          <div className="text-center pb-2 mb-3 border-b border-border-light">
            <div className="text-xs text-text-secondary font-medium">
              {isAr ? 'الوقت المحدد' : 'Selected Time'}
            </div>
            <div className="text-base font-bold text-primary mt-0.5">
              {displayLabel}
            </div>
          </div>

          {/* Presets Chips */}
          <div className="mb-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5">
              {isAr ? 'أوقات شائعة' : 'Quick Presets'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_PRESETS.map((p) => {
                const isSelected = p === value;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleSelectTime(p)}
                    className={cn(
                      'rounded-lg border px-2 py-1 text-xs font-semibold transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-white'
                        : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light hover:text-text-primary'
                    )}
                  >
                    {formatTimeDisplay(p, locale)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hour & Minute Selectors */}
          <div className="grid grid-cols-2 gap-2 border-t border-border-light pt-3">
            {/* Hours list */}
            <div>
              <div className="text-[11px] font-bold text-text-secondary mb-1">
                {isAr ? 'الساعة' : 'Hour'}
              </div>
              <div className="h-32 overflow-y-auto rounded-xl border border-border-strong p-1 space-y-1 scrollbar-thin">
                {HOURS.map((h) => {
                  const isSelected = h === currentHour;
                  const label = formatTimeDisplay(`${h}:00`, locale).split(':')[0];
                  const period = parseInt(h, 10) >= 12 ? (isAr ? 'م' : 'PM') : (isAr ? 'ص' : 'AM');

                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleHourSelect(h)}
                      className={cn(
                        'w-full rounded-lg py-1 px-2 text-xs font-semibold flex items-center justify-between text-start transition-colors',
                        isSelected
                          ? 'bg-primary text-white'
                          : 'text-text-primary hover:bg-surface-tertiary'
                      )}
                    >
                      <span>{h}:00</span>
                      <span className="text-[10px] opacity-80">{period}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minutes list (15 min steps) */}
            <div>
              <div className="text-[11px] font-bold text-text-secondary mb-1">
                {isAr ? 'الدقيقة' : 'Minute'}
              </div>
              <div className="h-32 overflow-y-auto rounded-xl border border-border-strong p-1 space-y-1">
                {MINUTES.map((m) => {
                  const isSelected = m === currentMinute;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMinuteSelect(m)}
                      className={cn(
                        'w-full rounded-lg py-1 px-2 text-xs font-semibold text-center transition-colors',
                        isSelected
                          ? 'bg-primary text-white'
                          : 'text-text-primary hover:bg-surface-tertiary'
                      )}
                    >
                      :{m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default TimePicker;
