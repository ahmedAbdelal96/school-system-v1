import {
  BusySlot,
  ResolvedGridEntry,
  checkGridConflicts,
  computeCompleteness,
  generateGrid,
} from './timetable-grid';

const entry = (overrides: Partial<ResolvedGridEntry>): ResolvedGridEntry => ({
  dayOfWeek: 'Sunday',
  periodOrder: 1,
  teachingAssignmentId: 'a1',
  subjectId: 'math',
  subjectName: 'رياضيات',
  teacherId: 't1',
  teacherName: 'أستاذ أحمد',
  roomId: null,
  roomName: null,
  startTime: '08:00',
  endTime: '08:45',
  ...overrides,
});

describe('checkGridConflicts (فحص تعارض شامل)', () => {
  it('flags a teacher published in another section at the same time', () => {
    const busy: BusySlot[] = [
      {
        source: 'published',
        dayOfWeek: 'Sunday',
        startTime: '08:00',
        endTime: '08:45',
        classId: 'section-b',
        className: '1/ب',
        teacherId: 't1',
        teacherName: 'أستاذ أحمد',
        subjectName: 'رياضيات',
      },
    ];
    const conflicts = checkGridConflicts('section-a', '1/أ', [entry({})], busy);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe('teacher');
    expect(conflicts[0].severity).toBe('error');
    expect(conflicts[0].message).toContain('1/ب');
  });

  it('flags room clashes against legacy free-text locations', () => {
    const busy: BusySlot[] = [
      {
        source: 'legacy',
        dayOfWeek: 'Sunday',
        startTime: '08:15',
        endTime: '09:00',
        classId: 'section-b',
        className: '2/أ',
        teacherId: 't9',
        location: 'معمل العلوم',
        subjectName: 'علوم',
      },
    ];
    const conflicts = checkGridConflicts(
      'section-a',
      '1/أ',
      [entry({ roomId: 'room-1', roomName: 'معمل العلوم' })],
      busy,
    );
    expect(conflicts.map((c) => c.type)).toEqual(['room']);
  });

  it('treats a dated substitution as a warning naming the date, not a hard error', () => {
    const busy: BusySlot[] = [
      {
        source: 'substitution',
        dayOfWeek: 'Sunday',
        startTime: '08:00',
        endTime: '08:45',
        classId: 'section-b',
        className: '1/ب',
        teacherId: 't1',
        date: '2027-01-03',
      },
    ];
    const conflicts = checkGridConflicts('section-a', '1/أ', [entry({})], busy);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].severity).toBe('warning');
    expect(conflicts[0].message).toContain('2027-01-03');
  });

  it('flags duplicate cells and a teacher twice inside the grid', () => {
    const conflicts = checkGridConflicts(
      'section-a',
      '1/أ',
      [
        entry({}),
        entry({ teachingAssignmentId: 'a2', subjectId: 'arabic', subjectName: 'عربي' }),
        entry({
          periodOrder: 2,
          teachingAssignmentId: 'a3',
          subjectId: 'science',
          subjectName: 'علوم',
          startTime: '08:30',
          endTime: '09:15',
        }),
      ],
      [],
    );
    expect(conflicts.map((c) => c.type).sort()).toEqual(['duplicate-cell', 'teacher', 'teacher']);
  });

  it('adjacent periods do not conflict', () => {
    const busy: BusySlot[] = [
      {
        source: 'published',
        dayOfWeek: 'Sunday',
        startTime: '08:45',
        endTime: '09:30',
        classId: 'section-b',
        className: '1/ب',
        teacherId: 't1',
        subjectName: 'رياضيات',
      },
    ];
    expect(checkGridConflicts('section-a', '1/أ', [entry({})], busy)).toHaveLength(0);
  });
});

describe('computeCompleteness (كاشف اكتمال)', () => {
  it('reports missing, extra, unknown-required and unassigned explicitly', () => {
    const result = computeCompleteness(
      [
        {
          teachingAssignmentId: 'a1',
          subjectId: 'math',
          subjectName: 'رياضيات',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: 5,
          requiredSource: 'curriculum',
          inCurriculum: true,
        },
        {
          teachingAssignmentId: 'a2',
          subjectId: 'arabic',
          subjectName: 'عربي',
          teacherId: 't2',
          teacherName: 'سارة',
          requiredPeriods: 2,
          requiredSource: 'assignment',
          inCurriculum: true,
        },
        {
          teachingAssignmentId: 'a3',
          subjectId: 'art',
          subjectName: 'رسم',
          teacherId: 't3',
          teacherName: 'منى',
          requiredPeriods: null,
          requiredSource: null,
          inCurriculum: false,
        },
        {
          teachingAssignmentId: null,
          subjectId: 'religion',
          subjectName: 'دين',
          teacherId: null,
          teacherName: null,
          requiredPeriods: 2,
          requiredSource: 'curriculum',
          inCurriculum: true,
        },
      ],
      new Map([
        ['a1', 3],
        ['a2', 4],
        ['a3', 1],
      ]),
      new Map(),
    );
    const bySubject = new Map(result.rows.map((r) => [r.subjectId, r]));
    expect(bySubject.get('math')).toMatchObject({ missingPeriods: 2, status: 'missing' });
    expect(bySubject.get('arabic')).toMatchObject({ extraPeriods: 2, status: 'extra' });
    expect(bySubject.get('art')?.status).toBe('unknown-required');
    expect(bySubject.get('religion')?.status).toBe('unassigned');
    expect(result.totals).toMatchObject({ missingPeriods: 4, extraPeriods: 2 });
    expect(result.isComplete).toBe(false);
  });
});

describe('generateGrid (توليد مساعد)', () => {
  const periods = [1, 2, 3, 4].map((order) => ({
    order,
    startTime: `${7 + order}:00`.padStart(5, '0'),
    endTime: `${7 + order}:45`.padStart(5, '0'),
    isBreak: false,
  }));

  it('distributes required periods with no teacher/section conflict and spreads subjects', () => {
    const result = generateGrid({
      workingDays: ['Sunday', 'Monday', 'Tuesday'],
      periods,
      assignments: [
        {
          teachingAssignmentId: 'a1',
          subjectId: 'math',
          subjectName: 'رياضيات',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: 3,
          alreadyScheduled: 0,
        },
        {
          teachingAssignmentId: 'a2',
          subjectId: 'arabic',
          subjectName: 'عربي',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: 2,
          alreadyScheduled: 0,
        },
      ],
      fixedEntries: [],
      busySlots: [
        {
          source: 'published',
          dayOfWeek: 'Sunday',
          startTime: '08:00',
          endTime: '08:45',
          classId: 'other',
          className: '1/ب',
          teacherId: 't1',
          subjectName: 'رياضيات',
        },
      ],
      teacherLoad: new Map([['t1', { committedElsewhere: 1, maxWeeklyPeriods: 24 }]]),
    });
    expect(result.unscheduled).toHaveLength(0);
    expect(result.placements).toHaveLength(5);
    // No two placements share a cell, and none hits the busy Sunday P1.
    const cells = result.placements.map((p) => `${p.dayOfWeek}:${p.periodOrder}`);
    expect(new Set(cells).size).toBe(5);
    expect(cells).not.toContain('Sunday:1');
    // Math spread over the three days.
    const mathDays = result.placements
      .filter((p) => p.teachingAssignmentId === 'a1')
      .map((p) => p.dayOfWeek);
    expect(new Set(mathDays).size).toBe(3);
  });

  it('keeps fixed entries and only fills the missing periods', () => {
    const result = generateGrid({
      workingDays: ['Sunday', 'Monday'],
      periods,
      assignments: [
        {
          teachingAssignmentId: 'a1',
          subjectId: 'math',
          subjectName: 'رياضيات',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: 3,
          alreadyScheduled: 1,
        },
      ],
      fixedEntries: [
        {
          dayOfWeek: 'Sunday',
          periodOrder: 1,
          teachingAssignmentId: 'a1',
          teacherId: 't1',
          startTime: '08:00',
          endTime: '08:45',
        },
      ],
      busySlots: [],
      teacherLoad: new Map([['t1', { committedElsewhere: 0, maxWeeklyPeriods: 24 }]]),
    });
    expect(result.placements).toHaveLength(2);
    expect(result.placements.some((p) => p.dayOfWeek === 'Sunday' && p.periodOrder === 1)).toBe(
      false,
    );
  });

  it('reports unscheduled periods with the teacher-ceiling reason instead of dropping them', () => {
    const result = generateGrid({
      workingDays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      periods,
      assignments: [
        {
          teachingAssignmentId: 'a1',
          subjectId: 'math',
          subjectName: 'رياضيات',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: 5,
          alreadyScheduled: 0,
        },
      ],
      fixedEntries: [],
      busySlots: [],
      teacherLoad: new Map([['t1', { committedElsewhere: 22, maxWeeklyPeriods: 24 }]]),
    });
    expect(result.placements).toHaveLength(2);
    expect(result.unscheduled).toHaveLength(1);
    expect(result.unscheduled[0].missingPeriods).toBe(3);
    expect(result.unscheduled[0].reason).toContain('حد العبء');
  });

  it('reports unknown required periods explicitly', () => {
    const result = generateGrid({
      workingDays: ['Sunday'],
      periods,
      assignments: [
        {
          teachingAssignmentId: 'a1',
          subjectId: 'art',
          subjectName: 'رسم',
          teacherId: 't1',
          teacherName: 'أحمد',
          requiredPeriods: null,
          alreadyScheduled: 0,
        },
      ],
      fixedEntries: [],
      busySlots: [],
      teacherLoad: new Map(),
    });
    expect(result.placements).toHaveLength(0);
    expect(result.unscheduled[0].reason).toContain('لا عدد حصص مطلوب');
  });
});
