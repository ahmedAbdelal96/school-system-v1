import { buildSeedAcademicCalendar, parseSeedReferenceDate } from './shared';

describe('Egypt seed academic calendar', () => {
  it('uses a controllable reference date and keeps the current year effective', () => {
    const referenceDate = parseSeedReferenceDate('2026-11-16');
    const calendar = buildSeedAcademicCalendar(referenceDate);

    expect(calendar.current.status).toBe('active');
    expect(calendar.current.startDate.getTime()).toBeLessThan(referenceDate.getTime());
    expect(calendar.current.endDate.getTime()).toBeGreaterThan(referenceDate.getTime());
    expect(calendar.future.status).toBe('draft');
    expect(calendar.terms.map((term) => term.status)).toEqual(['closed', 'active', 'draft']);
    expect(calendar.terms[1].startDate.getTime()).toBeLessThan(referenceDate.getTime());
    expect(calendar.terms[1].endDate.getTime()).toBeGreaterThan(referenceDate.getTime());
  });
});
