'use client';

import * as React from 'react';
import { useLocale } from 'next-intl';
import * as Popover from '@radix-ui/react-popover';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DatePickerProps {
  value?: string; // Strictly YYYY-MM-DD
  onChange?: (value: string) => void;
  disabled?: boolean;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  error?: boolean | string;
  placeholder?: string;
  className?: string;
}

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_NAMES_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const WEEKDAY_NAMES_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAY_NAMES_AR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خميس', 'جمع', 'سبت'];

function parseISODate(dateStr?: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
    return date;
  }
  return null;
}

function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  value = '',
  onChange,
  disabled = false,
  minDate,
  maxDate,
  error = false,
  placeholder = 'YYYY-MM-DD',
  className,
}: DatePickerProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const selectedDate = React.useMemo(() => parseISODate(value), [value]);
  const [inputValue, setInputValue] = React.useState(value);
  const [open, setOpen] = React.useState(false);

  // Sync internal input text when value prop changes
  React.useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Current view year & month for popover grid
  const [viewDate, setViewDate] = React.useState<Date>(() => selectedDate || new Date());

  React.useEffect(() => {
    if (selectedDate) setViewDate(selectedDate);
  }, [selectedDate]);

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  const handlePrevMonth = () => {
    setViewDate(new Date(viewYear, viewMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(viewYear, viewMonth + 1, 1));
  };

  // Generate days matrix for view month
  const calendarDays = React.useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = lastDayOfMonth.getDate();

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = [];

    // Prev month padding
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      days.push({
        date: new Date(viewYear, viewMonth - 1, prevMonthLastDay - i),
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      days.push({
        date: new Date(viewYear, viewMonth, d),
        isCurrentMonth: true,
      });
    }

    // Next month padding to fill grid
    const remaining = 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      days.push({
        date: new Date(viewYear, viewMonth + 1, d),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [viewYear, viewMonth]);

  const minParsed = React.useMemo(() => parseISODate(minDate), [minDate]);
  const maxParsed = React.useMemo(() => parseISODate(maxDate), [maxDate]);

  const isDateDisabled = (d: Date) => {
    if (minParsed && d < new Date(minParsed.setHours(0, 0, 0, 0))) return true;
    if (maxParsed && d > new Date(maxParsed.setHours(23, 59, 59, 999))) return true;
    return false;
  };

  const handleSelectDate = (d: Date) => {
    if (isDateDisabled(d)) return;
    const iso = formatISODate(d);
    setInputValue(iso);
    onChange?.(iso);
    setOpen(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);

    // Validate manual input strictly as YYYY-MM-DD
    const parsed = parseISODate(val);
    if (parsed && !isDateDisabled(parsed)) {
      onChange?.(val);
    }
  };

  const todayStr = formatISODate(new Date());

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
              aria-label="Open date picker"
            >
              <CalendarIcon className="h-4 w-4" />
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
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-tertiary hover:text-text-primary rtl:rotate-180"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-xs font-bold text-text-primary">
              {isAr ? MONTH_NAMES_AR[viewMonth] : MONTH_NAMES_EN[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-tertiary hover:text-text-primary rtl:rotate-180"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {(isAr ? WEEKDAY_NAMES_AR : WEEKDAY_NAMES_EN).map((day) => (
              <div key={day} className="text-[11px] font-semibold text-text-secondary py-1">
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map(({ date, isCurrentMonth }, idx) => {
              const iso = formatISODate(date);
              const isSelected = iso === value;
              const isToday = iso === todayStr;
              const isDisabled = isDateDisabled(date);

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectDate(date)}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-xl text-xs font-medium transition-all',
                    !isCurrentMonth && 'text-text-secondary/40',
                    isCurrentMonth && 'text-text-primary',
                    isToday && !isSelected && 'border border-primary text-primary font-bold',
                    isSelected && 'bg-primary text-white font-bold',
                    !isSelected && isCurrentMonth && !isDisabled && 'hover:bg-surface-tertiary',
                    isDisabled && 'cursor-not-allowed opacity-30'
                  )}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Today Quick Action */}
          <div className="mt-3 border-t border-border-light pt-2 text-center">
            <button
              type="button"
              onClick={() => handleSelectDate(new Date())}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {isAr ? 'اليوم' : 'Today'}
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default DatePicker;
