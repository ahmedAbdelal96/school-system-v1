import { BadRequestException, ConflictException } from '@nestjs/common';
import { TimetableValidationService } from '../timetables/services/timetable-validation.service';
import { GradeCurriculumService } from './services/grade-curriculum.service';
import { TeachingAssignmentsService } from './services/teaching-assignments.service';

/**
 * Phase 1 unit logic: curriculum copy modes, pass-mark validation,
 * assignment warnings (unqualified / overload / no curriculum),
 * completeness math, and the timetable assignment gate. Real database
 * behaviour is covered by the local PostgreSQL integration spec.
 */

const scopeMock = () => ({
  ensureGradeLevel: jest.fn().mockResolvedValue({ id: 'grade-1', name: 'Grade 1' }),
  ensureAcademicYear: jest.fn().mockResolvedValue({ id: 'year-1', name: '2026' }),
  ensureTerm: jest.fn().mockResolvedValue({ id: 'term-1' }),
  ensureSubject: jest.fn().mockResolvedValue({ id: 'subject-1' }),
  ensureClass: jest.fn().mockResolvedValue({ id: 'class-1', name: '1/A', gradeLevelId: 'grade-1' }),
  maxTeacherWeeklyPeriods: jest.fn().mockResolvedValue(10),
});

describe('GradeCurriculumService', () => {
  const sourceRows = [
    {
      id: 'cur-1',
      subjectId: 'subject-1',
      weeklyPeriods: 5,
      weight: 1,
      maxScore: 100,
      passMark: 50,
      countsInTotal: true,
      isElective: false,
      displayOrder: 0,
      subjects: { name: 'Math', nameAr: 'رياضيات' },
    },
    {
      id: 'cur-2',
      subjectId: 'subject-2',
      weeklyPeriods: 2,
      weight: null,
      maxScore: null,
      passMark: null,
      countsInTotal: false,
      isElective: false,
      displayOrder: 1,
      subjects: { name: 'Religion', nameAr: 'دين' },
    },
  ];

  const makeService = () => {
    const prisma: any = {
      $transaction: jest.fn((cb: any) => cb(prisma)),
      gradeLevelCurriculum: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(sourceRows)
          .mockResolvedValue([{ id: 'target-1', subjectId: 'subject-1' }]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'new-1' }),
        update: jest.fn().mockResolvedValue({ id: 'target-1' }),
      },
    };
    return { prisma, service: new GradeCurriculumService(prisma, scopeMock() as any) };
  };

  const copyDto = {
    sourceGradeLevelId: 'grade-1',
    sourceAcademicYearId: 'year-1',
    targetGradeLevelId: 'grade-2',
    targetAcademicYearId: 'year-1',
  };

  it('copy preview reports conflicts and writes nothing', async () => {
    const { prisma, service } = makeService();
    const result = await service.copy('school-1', { ...copyDto, mode: 'preview' });
    expect(result.wouldCreate).toBe(1);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].subjectId).toBe('subject-1');
    expect(prisma.gradeLevelCurriculum.create).not.toHaveBeenCalled();
    expect(prisma.gradeLevelCurriculum.update).not.toHaveBeenCalled();
  });

  it('copy skip creates missing and skips existing with a report', async () => {
    const { prisma, service } = makeService();
    const result = await service.copy('school-1', { ...copyDto, mode: 'skip' });
    expect(result.created).toEqual(['subject-2']);
    expect(result.skipped.map((s: any) => s.subjectId)).toEqual(['subject-1']);
    expect(prisma.gradeLevelCurriculum.create).toHaveBeenCalledTimes(1);
    expect(prisma.gradeLevelCurriculum.update).not.toHaveBeenCalled();
  });

  it('copy overwrite updates existing rows', async () => {
    const { prisma, service } = makeService();
    const result = await service.copy('school-1', { ...copyDto, mode: 'overwrite' });
    expect(result.created).toEqual(['subject-2']);
    expect(result.overwritten).toEqual(['subject-1']);
    expect(prisma.gradeLevelCurriculum.update).toHaveBeenCalledTimes(1);
  });

  it('create rejects a duplicate subject in the same grade/year', async () => {
    const { prisma, service } = makeService();
    prisma.gradeLevelCurriculum.findFirst.mockResolvedValue({ id: 'cur-1' });
    await expect(
      service.create('school-1', {
        gradeLevelId: 'grade-1',
        academicYearId: 'year-1',
        subjectId: 'subject-1',
        weeklyPeriods: 5,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('create rejects passMark above maxScore', async () => {
    const { service } = makeService();
    await expect(
      service.create('school-1', {
        gradeLevelId: 'grade-1',
        academicYearId: 'year-1',
        subjectId: 'subject-1',
        weeklyPeriods: 5,
        maxScore: 40,
        passMark: 50,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('TeachingAssignmentsService warnings and completeness', () => {
  const curriculumRows = [
    {
      id: 'cur-1',
      gradeLevelId: 'grade-1',
      subjectId: 'subject-1',
      weeklyPeriods: 5,
      countsInTotal: true,
      isElective: false,
      displayOrder: 0,
      subjects: { id: 'subject-1', name: 'Math', nameAr: 'رياضيات', code: 'MATH' },
    },
    {
      id: 'cur-2',
      gradeLevelId: 'grade-1',
      subjectId: 'subject-2',
      weeklyPeriods: 3,
      countsInTotal: true,
      isElective: false,
      displayOrder: 1,
      subjects: { id: 'subject-2', name: 'Arabic', nameAr: 'عربي', code: 'AR' },
    },
  ];

  const makeService = (assignmentRows: any[]) => {
    const prisma: any = {
      classes: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'class-1', name: '1/A', nameAr: '١/أ', gradeLevelId: 'grade-1' },
          ]),
      },
      gradeLevels: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'grade-1', name: 'Grade 1', nameAr: 'الأول', displayOrder: 0 },
          ]),
      },
      gradeLevelCurriculum: { findMany: jest.fn().mockResolvedValue(curriculumRows) },
      teachers: {
        findMany: jest.fn().mockResolvedValue([
          {
            userId: 'teacher-1',
            users: {
              id: 'teacher-1',
              fullName: 'Teacher One',
              nameAr: 'معلم أول',
              isDeleted: false,
            },
          },
        ]),
      },
      teacherSubjects: {
        // Qualified for Arabic only, not Math.
        findMany: jest.fn().mockResolvedValue([{ teacherId: 'teacher-1', subjectId: 'subject-2' }]),
      },
      classSubjects: { findMany: jest.fn().mockResolvedValue(assignmentRows) },
      timetables: {
        groupBy: jest.fn().mockResolvedValue([{ subjectId: 'subject-1', _count: { _all: 3 } }]),
      },
    };
    return new TeachingAssignmentsService(prisma, scopeMock() as any);
  };

  const mathAssignment = {
    id: 'assign-1',
    classId: 'class-1',
    subjectId: 'subject-1',
    teacherId: 'teacher-1',
    academicYearId: 'year-1',
    termId: null,
    weeklyPeriods: 12,
    assistants: [],
    users: { id: 'teacher-1', fullName: 'Teacher One', nameAr: 'معلم أول' },
  };

  it('matrix flags unqualified teacher, overload, and missing assignment', async () => {
    const service = makeService([mathAssignment]);
    const matrix = await service.matrix('school-1', 'year-1');
    const codes = matrix.warnings.map((w) => w.code);
    expect(codes).toContain('UNQUALIFIED_TEACHER');
    expect(codes).toContain('TEACHER_OVERLOAD'); // 12 > limit 10
    expect(codes).toContain('MISSING_ASSIGNMENT'); // Arabic has no teacher
    const mathCell = matrix.cells.find((c: any) => c.subjectId === 'subject-1');
    expect(mathCell.qualified).toBe(false);
    expect(matrix.teachers[0].weeklyLoad).toBe(12);
    expect(matrix.teachers[0].overLimit).toBe(true);
  });

  it('completeness reports required/scheduled/missing per subject', async () => {
    const service = makeService([mathAssignment]);
    const result = await service.completeness('school-1', 'class-1', 'year-1');
    const math = result.subjects.find((s: any) => s.subjectId === 'subject-1');
    const arabic = result.subjects.find((s: any) => s.subjectId === 'subject-2');
    expect(math).toMatchObject({ requiredPeriods: 5, scheduledPeriods: 3, missingPeriods: 2 });
    expect(arabic).toMatchObject({ requiredPeriods: 3, scheduledPeriods: 0, missingPeriods: 3 });
    expect(result.totals).toMatchObject({
      requiredPeriods: 8,
      scheduledPeriods: 3,
      missingPeriods: 5,
    });
    expect(result.isComplete).toBe(false);
    expect(result.unassignedSubjectIds).toEqual(['subject-2']);
  });
});

describe('Timetable assignment gate', () => {
  const makeValidation = (covering: any) =>
    new TimetableValidationService(
      { classSubjects: { findFirst: jest.fn().mockResolvedValue(covering) } } as any,
      {} as any,
    );

  it('rejects a subject not assigned to the class with an Arabic fix message', async () => {
    const validation = makeValidation(null);
    await expect(
      validation.assertSubjectAssignedToClass({
        schoolId: 'school-1',
        classId: 'class-1',
        subjectId: 'subject-1',
        academicYearId: 'year-1',
        termId: 'term-1',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SUBJECT_NOT_ASSIGNED_TO_CLASS' }),
    });
  });

  it('accepts when a covering assignment exists', async () => {
    const validation = makeValidation({ id: 'assign-1' });
    await expect(
      validation.assertSubjectAssignedToClass({
        schoolId: 'school-1',
        classId: 'class-1',
        subjectId: 'subject-1',
        academicYearId: 'year-1',
        termId: 'term-1',
      }),
    ).resolves.toBeUndefined();
  });
});
