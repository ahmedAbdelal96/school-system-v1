import {
  applyGrace,
  bandForPercent,
  componentStats,
  computeStudentResult,
  computeSubjectResult,
  controlAgreedScore,
  controlEntryStatus,
  examComponentScore,
  homeworkComponentScore,
  rankByPercent,
  validatePolicyInput,
} from './assessment-calc';

/**
 * Pure assessment arithmetic: policy validation, weighted subject
 * totals, داخل/خارج المجموع, second round, incomplete-is-not-fail,
 * ranking ties, grace (رأفة), control double entry, and exam/homework
 * flow scaling. Database behaviour lives in the integration spec.
 */

const bands = [
  { labelAr: 'ممتاز', minPercent: 85, maxPercent: 100 },
  { labelAr: 'جيد جدًا', minPercent: 75, maxPercent: 85 },
  { labelAr: 'جيد', minPercent: 65, maxPercent: 75 },
  { labelAr: 'مقبول', minPercent: 50, maxPercent: 65 },
  { labelAr: 'راسب', minPercent: 0, maxPercent: 50 },
];

const components = [
  { id: 'c1', name: 'Coursework', nameAr: 'أعمال السنة', maxScore: 40, weight: 1 },
  { id: 'c2', name: 'Exam', nameAr: 'امتحان الترم', maxScore: 60, weight: 1 },
];

const policy = { passPercent: 50, secondRoundMaxFailed: 2, bands };

describe('validatePolicyInput', () => {
  it('accepts a sound Egypt-style policy', () => {
    expect(
      validatePolicyInput({ passPercent: 50, secondRoundMaxFailed: 2, components, bands }),
    ).toEqual([]);
  });

  it('rejects overlapping bands with an Arabic message', () => {
    const errors = validatePolicyInput({
      passPercent: 50,
      secondRoundMaxFailed: 2,
      components,
      bands: [
        { labelAr: 'ممتاز', minPercent: 80, maxPercent: 100 },
        { labelAr: 'جيد', minPercent: 0, maxPercent: 85 },
      ],
    });
    expect(errors.some((e) => e.includes('متداخلان'))).toBe(true);
  });

  it('rejects bands that do not cover 0..100', () => {
    const errors = validatePolicyInput({
      passPercent: 50,
      secondRoundMaxFailed: 2,
      components,
      bands: [{ labelAr: 'ناجح', minPercent: 50, maxPercent: 100 }],
    });
    expect(errors.some((e) => e.includes('تبدأ من صفر'))).toBe(true);
  });

  it('accepts 84.99-style band ceilings without a coverage error', () => {
    const errors = validatePolicyInput({
      passPercent: 50,
      secondRoundMaxFailed: 1,
      components,
      bands: [
        { labelAr: 'ممتاز', minPercent: 85, maxPercent: 100 },
        { labelAr: 'جيد', minPercent: 50, maxPercent: 84.99 },
        { labelAr: 'راسب', minPercent: 0, maxPercent: 49.99 },
      ],
    });
    expect(errors).toEqual([]);
  });

  it('rejects empty components, bad weights and bad pass percent', () => {
    expect(
      validatePolicyInput({ passPercent: 0, secondRoundMaxFailed: -1, components: [], bands })
        .length,
    ).toBeGreaterThanOrEqual(3);
    const errors = validatePolicyInput({
      passPercent: 50,
      secondRoundMaxFailed: 2,
      components: [{ name: 'X', nameAr: 'س', maxScore: 0, weight: 0 }],
      bands,
    });
    expect(errors.some((e) => e.includes('الدرجة العظمى'))).toBe(true);
    expect(errors.some((e) => e.includes('وزن'))).toBe(true);
  });
});

describe('computeSubjectResult', () => {
  it('sums weighted components (أعمال سنة + امتحان = 100)', () => {
    const result = computeSubjectResult(
      components,
      [
        { componentId: 'c1', score: 35, isAbsent: false },
        { componentId: 'c2', score: 50, isAbsent: false },
      ],
      policy,
    );
    expect(result).toMatchObject({
      total: 85,
      maxTotal: 100,
      percent: 85,
      band: 'ممتاز',
      passed: true,
      complete: true,
      missingComponents: [],
    });
  });

  it('applies weight as a multiplier on score and maximum', () => {
    const weighted = [
      { id: 'c1', name: 'Quiz', nameAr: 'اختبار قصير', maxScore: 20, weight: 2 },
      { id: 'c2', name: 'Exam', nameAr: 'امتحان', maxScore: 60, weight: 1 },
    ];
    const result = computeSubjectResult(
      weighted,
      [
        { componentId: 'c1', score: 15, isAbsent: false },
        { componentId: 'c2', score: 40, isAbsent: false },
      ],
      policy,
    );
    expect(result.total).toBe(70);
    expect(result.maxTotal).toBe(100);
    expect(result.percent).toBe(70);
  });

  it('missing component is incomplete, never zero or fail', () => {
    const result = computeSubjectResult(
      components,
      [{ componentId: 'c1', score: 40, isAbsent: false }],
      policy,
    );
    expect(result.complete).toBe(false);
    expect(result.passed).toBeNull();
    expect(result.band).toBeNull();
    expect(result.missingComponents).toEqual(['امتحان الترم']);
  });

  it('absent is recorded zero, not missing', () => {
    const result = computeSubjectResult(
      components,
      [
        { componentId: 'c1', score: 30, isAbsent: false },
        { componentId: 'c2', score: null, isAbsent: true },
      ],
      policy,
    );
    expect(result.complete).toBe(true);
    expect(result.total).toBe(30);
    expect(result.passed).toBe(false);
  });

  it('curriculum pass mark overrides policy percent (دين 70%)', () => {
    const grades = [
      { componentId: 'c1', score: 26, isAbsent: false },
      { componentId: 'c2', score: 39, isAbsent: false },
    ];
    expect(computeSubjectResult(components, grades, policy).passed).toBe(true); // 65%
    expect(
      computeSubjectResult(components, grades, policy, { passMark: 70, maxScore: 100 }).passed,
    ).toBe(false);
  });
});

describe('computeStudentResult', () => {
  const subject = (
    nameAr: string,
    countsInTotal: boolean,
    total: number,
    passed: boolean | null,
    complete = true,
  ) => ({
    name: nameAr,
    nameAr,
    countsInTotal,
    result: {
      total,
      maxTotal: 100,
      percent: total,
      band: null,
      passed,
      complete,
      missingComponents: complete ? [] : ['امتحان الترم'],
    },
  });

  it('خارج المجموع passes/fails but never enters the total', () => {
    const result = computeStudentResult(
      [subject('رياضيات', true, 80, true), subject('دين', false, 90, true)],
      policy,
    );
    expect(result.total).toBe(80);
    expect(result.maxTotal).toBe(100);
    expect(result.status).toBe('pass');
  });

  it('failed خارج المجموع still sends the student to second round', () => {
    const result = computeStudentResult(
      [subject('رياضيات', true, 80, true), subject('دين', false, 40, false)],
      policy,
    );
    expect(result.status).toBe('second_round');
    expect(result.failedSubjects).toEqual(['دين']);
    expect(result.percent).toBe(80);
  });

  it('second round up to the policy allowance, fail beyond it', () => {
    const two = computeStudentResult(
      [subject('أ', true, 40, false), subject('ب', true, 40, false), subject('ج', true, 90, true)],
      policy,
    );
    expect(two.status).toBe('second_round');
    const three = computeStudentResult(
      [subject('أ', true, 40, false), subject('ب', true, 40, false), subject('ج', true, 40, false)],
      policy,
    );
    expect(three.status).toBe('fail');
  });

  it('incomplete beats fail: unrecorded is not رسوب', () => {
    const result = computeStudentResult(
      [subject('أ', true, 40, false), subject('ب', true, 0, null, false)],
      policy,
    );
    expect(result.status).toBe('incomplete');
    expect(result.band).toBeNull();
  });
});

describe('rankByPercent', () => {
  it('competition ranking with ties, incomplete unranked', () => {
    expect(rankByPercent([90, 85, 85, 70, null])).toEqual([1, 2, 2, 4, null]);
  });
});

describe('bandForPercent', () => {
  it('picks the band whose floor the percent reaches', () => {
    expect(bandForPercent(bands, 85)).toBe('ممتاز');
    expect(bandForPercent(bands, 84.99)).toBe('جيد جدًا');
    expect(bandForPercent(bands, 0)).toBe('راسب');
    expect(bandForPercent(bands, null)).toBeNull();
  });
});

describe('applyGrace (رأفة)', () => {
  it('raises a near-miss exactly to the pass mark', () => {
    expect(applyGrace(48, 100, 50, 3)).toEqual({ applied: 2, finalScore: 50 });
    expect(applyGrace(29, 60, 50, 2)).toEqual({ applied: 1, finalScore: 30 });
  });

  it('does nothing beyond graceMax or above the pass mark', () => {
    expect(applyGrace(45, 100, 50, 3)).toEqual({ applied: 0, finalScore: 45 });
    expect(applyGrace(60, 100, 50, 3)).toEqual({ applied: 0, finalScore: 60 });
    expect(applyGrace(49, 100, 50, 0)).toEqual({ applied: 0, finalScore: 49 });
  });

  it('never exceeds the component maximum', () => {
    expect(applyGrace(99, 100, 100, 5)).toEqual({ applied: 1, finalScore: 100 });
  });
});

describe('control double entry', () => {
  it('derives pending/matched/mismatch/resolved', () => {
    expect(controlEntryStatus({ firstScore: 40, secondScore: null, resolvedScore: null })).toBe(
      'pending',
    );
    expect(controlEntryStatus({ firstScore: 40, secondScore: 40, resolvedScore: null })).toBe(
      'matched',
    );
    expect(controlEntryStatus({ firstScore: 40, secondScore: 41, resolvedScore: null })).toBe(
      'mismatch',
    );
    expect(controlEntryStatus({ firstScore: 40, secondScore: 41, resolvedScore: 40.5 })).toBe(
      'resolved',
    );
  });

  it('agreed score only when matched or resolved', () => {
    expect(controlAgreedScore({ firstScore: 40, secondScore: 41, resolvedScore: null })).toBeNull();
    expect(controlAgreedScore({ firstScore: 40, secondScore: 40, resolvedScore: null })).toBe(40);
    expect(controlAgreedScore({ firstScore: 40, secondScore: 41, resolvedScore: 41 })).toBe(41);
  });
});

describe('exam/homework flow scaling', () => {
  it('scales an exam score onto the component maximum', () => {
    expect(examComponentScore(30, 40, 60)).toBe(45);
    expect(examComponentScore(60, 60, 60)).toBe(60);
  });

  it('homework component is the average percent, ungraded never zero', () => {
    expect(
      homeworkComponentScore(
        [
          { marksObtained: 8, totalMarks: 10 },
          { marksObtained: 15, totalMarks: 20 },
        ],
        40,
      ),
    ).toBe(31);
    expect(homeworkComponentScore([], 40)).toBeNull();
    expect(homeworkComponentScore([{ marksObtained: 5, totalMarks: 0 }], 40)).toBeNull();
  });
});

describe('componentStats', () => {
  it('averages scored only, counts missing and absent honestly', () => {
    const stats = componentStats(
      { id: 'c2', name: 'Exam', nameAr: 'امتحان', maxScore: 60, weight: 1 },
      [
        { componentId: 'c2', score: 60, isAbsent: false },
        { componentId: 'c2', score: 30, isAbsent: false },
        { componentId: 'c2', score: null, isAbsent: true },
      ],
      5,
      50,
    );
    expect(stats).toEqual({
      componentId: 'c2',
      average: 45,
      highest: 60,
      lowest: 30,
      passRatePercent: 66.67,
      missingCount: 2,
      absentCount: 1,
    });
  });
});
