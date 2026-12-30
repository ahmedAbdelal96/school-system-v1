import {
  TimetableConflictService,
  scopesOverlap,
  slotsConflict,
} from './timetable-conflict.service';
import { TimetableValidationService } from './timetable-validation.service';
import { TimetableRepository } from '../repositories/timetable.repository';
import { rankCandidates } from './timetable-substitution.service';

const validation = new TimetableValidationService({} as never, {} as never);
const overlap = (s1: string, e1: string, s2: string, e2: string) =>
  validation.timeRangesOverlap(s1, e1, s2, e2);

describe('scopesOverlap (term/year wildcard)', () => {
  it('null scope overlaps everything, in both directions', () => {
    expect(scopesOverlap(null, 'term-1')).toBe(true);
    expect(scopesOverlap('term-1', null)).toBe(true);
    expect(scopesOverlap(undefined, undefined)).toBe(true);
  });

  it('same scope overlaps, different non-null scopes are disjoint', () => {
    expect(scopesOverlap('term-1', 'term-1')).toBe(true);
    expect(scopesOverlap('term-1', 'term-2')).toBe(false);
  });
});

describe('slotsConflict', () => {
  const base = {
    index: 0,
    classId: 'class-1',
    teacherId: 'teacher-1',
    location: 'Room 101',
    dayOfWeek: 'Monday',
    startTime: '08:00',
    endTime: '08:45',
    academicYearId: 'year-1',
    termId: 'term-1',
  };

  it('no-term entry conflicts with term entry for class, teacher and room', () => {
    const noTerm = { ...base, index: 1, termId: null };
    expect(slotsConflict(base, noTerm, overlap)).toEqual(['class', 'teacher', 'room']);
    expect(slotsConflict(noTerm, base, overlap)).toEqual(['class', 'teacher', 'room']);
  });

  it('different terms do not conflict', () => {
    expect(slotsConflict(base, { ...base, index: 1, termId: 'term-2' }, overlap)).toEqual([]);
  });

  it('adjacent sessions and different days do not conflict', () => {
    expect(
      slotsConflict(base, { ...base, index: 1, startTime: '08:45', endTime: '09:30' }, overlap),
    ).toEqual([]);
    expect(slotsConflict(base, { ...base, index: 1, dayOfWeek: 'Tuesday' }, overlap)).toEqual([]);
  });

  it('room match is case-insensitive and teacher match needs a teacher', () => {
    const other = {
      ...base,
      index: 1,
      classId: 'class-2',
      teacherId: null,
      location: 'room 101',
    };
    expect(slotsConflict({ ...base, teacherId: null }, other, overlap)).toEqual(['room']);
  });
});

describe('TimetableConflictService.checkInternalBulkConflicts', () => {
  const service = new TimetableConflictService({} as never, validation);
  const entry = (index: number, patch: Record<string, unknown> = {}) => ({
    index,
    classId: `class-${index}`,
    teacherId: `teacher-${index}`,
    location: `Room ${index}`,
    dayOfWeek: 'Monday',
    startTime: '08:00',
    endTime: '08:45',
    academicYearId: 'year-1',
    termId: 'term-1',
    ...patch,
  });

  it('rejects the later of two entries double-booking a class inside the batch', () => {
    const rejected = service.checkInternalBulkConflicts([
      entry(0, { classId: 'class-a' }),
      entry(1, { classId: 'class-a', termId: null }),
      entry(2),
    ]);
    expect([...rejected.keys()]).toEqual([1]);
    expect(rejected.get(1)).toContain('class conflict within batch');
  });

  it('rejects internal teacher and room double-booking', () => {
    const rejected = service.checkInternalBulkConflicts([
      entry(0),
      entry(1, { teacherId: 'teacher-0' }),
      entry(2, { location: 'room 0' }),
    ]);
    expect([...rejected.keys()].sort()).toEqual([1, 2]);
  });

  it('accepts the same slot in different terms', () => {
    const rejected = service.checkInternalBulkConflicts([
      entry(0, { classId: 'class-a', teacherId: 'teacher-a', location: 'Room A' }),
      entry(1, {
        classId: 'class-a',
        teacherId: 'teacher-a',
        location: 'Room A',
        termId: 'term-2',
      }),
    ]);
    expect(rejected.size).toBe(0);
  });

  it('a rejected entry does not block later entries', () => {
    const rejected = service.checkInternalBulkConflicts([
      entry(0, { classId: 'class-a' }),
      entry(1, { classId: 'class-a' }),
      entry(2, { classId: 'class-b', teacherId: 'teacher-1', location: 'Room 1' }),
    ]);
    expect([...rejected.keys()]).toEqual([1]);
  });
});

describe('TimetableRepository.findPotentialConflicts scope filters', () => {
  const findMany = jest.fn().mockResolvedValue([]);
  const repository = new TimetableRepository({
    timetables: { findMany },
  } as never);

  beforeEach(() => findMany.mockClear());

  it('term candidate matches term entries and no-term entries', async () => {
    await repository.findPotentialConflicts('school-1', 'Monday', {
      classId: 'class-1',
      academicYearId: 'year-1',
      termId: 'term-1',
    });
    const where = findMany.mock.calls[0][0].where;
    expect(where.AND).toContainEqual({
      OR: [{ termId: 'term-1' }, { termId: null }],
    });
    expect(where.AND).toContainEqual({
      OR: [{ academicYearId: 'year-1' }, { academicYearId: null }],
    });
    expect(where.termId).toBeUndefined();
  });

  it('no-term candidate is not term-filtered at all (conflicts with every term)', async () => {
    await repository.findPotentialConflicts('school-1', 'Monday', {
      teacherId: 'teacher-1',
      academicYearId: 'year-1',
    });
    const where = findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain('termId');
  });
});

describe('rankCandidates', () => {
  const candidate = (patch: Record<string, unknown>) => ({
    teacherId: 't',
    fullName: 'Teacher',
    nameAr: null,
    qualifiedForSubject: false,
    qualificationLevel: null,
    yearsOfExperience: null,
    weeklyPeriods: 10,
    substitutionsOnDate: 0,
    ...patch,
  });

  it('qualified first, then lightest load, then fewest covers, then name', () => {
    const ranked = rankCandidates([
      candidate({ teacherId: 'busy-qualified', qualifiedForSubject: true, weeklyPeriods: 20 }),
      candidate({ teacherId: 'light-unqualified', weeklyPeriods: 2 }),
      candidate({ teacherId: 'light-qualified', qualifiedForSubject: true, weeklyPeriods: 5 }),
      candidate({
        teacherId: 'light-qualified-covering',
        qualifiedForSubject: true,
        weeklyPeriods: 5,
        substitutionsOnDate: 1,
      }),
    ] as never);
    expect(ranked.map((c) => c.teacherId)).toEqual([
      'light-qualified',
      'light-qualified-covering',
      'busy-qualified',
      'light-unqualified',
    ]);
  });
});

describe('substitution date validation', () => {
  it('occurrences only on the session weekday inside the range', () => {
    // 2027-01-04 is a Monday.
    const occurrences = validation.substitutionOccurrences(
      'Monday',
      validation.parseDateOnly('2027-01-04'),
      validation.parseDateOnly('2027-01-18'),
    );
    expect(occurrences.map((d) => validation.formatDateOnly(d))).toEqual([
      '2027-01-04',
      '2027-01-11',
      '2027-01-18',
    ]);
  });

  it('rejects a date that is not the session weekday', () => {
    expect(() =>
      validation.substitutionOccurrences(
        'Monday',
        validation.parseDateOnly('2027-01-05'),
        validation.parseDateOnly('2027-01-05'),
      ),
    ).toThrow(/No Monday session/);
  });

  it('rejects inverted ranges and invalid calendar dates', () => {
    expect(() =>
      validation.substitutionOccurrences(
        'Monday',
        validation.parseDateOnly('2027-01-11'),
        validation.parseDateOnly('2027-01-04'),
      ),
    ).toThrow(/endDate/);
    expect(() => validation.parseDateOnly('2027-02-30')).toThrow(/valid calendar date/);
    expect(() => validation.parseDateOnly('04-01-2027')).toThrow(/YYYY-MM-DD/);
  });
});
