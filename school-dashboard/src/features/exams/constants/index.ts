import { ExamType } from '@/types/exam';

/**
 * Exam Type Options for Select inputs
 */
export const EXAM_TYPE_OPTIONS = [
  { value: ExamType.CHECK_TEST, label: 'Check Test', labelAr: 'اختبار قصير' },
  { value: ExamType.MID_TERM, label: 'Midterm Exam', labelAr: 'امتحان نصف الترم' },
  { value: ExamType.FINAL, label: 'Final Exam', labelAr: 'امتحان نهائي' },
  { value: ExamType.QUIZ, label: 'Quiz', labelAr: 'كويز' },
];

/**
 * Exam Type Colors
 */
export const EXAM_TYPE_COLORS = {
  [ExamType.CHECK_TEST]: {
    bg: 'bg-blue-100 dark:bg-blue-900/20',
    text: 'text-blue-700 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-800',
    icon: '📝',
  },
  [ExamType.MID_TERM]: {
    bg: 'bg-yellow-100 dark:bg-yellow-900/20',
    text: 'text-yellow-700 dark:text-yellow-400',
    border: 'border-yellow-200 dark:border-yellow-800',
    icon: '📊',
  },
  [ExamType.FINAL]: {
    bg: 'bg-red-100 dark:bg-red-900/20',
    text: 'text-red-700 dark:text-red-400',
    border: 'border-red-200 dark:border-red-800',
    icon: '🎯',
  },
  [ExamType.QUIZ]: {
    bg: 'bg-green-100 dark:bg-green-900/20',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-200 dark:border-green-800',
    icon: '✏️',
  },
};

/**
 * Grade Status Colors (General fallback)
 */
export const GRADE_STATUS_COLORS = {
  passed: 'text-success-600 bg-success-50 border-success-200',
  failed: 'text-error-600 bg-error-50 border-error-200',
};
