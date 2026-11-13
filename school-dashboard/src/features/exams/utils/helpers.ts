import { ExamType } from '@/types/exam';

/**
 * Get color class for exam type badge
 */
export function getExamTypeColor(type: ExamType): string {
  const colors = {
    [ExamType.CHECK_TEST]: 'bg-blue-100 text-blue-700 border-blue-200',
    [ExamType.MID_TERM]: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    [ExamType.FINAL]: 'bg-red-100 text-red-700 border-red-200',
    [ExamType.QUIZ]: 'bg-green-100 text-green-700 border-green-200',
  };
  return colors[type] || 'bg-gray-100 text-gray-700';
}

/**
 * Format exam date and time for display
 */
export function formatExamDateTime(
  examDate: string | Date,
  startTime: string | Date,
  endTime: string | Date,
  locale: string = 'ar-EG'
): string {
  const date = new Date(examDate);
  const dateStr = date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const start = new Date(startTime).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const end = new Date(endTime).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${dateStr} | ${start} - ${end}`;
}

/**
 * Calculate percentage
 */
export function calculatePercentage(score: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((score / total) * 100);
}

/**
 * Get pass/fail status
 */
export function getPassStatus(score: number, passingMarks: number): {
  passed: boolean;
  label: string;
  color: string;
} {
  const passed = score >= passingMarks;
  return {
    passed,
    label: passed ? 'نجح' : 'راسب',
    color: passed
      ? 'text-success-600 bg-success-100'
      : 'text-error-600 bg-error-100',
  };
}

/**
 * Check if exam is upcoming
 */
export function isUpcoming(examDate: string | Date): boolean {
  const date = new Date(examDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return date >= now;
}

/**
 * Check if exam is past
 */
export function isPast(examDate: string | Date): boolean {
  return !isUpcoming(examDate);
}

/**
 * Calculate days until exam
 */
export function daysUntilExam(examDate: string | Date): number {
  const date = new Date(examDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  const diff = date.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}
