import {
  countDecisions,
  decidePromotion,
  exceptionToDecision,
  isLastGrade,
  nextGrade,
  sectionSuffix,
  sortGrades,
  validateException,
} from './promotion-calc';

describe('promotion-calc (حساب الترحيل)', () => {
  const grades = [
    { id: 'g6', displayOrder: 6, createdAt: new Date('2026-01-01') },
    { id: 'g5', displayOrder: 5, createdAt: new Date('2026-01-01') },
    { id: 'g7', displayOrder: 7, createdAt: new Date('2026-01-01') },
  ];

  it('orders grades by displayOrder and finds the next grade', () => {
    expect(sortGrades(grades).map((g) => g.id)).toEqual(['g5', 'g6', 'g7']);
    expect(nextGrade(grades, 'g5')?.id).toBe('g6');
    expect(nextGrade(grades, 'g7')).toBeNull();
    expect(nextGrade(grades, 'unknown')).toBeNull();
    expect(isLastGrade(grades, 'g7')).toBe(true);
    expect(isLastGrade(grades, 'g5')).toBe(false);
  });

  it('maps published results to decisions; last grade pass graduates', () => {
    expect(decidePromotion('pass', true)).toBe('promoted');
    expect(decidePromotion('pass', false)).toBe('graduated');
    expect(decidePromotion('second_round', true)).toBe('secondRound');
    expect(decidePromotion('second_round', false)).toBe('secondRound');
    expect(decidePromotion('fail', true)).toBe('repeat');
    expect(decidePromotion('fail', false)).toBe('repeat');
  });

  it('incomplete or missing result is never a fail', () => {
    expect(decidePromotion('incomplete', true)).toBe('incomplete');
    expect(decidePromotion(null, true)).toBe('incomplete');
    expect(decidePromotion(undefined, false)).toBe('incomplete');
    expect(decidePromotion('something-else', true)).toBe('incomplete');
  });

  it('validates exceptions in Arabic: reason required, no promote past last grade', () => {
    expect(validateException('promote', true, 'قرار مجلس إدارة')).toBeNull();
    expect(validateException('promote', false, 'قرار مجلس إدارة')).toContain('تخرج');
    expect(validateException('repeat', true, '  ')).toContain('سببًا');
    expect(validateException('graduate', false, 'إنهاء دراسة')).toBeNull();
    expect(exceptionToDecision('promote')).toBe('promoted');
    expect(exceptionToDecision('graduate')).toBe('graduated');
  });

  it('counts decisions with total', () => {
    expect(
      countDecisions(['promoted', 'promoted', 'repeat', 'incomplete', 'graduated', 'secondRound']),
    ).toEqual({ promoted: 2, secondRound: 1, repeat: 1, graduated: 1, incomplete: 1, total: 6 });
  });

  it('extracts section suffixes for keeping the same شعبة', () => {
    expect(sectionSuffix('الصف الخامس / أ')).toBe('أ');
    expect(sectionSuffix('5/A')).toBe('A');
    expect(sectionSuffix('خامس ابتدائي - ب')).toBe('ب');
    expect(sectionSuffix('الصف الخامس')).toBeNull();
    expect(sectionSuffix('')).toBeNull();
    expect(sectionSuffix(null)).toBeNull();
  });
});
