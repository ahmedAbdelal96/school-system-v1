import {
  pickMyLesson,
  TimetableSubstitutionService,
  type MyLessonCandidate,
} from './timetable-substitution.service';
import { TimetableValidationService } from './timetable-validation.service';

const lesson = (overrides: Partial<MyLessonCandidate> = {}): MyLessonCandidate => ({
  id: 'lesson-1',
  classId: 'class-1',
  subjectId: 'subject-1',
  className: '1A',
  classNameAr: '١/أ',
  subjectName: 'Math',
  subjectNameAr: 'رياضيات',
  periodNumber: 1,
  startTime: '08:00',
  endTime: '08:45',
  isSubstitution: false,
  ...overrides,
});

describe('pickMyLesson', () => {
  const lessons = [
    lesson({ id: 'l2', startTime: '09:00', endTime: '09:45', periodNumber: 2 }),
    lesson({ id: 'l1', startTime: '08:00', endTime: '08:45', periodNumber: 1 }),
    lesson({ id: 'l3', startTime: '10:00', endTime: '10:45', periodNumber: 3 }),
  ];

  it('picks the lesson in progress', () => {
    expect(pickMyLesson(lessons, '09:10')).toEqual({
      lesson: expect.objectContaining({ id: 'l2' }),
      relation: 'current',
    });
  });

  it('picks the next lesson before school / between lessons', () => {
    expect(pickMyLesson(lessons, '07:30')?.relation).toBe('next');
    expect(pickMyLesson(lessons, '08:50')).toEqual({
      lesson: expect.objectContaining({ id: 'l2' }),
      relation: 'next',
    });
  });

  it('falls back to the last lesson today after school', () => {
    expect(pickMyLesson(lessons, '12:00')).toEqual({
      lesson: expect.objectContaining({ id: 'l3' }),
      relation: 'previous',
    });
  });

  it('returns null with no lessons', () => {
    expect(pickMyLesson([], '09:00')).toBeNull();
  });
});

describe('TimetableSubstitutionService.getMyLessonContext', () => {
  const row = (overrides: Record<string, unknown> = {}) => ({
    id: 'lesson-1',
    classId: 'class-1',
    subjectId: 'subject-1',
    teacherId: 'teacher-1',
    periodNumber: 2,
    startTime: new Date('1970-01-01T09:00:00.000Z'),
    endTime: new Date('1970-01-01T09:45:00.000Z'),
    classes: { id: 'class-1', name: '1A', nameAr: '١/أ' },
    subjects: { id: 'subject-1', name: 'Math', nameAr: 'رياضيات' },
    substitutions: [],
    ...overrides,
  });

  const createService = (rows: unknown[]) => {
    const prismaMock: any = {
      timetables: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    const validation = new TimetableValidationService(prismaMock, {} as any);
    const service = new TimetableSubstitutionService(
      prismaMock,
      {} as any,
      {} as any,
      validation,
      {} as any,
    );
    return { service, prismaMock };
  };

  it('scopes to the school and includes dated covers where I am the substitute', async () => {
    const { service, prismaMock } = createService([
      row({
        id: 'cover-lesson',
        teacherId: 'absent-teacher',
        substitutions: [{ substituteTeacherId: 'teacher-1' }],
      }),
    ]);

    // 2026-12-30 is a Wednesday.
    const result = await service.getMyLessonContext('school-1', 'teacher-1', '2026-12-30', '09:10');

    const where = prismaMock.timetables.findMany.mock.calls[0][0].where;
    expect(where.schoolId).toBe('school-1');
    expect(where.dayOfWeek).toBe('Wednesday');
    expect(JSON.stringify(where)).toContain('substituteTeacherId');
    expect(result.relation).toBe('current');
    expect(result.lesson).toMatchObject({ id: 'cover-lesson', isSubstitution: true, classId: 'class-1' });
  });

  it('excludes my lesson when a colleague covers it that day', async () => {
    const { service } = createService([
      row({ substitutions: [{ substituteTeacherId: 'colleague-1' }] }),
    ]);

    const result = await service.getMyLessonContext('school-1', 'teacher-1', '2026-12-30', '09:10');

    expect(result.lesson).toBeNull();
    expect(result.lessonsToday).toEqual([]);
  });
});
