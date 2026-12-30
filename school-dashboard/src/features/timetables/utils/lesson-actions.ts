import type { TimetableConflict, TimetableEntity } from '@/types/timetable';

export const WEEK_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function formatLessonTime(value: string): string {
  if (!value) return '';
  return value.includes('T') ? value.slice(11, 16) : value.slice(0, 5);
}

export function lessonTimeRange(lesson: TimetableEntity): string {
  return `${formatLessonTime(lesson.startTime)}–${formatLessonTime(lesson.endTime)}`;
}

function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Today as YYYY-MM-DD in local time. */
export function todayInputValue(): string {
  return toDateInputValue(new Date());
}

/**
 * Next date (today included) on which this weekly lesson actually occurs.
 * This is the default absence date, so the common case needs no date picking.
 */
export function nextOccurrenceInputValue(dayOfWeek: string): string {
  const target = WEEK_DAYS.indexOf(dayOfWeek as (typeof WEEK_DAYS)[number]);
  const now = new Date();
  if (target < 0) return toDateInputValue(now);
  const diff = (target - now.getDay() + 7) % 7;
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return toDateInputValue(date);
}

/** Weekday name key (Sunday..Saturday) for a YYYY-MM-DD value, or null. */
export function weekdayOfInputValue(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return WEEK_DAYS[date.getDay()];
}

/** Human date like "الأربعاء 31 ديسمبر 2026" / "Wednesday, Dec 31, 2026". */
export function formatDateLong(value: string, locale: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.slice(0, 10));
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

type Translate = (key: string, values?: Record<string, string>) => string;

/**
 * Turn backend conflict rows into school-language sentences that say what
 * clashes, where, and what to change — never the raw English server message.
 */
export function describeConflicts(
  t: Translate,
  conflicts: TimetableConflict[],
  context: { className?: string; teacherName?: string; location?: string },
): string[] {
  return conflicts.map((conflict) => {
    const other = conflict.conflictingTimetable ?? ({} as TimetableConflict['conflictingTimetable']);
    const time =
      other.startTime && other.endTime
        ? `${formatLessonTime(other.startTime)}–${formatLessonTime(other.endTime)}`
        : '';
    const values = {
      className: other.className || context.className || '—',
      subject: other.subjectName || '—',
      teacher: other.teacherName || context.teacherName || '—',
      location: other.location || context.location || '—',
      time,
    };
    if (conflict.type === 'class') return t('conflicts.class', values);
    if (conflict.type === 'teacher') return t('conflicts.teacher', values);
    if (conflict.type === 'room') return t('conflicts.room', values);
    return t('conflicts.generic', values);
  });
}
