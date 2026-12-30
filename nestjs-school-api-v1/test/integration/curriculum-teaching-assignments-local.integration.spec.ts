import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { CurriculumScopeService } from '../../src/modules/academics/curriculum/services/curriculum-scope.service';
import { GradeCurriculumService } from '../../src/modules/academics/curriculum/services/grade-curriculum.service';
import { TeachingAssignmentsService } from '../../src/modules/academics/curriculum/services/teaching-assignments.service';
import { TimetableRepository } from '../../src/modules/academics/timetables/repositories/timetable.repository';
import { TimetableConflictService } from '../../src/modules/academics/timetables/services/timetable-conflict.service';
import { TimetableQueryService } from '../../src/modules/academics/timetables/services/timetable-query.service';
import { TimetableValidationService } from '../../src/modules/academics/timetables/services/timetable-validation.service';
import { TimetableService } from '../../src/modules/academics/timetables/services/timetable.service';

/**
 * Phase 1 academic core against a local PostgreSQL test database:
 * grade curriculum + copy, dated teaching assignments with warnings,
 * teacher load, timetable completeness, the unassigned-subject gate,
 * legacy undated assignment adoption, and two-school isolation.
 *
 *   RUN_CURRICULUM_INTEGRATION=true DATABASE_URL=postgresql://.../school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/curriculum-teaching-assignments-local.integration.spec.ts
 *
 * Setup/teardown use a raw PrismaClient; assertions run through
 * PrismaService + TenantContextService (the production enforcement path).
 */
const run = process.env.RUN_CURRICULUM_INTEGRATION === 'true' ? describe : describe.skip;

run('Grade curriculum + teaching assignments (phase 1)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);

  const scope = new CurriculumScopeService(prisma);
  const curriculum = new GradeCurriculumService(prisma, scope);
  const assignments = new TeachingAssignmentsService(prisma, scope);

  const repository = new TimetableRepository(prisma);
  const validation = new TimetableValidationService(prisma, repository);
  const conflict = new TimetableConflictService(repository, validation);
  const query = new TimetableQueryService(
    repository,
    validation,
    { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn() } as any,
    tenantContext,
  );
  const timetables = new TimetableService(
    prisma,
    repository,
    validation,
    conflict,
    query,
    { incrementCounters: jest.fn().mockResolvedValue(undefined) } as any,
    {} as any,
  );

  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenantContext.run(schoolId, fn);

  const makeSchool = async (label: string, maxWeeklyPeriods: number) => {
    const school = await raw.schools.create({
      data: { name: `Curriculum ${label} ${suffix}`, currency: 'EGP' },
    });
    await raw.schoolSettings.create({
      data: { schoolId: school.id, currency: 'EGP', maxTeacherWeeklyPeriods: maxWeeklyPeriods },
    });
    const role = await raw.roles.upsert({
      where: { name: 'Teacher' as any },
      update: {},
      create: { name: 'Teacher' as any },
    });
    const makeTeacher = async (name: string) => {
      const user = await raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `${name} ${label} ${suffix}`,
          email: `${name.toLowerCase()}-${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
          roleId: role.id,
        },
      });
      await raw.teachers.create({ data: { userId: user.id, schoolId: school.id } });
      return user.id;
    };
    const teacher1 = await makeTeacher('TeacherOne');
    const teacher2 = await makeTeacher('TeacherTwo');
    const assistant = await makeTeacher('Assistant');

    const gradeLevel = await raw.gradeLevels.create({
      data: {
        schoolId: school.id,
        name: `Grade 1 ${label} ${suffix}`,
        code: `G1-${label}-${suffix}`,
      },
    });
    const klass = await raw.classes.create({
      data: { schoolId: school.id, name: `1/A ${label} ${suffix}`, gradeLevelId: gradeLevel.id },
    });
    const makeSubject = (name: string, code: string) =>
      raw.subjects.create({
        data: {
          schoolId: school.id,
          name: `${name} ${label} ${suffix}`,
          code: `${code}-${label}-${suffix}`,
        },
      });
    const math = await makeSubject('Math', 'MATH');
    const arabic = await makeSubject('Arabic', 'AR');
    const religion = await makeSubject('Religion', 'REL');
    const art = await makeSubject('Art', 'ART');

    const year = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2026/2027 ${label} ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    const nextYear = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2027/2028 ${label} ${suffix}`,
        startDate: new Date('2027-09-01'),
        endDate: new Date('2028-06-30'),
        status: 'draft',
      },
    });
    const term = await raw.academicTerms.create({
      data: {
        schoolId: school.id,
        academicYearId: year.id,
        name: `Term 1 ${label} ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-01-31'),
        status: 'active',
      },
    });

    // TeacherOne is qualified for Math only.
    await raw.teacherSubjects.create({
      data: { teacherId: teacher1, subjectId: math.id, schoolId: school.id },
    });

    return {
      schoolId: school.id,
      teacher1,
      teacher2,
      assistant,
      gradeLevelId: gradeLevel.id,
      classId: klass.id,
      mathId: math.id,
      arabicId: arabic.id,
      religionId: religion.id,
      artId: art.id,
      yearId: year.id,
      nextYearId: nextYear.id,
      termId: term.id,
    };
  };

  let a: Awaited<ReturnType<typeof makeSchool>>;
  let b: Awaited<ReturnType<typeof makeSchool>>;
  let mathEntryId: string;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Curriculum integration test requires a local test database');
    }
    a = await makeSchool('A', 6);
    b = await makeSchool('B', 24);
  });

  afterAll(async () => {
    await raw.schools.deleteMany({ where: { id: { in: [a.schoolId, b.schoolId] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('saves a grade curriculum grid with داخل/خارج المجموع and totals', async () => {
    const result = await as(a.schoolId, () =>
      curriculum.bulkSave(a.schoolId, {
        gradeLevelId: a.gradeLevelId,
        academicYearId: a.yearId,
        items: [
          { subjectId: a.mathId, weeklyPeriods: 5, weight: 1, maxScore: 100, passMark: 50 },
          { subjectId: a.arabicId, weeklyPeriods: 4, maxScore: 100, passMark: 50 },
          {
            subjectId: a.religionId,
            weeklyPeriods: 2,
            countsInTotal: false,
            maxScore: 100,
            passMark: 70,
          },
        ],
      }),
    );
    expect(result.created).toBe(3);
    expect(result.totalWeeklyPeriods).toBe(11);
    expect(result.countsInTotalWeeklyPeriods).toBe(9);
    const religion = result.items.find((i: any) => i.subjectId === a.religionId);
    expect(religion.countsInTotal).toBe(false);
    expect(religion.passMark).toBe(70);
  });

  it('copies curriculum to next year with preview, skip and overwrite', async () => {
    const preview = await as(a.schoolId, () =>
      curriculum.copy(a.schoolId, {
        sourceGradeLevelId: a.gradeLevelId,
        sourceAcademicYearId: a.yearId,
        targetGradeLevelId: a.gradeLevelId,
        targetAcademicYearId: a.nextYearId,
        mode: 'preview',
      }),
    );
    expect(preview.wouldCreate).toBe(3);
    expect(preview.conflicts).toHaveLength(0);

    const skipped = await as(a.schoolId, () =>
      curriculum.copy(a.schoolId, {
        sourceGradeLevelId: a.gradeLevelId,
        sourceAcademicYearId: a.yearId,
        targetGradeLevelId: a.gradeLevelId,
        targetAcademicYearId: a.nextYearId,
        mode: 'skip',
      }),
    );
    expect(skipped.created).toHaveLength(3);

    const again = await as(a.schoolId, () =>
      curriculum.copy(a.schoolId, {
        sourceGradeLevelId: a.gradeLevelId,
        sourceAcademicYearId: a.yearId,
        targetGradeLevelId: a.gradeLevelId,
        targetAcademicYearId: a.nextYearId,
        mode: 'skip',
      }),
    );
    expect(again.created).toHaveLength(0);
    expect(again.skipped).toHaveLength(3);

    const overwritten = await as(a.schoolId, () =>
      curriculum.copy(a.schoolId, {
        sourceGradeLevelId: a.gradeLevelId,
        sourceAcademicYearId: a.yearId,
        targetGradeLevelId: a.gradeLevelId,
        targetAcademicYearId: a.nextYearId,
        mode: 'overwrite',
      }),
    );
    expect(overwritten.overwritten).toHaveLength(3);
  });

  it('matrix shows missing assignments before any save', async () => {
    const matrix = await as(a.schoolId, () => assignments.matrix(a.schoolId, a.yearId));
    expect(matrix.cells).toHaveLength(3);
    expect(matrix.cells.every((c: any) => c.teacherId === null)).toBe(true);
    expect(matrix.warnings.filter((w) => w.code === 'MISSING_ASSIGNMENT')).toHaveLength(3);
    expect(matrix.maxWeeklyPeriods).toBe(6);
  });

  it('bulk assignment defaults periods from curriculum and warns unqualified + overload', async () => {
    const result = await as(a.schoolId, () =>
      assignments.bulkSave(a.schoolId, {
        academicYearId: a.yearId,
        assignments: [
          {
            classId: a.classId,
            subjectId: a.mathId,
            teacherId: a.teacher1,
            assistantTeacherIds: [a.assistant],
          },
          { classId: a.classId, subjectId: a.arabicId, teacherId: a.teacher2 },
          { classId: a.classId, subjectId: a.religionId, teacherId: a.teacher1 },
          { classId: a.classId, subjectId: a.artId, teacherId: a.teacher2, weeklyPeriods: 1 },
        ],
      }),
    );
    expect(result.saved).toHaveLength(4);
    const math = result.saved.find((s: any) => s.subjectId === a.mathId);
    expect(math.weeklyPeriods).toBe(5); // from curriculum
    const codes = result.warnings.map((w) => w.code);
    expect(codes).toContain('UNQUALIFIED_TEACHER'); // Arabic + Religion + Art
    expect(codes).toContain('SUBJECT_NOT_IN_CURRICULUM'); // Art
    expect(codes).toContain('TEACHER_OVERLOAD'); // teacher1: 5 + 2 = 7 > 6
    const load1 = result.teacherLoads.find((t: any) => t.teacherId === a.teacher1);
    expect(load1.weeklyLoad).toBe(7);
    expect(load1.overLimit).toBe(true);

    const stored = await raw.classSubjects.findFirst({
      where: { schoolId: a.schoolId, classId: a.classId, subjectId: a.mathId },
      include: { assistants: true },
    });
    expect(stored?.academicYearId).toBe(a.yearId);
    expect(stored?.assistants.map((x) => x.teacherId)).toEqual([a.assistant]);
  });

  it('workload reports assigned load per teacher', async () => {
    const result = await as(a.schoolId, () => assignments.workload(a.schoolId, a.yearId));
    const t1 = result.teachers.find((t: any) => t.teacherId === a.teacher1);
    const t2 = result.teachers.find((t: any) => t.teacherId === a.teacher2);
    expect(t1.weeklyLoad).toBe(7);
    expect(t1.overLimit).toBe(true);
    expect(t2.weeklyLoad).toBe(5); // Arabic 4 + Art 1
    expect(result.overloadedTeacherIds).toEqual([a.teacher1]);
  });

  it('timetable accepts an assigned subject and rejects an unassigned one', async () => {
    const created: any = await as(a.schoolId, () =>
      timetables.create({
        schoolId: a.schoolId,
        academicYearId: a.yearId,
        termId: a.termId,
        classId: a.classId,
        subjectId: a.mathId,
        teacherId: a.teacher1,
        dayOfWeek: 'Sunday',
        startTime: '08:00',
        endTime: '08:45',
        periodNumber: 1,
      } as any),
    );
    mathEntryId = created.id;
    expect(mathEntryId).toBeTruthy();

    // Remove the Art assignment, then scheduling Art must be rejected.
    await as(a.schoolId, () =>
      assignments.bulkSave(a.schoolId, {
        academicYearId: a.yearId,
        assignments: [{ classId: a.classId, subjectId: a.artId, teacherId: null }],
      }),
    );
    await expect(
      as(a.schoolId, () =>
        timetables.create({
          schoolId: a.schoolId,
          academicYearId: a.yearId,
          termId: a.termId,
          classId: a.classId,
          subjectId: a.artId,
          teacherId: a.teacher2,
          dayOfWeek: 'Sunday',
          startTime: '09:00',
          endTime: '09:45',
          periodNumber: 2,
        } as any),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SUBJECT_NOT_ASSIGNED_TO_CLASS' }),
    });

    // Changing the Math session's subject to unassigned Art is rejected;
    // a pure time edit stays possible.
    await expect(
      as(a.schoolId, () => timetables.update(mathEntryId, { subjectId: a.artId } as any)),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SUBJECT_NOT_ASSIGNED_TO_CLASS' }),
    });
    const moved: any = await as(a.schoolId, () =>
      timetables.update(mathEntryId, { startTime: '08:05', endTime: '08:50' } as any),
    );
    expect(moved.id).toBe(mathEntryId);
  });

  it('completeness compares scheduled periods against the curriculum', async () => {
    const result = await as(a.schoolId, () =>
      assignments.completeness(a.schoolId, a.classId, a.yearId, a.termId),
    );
    const math = result.subjects.find((s: any) => s.subjectId === a.mathId);
    expect(math).toMatchObject({ requiredPeriods: 5, scheduledPeriods: 1, missingPeriods: 4 });
    expect(result.totals).toMatchObject({
      requiredPeriods: 11,
      scheduledPeriods: 1,
      missingPeriods: 10,
    });
    expect(result.isComplete).toBe(false);
    expect(result.unassignedSubjectIds).toEqual([]);
  });

  it('term-specific assignment overrides the year-wide one in matrix and gate', async () => {
    await as(a.schoolId, () =>
      assignments.bulkSave(a.schoolId, {
        academicYearId: a.yearId,
        termId: a.termId,
        assignments: [{ classId: a.classId, subjectId: a.mathId, teacherId: a.teacher2 }],
      }),
    );
    const termMatrix = await as(a.schoolId, () =>
      assignments.matrix(a.schoolId, a.yearId, a.termId),
    );
    const yearMatrix = await as(a.schoolId, () => assignments.matrix(a.schoolId, a.yearId));
    expect(termMatrix.cells.find((c: any) => c.subjectId === a.mathId).teacherId).toBe(a.teacher2);
    expect(yearMatrix.cells.find((c: any) => c.subjectId === a.mathId).teacherId).toBe(a.teacher1);

    // Clearing the term row leaves the year-wide assignment intact.
    const cleared = await as(a.schoolId, () =>
      assignments.bulkSave(a.schoolId, {
        academicYearId: a.yearId,
        termId: a.termId,
        assignments: [{ classId: a.classId, subjectId: a.mathId, teacherId: null }],
      }),
    );
    expect(cleared.removed).toHaveLength(1);
    const after = await as(a.schoolId, () => assignments.matrix(a.schoolId, a.yearId, a.termId));
    expect(after.cells.find((c: any) => c.subjectId === a.mathId).teacherId).toBe(a.teacher1);
  });

  it('legacy undated assignment still covers, then is adopted into the year', async () => {
    const legacy = await raw.classSubjects.create({
      data: {
        schoolId: a.schoolId,
        classId: a.classId,
        subjectId: a.artId,
        teacherId: a.teacher1,
        academicYearId: null,
        termId: null,
      },
    });
    const matrix = await as(a.schoolId, () => assignments.matrix(a.schoolId, a.yearId));
    const artCell = matrix.cells.find((c: any) => c.subjectId === a.artId);
    expect(artCell.teacherId).toBe(a.teacher1);
    expect(artCell.legacyUndated).toBe(true);
    expect(artCell.inCurriculum).toBe(false);

    const saved = await as(a.schoolId, () =>
      assignments.bulkSave(a.schoolId, {
        academicYearId: a.yearId,
        assignments: [
          { classId: a.classId, subjectId: a.artId, teacherId: a.teacher2, weeklyPeriods: 1 },
        ],
      }),
    );
    expect(saved.saved[0].assignmentId).toBe(legacy.id); // adopted, not duplicated
    const stored = await raw.classSubjects.findUnique({ where: { id: legacy.id } });
    expect(stored?.academicYearId).toBe(a.yearId);
    expect(stored?.teacherId).toBe(a.teacher2);
  });

  it('school B cannot see or write school A curriculum, assignments or completeness', async () => {
    await expect(
      as(b.schoolId, () => curriculum.list(b.schoolId, a.gradeLevelId, a.yearId)),
    ).rejects.toMatchObject({ status: 404 });

    const matrixB = await as(b.schoolId, () => assignments.matrix(b.schoolId, b.yearId));
    expect(matrixB.classes.map((c: any) => c.id)).not.toContain(a.classId);
    expect(matrixB.teachers.map((t: any) => t.id)).not.toContain(a.teacher1);

    await expect(
      as(b.schoolId, () =>
        assignments.bulkSave(b.schoolId, {
          academicYearId: b.yearId,
          assignments: [{ classId: a.classId, subjectId: b.mathId, teacherId: b.teacher1 }],
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      as(b.schoolId, () => assignments.completeness(b.schoolId, a.classId, b.yearId)),
    ).rejects.toMatchObject({ status: 404 });

    // Nothing was written into school A by the rejected save.
    const countA = await raw.classSubjects.count({ where: { schoolId: a.schoolId } });
    expect(countA).toBe(4); // math, arabic, religion, art (adopted)
  });
});
