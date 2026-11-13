/**
 * Helper utilities for school day schedule calculation and validation
 */

export interface ScheduleCalculationResult {
  startMinutes: number;
  endMinutes: number;
  totalDayMinutes: number;
  totalPeriodMinutes: number;
  unassignedMinutes: number;
  isInvalidTimeRange: boolean;
  isPeriodOverflow: boolean;
  overflowMinutes: number;
  isValid: boolean;
  errorMessage?: string;
  warningMessage?: string;
}

/**
 * Converts "HH:mm" time string into total minutes from midnight
 */
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr || typeof timeStr !== 'string') return 0;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return 0;
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
}

/**
 * Converts total minutes from midnight into "HH:mm" 24h string
 */
export function minutesToTimeString(totalMins: number): string {
  const normalized = Math.max(0, Math.min(23 * 60 + 59, totalMins));
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Formats "HH:mm" into localized 12-hour AM/PM display label
 */
export function formatTimeDisplay(timeStr: string, locale: string = 'en'): string {
  if (!timeStr || !timeStr.includes(':')) return timeStr;
  const mins = timeStringToMinutes(timeStr);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const isAr = locale === 'ar';
  
  const period = h24 >= 12 ? (isAr ? 'م' : 'PM') : (isAr ? 'ص' : 'AM');
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mStr = String(m).padStart(2, '0');

  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

/**
 * Validates and calculates school schedule parameters
 */
export function calculateSchoolSchedule(
  startTime: string,
  endTime: string,
  periodCount: number,
  periodDurationMinutes: number
): ScheduleCalculationResult {
  const startMinutes = timeStringToMinutes(startTime);
  const endMinutes = timeStringToMinutes(endTime);

  const isInvalidTimeRange = endMinutes <= startMinutes;
  const totalDayMinutes = isInvalidTimeRange ? 0 : endMinutes - startMinutes;
  const totalPeriodMinutes = (periodCount || 0) * (periodDurationMinutes || 0);

  const isPeriodOverflow = !isInvalidTimeRange && totalPeriodMinutes > totalDayMinutes;
  const overflowMinutes = isPeriodOverflow ? totalPeriodMinutes - totalDayMinutes : 0;
  const unassignedMinutes = !isInvalidTimeRange && !isPeriodOverflow ? totalDayMinutes - totalPeriodMinutes : 0;

  const isValid = !isInvalidTimeRange && !isPeriodOverflow;

  return {
    startMinutes,
    endMinutes,
    totalDayMinutes,
    totalPeriodMinutes,
    unassignedMinutes,
    isInvalidTimeRange,
    isPeriodOverflow,
    overflowMinutes,
    isValid,
  };
}
