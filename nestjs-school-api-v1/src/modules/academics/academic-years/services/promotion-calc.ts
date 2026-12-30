/**
 * Pure year-end promotion arithmetic (حساب الترحيل) — no database, no Nest.
 *
 * A student's year result comes from the published certificate snapshot
 * (resultStatus: pass | second_round | fail | incomplete, computed by
 * the assessment policy). This module only maps that result onto a
 * year-close decision:
 * - pass + a next grade exists in the school  -> promoted (صف تالٍ)
 * - pass + last grade of the school           -> graduated (تخرج)
 * - second_round                              -> secondRound (دور ثانٍ)
 * - fail                                      -> repeat (إعادة)
 * - incomplete / no published result          -> incomplete (ناقص)
 *
 * Incomplete is NEVER read as fail: a missing result means the school
 * has not finished recording/publishing, not that the student failed.
 * Admin exceptions (استثناءات موثقة) may override any decision, but a
 * "promote" exception with no next grade is invalid — that student can
 * only graduate, repeat, or sit a second round.
 */

export type PromotionDecision = 'promoted' | 'secondRound' | 'repeat' | 'graduated' | 'incomplete';

export type ExceptionDecision = 'promote' | 'secondRound' | 'repeat' | 'graduate';

export const EXCEPTION_DECISIONS: readonly ExceptionDecision[] = [
  'promote',
  'secondRound',
  'repeat',
  'graduate',
];

export interface GradeOrderEntry {
  id: string;
  displayOrder: number;
  createdAt?: Date | string | null;
}

/** Deterministic grade ordering: displayOrder, then creation, then id. */
export function sortGrades<T extends GradeOrderEntry>(grades: T[]): T[] {
  return [...grades].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
}

/** The grade after `gradeLevelId` in school order, or null when last/unknown. */
export function nextGrade<T extends GradeOrderEntry>(grades: T[], gradeLevelId: string): T | null {
  const sorted = sortGrades(grades);
  const index = sorted.findIndex((grade) => grade.id === gradeLevelId);
  if (index < 0 || index === sorted.length - 1) return null;
  return sorted[index + 1];
}

export function isLastGrade(grades: GradeOrderEntry[], gradeLevelId: string): boolean {
  const sorted = sortGrades(grades);
  return sorted.length > 0 && sorted[sorted.length - 1].id === gradeLevelId;
}

/**
 * Map a published result status onto a close decision. `resultStatus`
 * null means no published certificate/result exists for the year.
 */
export function decidePromotion(
  resultStatus: string | null | undefined,
  hasNextGrade: boolean,
): PromotionDecision {
  switch (resultStatus) {
    case 'pass':
      return hasNextGrade ? 'promoted' : 'graduated';
    case 'second_round':
      return 'secondRound';
    case 'fail':
      return 'repeat';
    default:
      // 'incomplete', unknown, or missing: never a fail.
      return 'incomplete';
  }
}

/** Arabic reason shown next to every preview row. */
export function decisionReasonAr(
  decision: PromotionDecision,
  resultStatus: string | null | undefined,
): string {
  switch (decision) {
    case 'promoted':
      return 'ناجح في النتيجة المنشورة — يُرحَّل للصف التالي';
    case 'graduated':
      return 'ناجح في آخر صف بالمدرسة — تخرج';
    case 'secondRound':
      return 'له دور ثانٍ في النتيجة المنشورة — تسكين معلّق لحين نتيجة الدور الثاني';
    case 'repeat':
      return 'راسب في النتيجة المنشورة — يعيد نفس الصف';
    case 'incomplete':
      return resultStatus === 'incomplete'
        ? 'النتيجة المنشورة ناقصة (درجات غير مكتملة) — لا يُحسب راسبًا'
        : 'لا توجد نتيجة منشورة لهذا الطالب في هذه السنة — لا يُحسب راسبًا';
  }
}

/**
 * Validate one admin exception against the student's situation.
 * Returns an Arabic error message, or null when the exception is valid.
 */
export function validateException(
  decision: ExceptionDecision,
  hasNextGrade: boolean,
  reasonAr: string | null | undefined,
): string | null {
  if (!EXCEPTION_DECISIONS.includes(decision)) {
    return 'قرار الاستثناء غير معروف — اختر ترحيل أو دور ثانٍ أو إعادة أو تخرج';
  }
  if (!reasonAr?.trim()) {
    return 'كل استثناء في إغلاق السنة يحتاج سببًا مكتوبًا يظهر في سجل الإغلاق';
  }
  if (decision === 'promote' && !hasNextGrade) {
    return 'لا يوجد صف تالٍ في المدرسة لهذا الطالب — اختر تخرج بدل الترحيل';
  }
  return null;
}

/** Exception decision -> close decision vocabulary. */
export function exceptionToDecision(decision: ExceptionDecision): PromotionDecision {
  switch (decision) {
    case 'promote':
      return 'promoted';
    case 'secondRound':
      return 'secondRound';
    case 'repeat':
      return 'repeat';
    case 'graduate':
      return 'graduated';
  }
}

export interface PromotionCounts {
  promoted: number;
  secondRound: number;
  repeat: number;
  graduated: number;
  incomplete: number;
  total: number;
}

export function countDecisions(decisions: PromotionDecision[]): PromotionCounts {
  const counts: PromotionCounts = {
    promoted: 0,
    secondRound: 0,
    repeat: 0,
    graduated: 0,
    incomplete: 0,
    total: decisions.length,
  };
  for (const decision of decisions) counts[decision] += 1;
  return counts;
}

/**
 * Section label of a class name with the grade part stripped, so a
 * promoted student can keep the same section (شعبة) in the next grade:
 * "الصف الخامس / أ" -> "أ", "5/A" -> "A", "خامس ابتدائي - ب" -> "ب".
 * Returns null when no section suffix is recognizable.
 */
export function sectionSuffix(className: string | null | undefined): string | null {
  const name = (className ?? '').trim();
  if (!name) return null;
  const parts = name
    .split(/[/\-–—]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const suffix = parts[parts.length - 1];
  // A pure number suffix is a section number ("5/1" -> "1"); keep it.
  // A long suffix is probably part of the grade name, not a section.
  if (suffix.length > 3) return null;
  return suffix;
}
