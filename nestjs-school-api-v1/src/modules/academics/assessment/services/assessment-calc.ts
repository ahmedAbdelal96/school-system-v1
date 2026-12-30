/**
 * Pure assessment arithmetic (حساب التقييم) — no database, no Nest.
 *
 * Every country/school rule arrives as data from the assessment policy
 * (components, weights, pass percent, second-round allowance, bands)
 * and the grade curriculum (داخل/خارج المجموع, pass mark). Nothing
 * Egyptian or Gulf is baked into formulas here.
 *
 * Semantics (documented once, used everywhere):
 * - A component contributes `score * weight` to a subject total; the
 *   subject maximum is `sum(maxScore * weight)`. With weight 1 this is
 *   the familiar أعمال سنة 40 + امتحان 60 = 100.
 * - "Not recorded" (no grade row, or score null and not absent) is
 *   missing — never zero. A subject with any missing component is
 *   incomplete: percent is still reported against the full maximum,
 *   but passed/band stay null so nobody reads it as a result.
 * - Absent (غائب) is recorded: it contributes zero and is not missing.
 * - A subject passes at the curriculum pass mark when configured
 *   (converted to a percent of the curriculum maximum, or compared
 *   directly when no curriculum maximum is set), otherwise at the
 *   policy passPercent. خارج المجموع subjects pass/fail the same way
 *   but never enter the term total.
 * - Student status: incomplete if any subject is incomplete; pass with
 *   zero failed subjects; second_round when failed subjects are at
 *   most policy.secondRoundMaxFailed; otherwise fail.
 * - Ranking is competition ranking (1, 2, 2, 4) over complete students
 *   by percent; incomplete students get rank null.
 * - Grace (رأفة): a score below the pass mark by at most graceMax is
 *   raised exactly to the pass mark, never above the component maximum.
 */

export interface PolicyComponentInput {
  id?: string;
  name: string;
  nameAr?: string | null;
  maxScore: number;
  weight: number;
  displayOrder?: number;
  sourceType?: string;
}

export interface PolicyBandInput {
  id?: string;
  labelAr: string;
  minPercent: number;
  maxPercent: number;
}

export interface PolicyInput {
  passPercent: number;
  secondRoundMaxFailed: number;
  components: PolicyComponentInput[];
  bands: PolicyBandInput[];
}

export const COMPONENT_SOURCE_TYPES = ['manual', 'exam', 'homework'] as const;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Validate a policy definition. Returns Arabic error messages (empty
 * when valid) so the service can surface the first one verbatim.
 */
export function validatePolicyInput(input: PolicyInput): string[] {
  const errors: string[] = [];

  if (!Number.isFinite(input.passPercent) || input.passPercent <= 0 || input.passPercent > 100) {
    errors.push('حد النجاح بالنسبة المئوية يجب أن يكون أكبر من صفر ولا يتجاوز 100');
  }
  if (!Number.isInteger(input.secondRoundMaxFailed) || input.secondRoundMaxFailed < 0) {
    errors.push('عدد مواد الدور الثاني المسموح يجب أن يكون صفرًا أو أكثر');
  }

  const components = input.components ?? [];
  if (components.length === 0) {
    errors.push('سياسة التقييم تحتاج مكونًا واحدًا على الأقل (مثل أعمال السنة أو الامتحان)');
  }
  const seenNames = new Set<string>();
  for (const component of components) {
    const label = component.nameAr?.trim() || component.name?.trim() || 'مكون بدون اسم';
    if (!component.name?.trim() && !component.nameAr?.trim()) {
      errors.push('كل مكون في سياسة التقييم يحتاج اسمًا');
    }
    if (!Number.isFinite(component.maxScore) || component.maxScore <= 0) {
      errors.push(`الدرجة العظمى لمكون «${label}» يجب أن تكون أكبر من صفر`);
    }
    if (!Number.isFinite(component.weight) || component.weight <= 0) {
      errors.push(`وزن مكون «${label}» يجب أن يكون أكبر من صفر`);
    }
    if (
      component.sourceType !== undefined &&
      !(COMPONENT_SOURCE_TYPES as readonly string[]).includes(component.sourceType)
    ) {
      errors.push(`مصدر درجات مكون «${label}» غير معروف (يدوي أو امتحان أو واجب)`);
    }
    const key = (component.nameAr?.trim() || component.name?.trim() || '').toLowerCase();
    if (key && seenNames.has(key)) {
      errors.push(`يوجد مكونان بنفس الاسم «${label}» في سياسة التقييم`);
    }
    seenNames.add(key);
  }

  const bands = [...(input.bands ?? [])].sort((a, b) => a.minPercent - b.minPercent);
  if (bands.length === 0) {
    errors.push('سياسة التقييم تحتاج تقديرات (مثل ممتاز وجيد) تغطي من صفر إلى 100');
  }
  for (const band of bands) {
    if (!band.labelAr?.trim()) {
      errors.push('كل تقدير في سياسة التقييم يحتاج اسمًا عربيًا');
    }
    if (
      !Number.isFinite(band.minPercent) ||
      !Number.isFinite(band.maxPercent) ||
      band.minPercent < 0 ||
      band.maxPercent > 100 ||
      band.minPercent >= band.maxPercent
    ) {
      errors.push(
        `نطاق تقدير «${band.labelAr || 'بدون اسم'}» غير صحيح: يجب أن يكون من نسبة أقل إلى نسبة أكبر داخل صفر إلى 100`,
      );
    }
  }
  if (bands.length > 0) {
    if (bands[0].minPercent > 0) {
      errors.push('التقديرات يجب أن تبدأ من صفر حتى لا تقع أي نسبة خارج التقدير');
    }
    if (bands[bands.length - 1].maxPercent < 100) {
      errors.push('التقديرات يجب أن تصل إلى 100 حتى لا تقع أي نسبة خارج التقدير');
    }
    for (let i = 1; i < bands.length; i++) {
      const prev = bands[i - 1];
      const current = bands[i];
      if (current.minPercent < prev.maxPercent - 0.001) {
        errors.push(
          `تقديرا «${prev.labelAr}» و«${current.labelAr}» متداخلان في النسب، عدّل حدودهما`,
        );
      } else if (current.minPercent - prev.maxPercent > 0.5) {
        errors.push(
          `يوجد فراغ في التقديرات بين «${prev.labelAr}» و«${current.labelAr}» لا يغطي كل النسب`,
        );
      }
    }
  }

  return errors;
}

/** Band label for a percent: the highest band whose floor the percent reaches. */
export function bandForPercent(bands: PolicyBandInput[], percent: number | null): string | null {
  if (percent === null || !Number.isFinite(percent) || bands.length === 0) return null;
  const sorted = [...bands].sort((a, b) => a.minPercent - b.minPercent);
  let label: string | null = null;
  for (const band of sorted) {
    if (percent >= band.minPercent - 0.001) label = band.labelAr;
  }
  return label;
}

export interface ComponentGradeInput {
  componentId: string;
  score: number | null;
  isAbsent: boolean;
}

export interface SubjectResult {
  total: number;
  maxTotal: number;
  percent: number | null;
  band: string | null;
  /** null while incomplete — never read a partial subject as pass/fail. */
  passed: boolean | null;
  complete: boolean;
  missingComponents: string[];
}

export function subjectMaxTotal(components: PolicyComponentInput[]): number {
  return round2(components.reduce((sum, c) => sum + c.maxScore * c.weight, 0));
}

/**
 * One subject result from its component grades.
 * `curriculum` carries the grade-curriculum pass mark/maximum when set;
 * it overrides the policy pass percent for this subject only.
 */
export function computeSubjectResult(
  components: PolicyComponentInput[],
  grades: ComponentGradeInput[],
  policy: { passPercent: number; bands: PolicyBandInput[] },
  curriculum?: { passMark?: number | null; maxScore?: number | null },
): SubjectResult {
  const byComponent = new Map(grades.map((g) => [g.componentId, g]));
  const missingComponents: string[] = [];
  let total = 0;

  for (const component of components) {
    const grade = component.id ? byComponent.get(component.id) : undefined;
    if (!grade || (grade.score === null && !grade.isAbsent)) {
      missingComponents.push(component.nameAr?.trim() || component.name);
      continue;
    }
    total += (grade.isAbsent ? 0 : (grade.score ?? 0)) * component.weight;
  }

  const maxTotal = subjectMaxTotal(components);
  const complete = missingComponents.length === 0 && components.length > 0;
  const percent = maxTotal > 0 ? round2((total / maxTotal) * 100) : null;

  let passed: boolean | null = null;
  if (complete && percent !== null) {
    if (curriculum?.passMark != null && curriculum?.maxScore != null && curriculum.maxScore > 0) {
      passed = percent >= (curriculum.passMark / curriculum.maxScore) * 100 - 0.001;
    } else if (curriculum?.passMark != null) {
      passed = total >= curriculum.passMark - 0.001;
    } else {
      passed = percent >= policy.passPercent - 0.001;
    }
  }

  return {
    total: round2(total),
    maxTotal,
    percent,
    band: complete ? bandForPercent(policy.bands, percent) : null,
    passed,
    complete,
    missingComponents,
  };
}

export type StudentResultStatus = 'pass' | 'second_round' | 'fail' | 'incomplete';

export interface StudentSubjectForTotal {
  name: string;
  nameAr?: string | null;
  countsInTotal: boolean;
  result: SubjectResult;
}

export interface StudentResult {
  total: number;
  maxTotal: number;
  percent: number | null;
  band: string | null;
  status: StudentResultStatus;
  failedSubjects: string[];
  incompleteSubjects: string[];
}

/**
 * Term result for one student. Only داخل المجموع subjects enter the
 * total; خارج المجموع subjects still decide pass/second-round/fail.
 */
export function computeStudentResult(
  subjects: StudentSubjectForTotal[],
  policy: { passPercent: number; secondRoundMaxFailed: number; bands: PolicyBandInput[] },
): StudentResult {
  let total = 0;
  let maxTotal = 0;
  const failedSubjects: string[] = [];
  const incompleteSubjects: string[] = [];

  for (const subject of subjects) {
    const label = subject.nameAr?.trim() || subject.name;
    if (subject.countsInTotal) {
      total += subject.result.total;
      maxTotal += subject.result.maxTotal;
    }
    if (!subject.result.complete) incompleteSubjects.push(label);
    else if (subject.result.passed === false) failedSubjects.push(label);
  }

  const percent = maxTotal > 0 ? round2((total / maxTotal) * 100) : null;
  let status: StudentResultStatus;
  if (subjects.length === 0 || incompleteSubjects.length > 0) {
    status = 'incomplete';
  } else if (failedSubjects.length === 0) {
    status = 'pass';
  } else if (failedSubjects.length <= policy.secondRoundMaxFailed) {
    status = 'second_round';
  } else {
    status = 'fail';
  }

  return {
    total: round2(total),
    maxTotal: round2(maxTotal),
    percent,
    band: status === 'incomplete' ? null : bandForPercent(policy.bands, percent),
    status,
    failedSubjects,
    incompleteSubjects,
  };
}

/**
 * Competition ranking (1, 2, 2, 4) by percent descending. Entries with
 * a null percent (incomplete) are not ranked. Returns rank per index.
 */
export function rankByPercent(percents: Array<number | null>): Array<number | null> {
  const ranked = percents
    .map((percent, index) => ({ percent, index }))
    .filter((entry): entry is { percent: number; index: number } => entry.percent !== null)
    .sort((a, b) => b.percent - a.percent);

  const ranks: Array<number | null> = percents.map(() => null);
  let previousPercent: number | null = null;
  let previousRank = 0;
  ranked.forEach((entry, position) => {
    const rank =
      previousPercent !== null && Math.abs(entry.percent - previousPercent) < 0.001
        ? previousRank
        : position + 1;
    ranks[entry.index] = rank;
    previousPercent = entry.percent;
    previousRank = rank;
  });
  return ranks;
}

export interface GraceOutcome {
  applied: number;
  finalScore: number;
}

/**
 * رأفة: raise a score that sits below the pass mark by at most
 * graceMax exactly to the pass mark. Anything else is untouched, and
 * the result never exceeds the component maximum.
 */
export function applyGrace(
  score: number,
  maxScore: number,
  passPercent: number,
  graceMax: number,
): GraceOutcome {
  const passMark = round2((maxScore * passPercent) / 100);
  if (graceMax <= 0 || score >= passMark - 0.001) {
    return { applied: 0, finalScore: round2(score) };
  }
  const gap = round2(passMark - score);
  if (gap > graceMax + 0.001) {
    return { applied: 0, finalScore: round2(score) };
  }
  const finalScore = Math.min(round2(passMark), maxScore);
  return { applied: round2(finalScore - score), finalScore };
}

export type ControlEntryStatus = 'pending' | 'matched' | 'mismatch' | 'resolved' | 'finalized';

/** Double-entry state: both entries equal = matched, differing = mismatch. */
export function controlEntryStatus(entry: {
  firstScore: number | null;
  secondScore: number | null;
  resolvedScore: number | null;
  finalized?: boolean;
}): ControlEntryStatus {
  if (entry.finalized) return 'finalized';
  if (entry.resolvedScore !== null) return 'resolved';
  if (entry.firstScore === null || entry.secondScore === null) return 'pending';
  return Math.abs(entry.firstScore - entry.secondScore) < 0.001 ? 'matched' : 'mismatch';
}

/** The agreed score of a control entry, or null while undecided. */
export function controlAgreedScore(entry: {
  firstScore: number | null;
  secondScore: number | null;
  resolvedScore: number | null;
}): number | null {
  if (entry.resolvedScore !== null) return entry.resolvedScore;
  if (
    entry.firstScore !== null &&
    entry.secondScore !== null &&
    Math.abs(entry.firstScore - entry.secondScore) < 0.001
  ) {
    return entry.firstScore;
  }
  return null;
}

/**
 * Homework flow: the component score is the average percent across the
 * component's graded homework, scaled to the component maximum.
 * Ungraded or mark-less homework never counts as zero.
 */
export function homeworkComponentScore(
  graded: Array<{ marksObtained: number; totalMarks: number }>,
  componentMaxScore: number,
): number | null {
  const usable = graded.filter((g) => g.totalMarks > 0);
  if (usable.length === 0) return null;
  const averageRatio =
    usable.reduce((sum, g) => sum + g.marksObtained / g.totalMarks, 0) / usable.length;
  return round2(Math.min(averageRatio, 1) * componentMaxScore);
}

/** Exam flow: scale a raw exam score onto the component maximum. */
export function examComponentScore(
  score: number,
  examTotalMarks: number,
  componentMaxScore: number,
): number {
  if (examTotalMarks <= 0) return round2(score);
  return round2(Math.min(score / examTotalMarks, 1) * componentMaxScore);
}

export interface ComponentStats {
  componentId: string;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  passRatePercent: number | null;
  missingCount: number;
  absentCount: number;
}

/**
 * Matrix statistics for one component. Average/highest/lowest cover
 * scored students only; pass rate covers everyone recorded (scored or
 * absent) against the policy pass percent of the component maximum.
 */
export function componentStats(
  component: PolicyComponentInput & { id: string },
  grades: ComponentGradeInput[],
  studentsCount: number,
  passPercent: number,
): ComponentStats {
  const mine = grades.filter((g) => g.componentId === component.id);
  const scored = mine.filter((g) => !g.isAbsent && g.score !== null).map((g) => g.score as number);
  const absentCount = mine.filter((g) => g.isAbsent).length;
  const recorded = scored.length + absentCount;
  const passMark = (component.maxScore * passPercent) / 100;
  const passed = scored.filter((score) => score >= passMark - 0.001).length;

  return {
    componentId: component.id,
    average: scored.length
      ? round2(scored.reduce((sum, score) => sum + score, 0) / scored.length)
      : null,
    highest: scored.length ? round2(Math.max(...scored)) : null,
    lowest: scored.length ? round2(Math.min(...scored)) : null,
    passRatePercent: recorded ? round2((passed / recorded) * 100) : null,
    missingCount: Math.max(studentsCount - recorded, 0),
    absentCount,
  };
}
