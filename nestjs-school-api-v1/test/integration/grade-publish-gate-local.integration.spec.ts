import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { GradeService } from '../../src/modules/academics/grades/services/grade.service';
import { GradeRepository } from '../../src/modules/academics/grades/repositories/grade.repository';
import { GradeValidationService } from '../../src/modules/academics/grades/services/grade-validation.service';
import { GradeStatisticsService } from '../../src/modules/academics/grades/services/grade-statistics.service';
import { ExamResultService } from '../../src/modules/academics/exams/services/exam-result.service';
import { ExamResultRepository } from '../../src/modules/academics/exams/repositories/exam-result.repository';
import { ExamRepository } from '../../src/modules/academics/exams/repositories/exam.repository';
import { ExamValidationService } from '../../src/modules/academics/exams/services/exam-validation.service';
import { ChildGradesService } from '../../src/modules/people/parents/services/dashboard/child-grades.service';
import { ParentValidationService } from '../../src/modules/people/parents/services/parent-validation.service';
import { ParentStudentRepository } from '../../src/modules/people/parents/repositories/parent-student.repository';
import { StudentSelfService } from '../../src/modules/people/students/self-service/student-self.service';

/**
 * Wave zero grade gate against a local PostgreSQL test database:
 * a grade (and an exam result) is born draft, reaches neither parent nor
 * student and sends no notification until it is approved AND published;
 * rejected grades never appear; a partial bulk save invents no zero;
 * and none of it leaks across schools.
 *
 *   RUN_GRADE_GATE_INTEGRATION=true DATABASE_URL=postgresql://…@localhost/…test…
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/grade-publish-gate-local.integration.spec.ts
 *
 * Setup/teardown use a raw PrismaClient; assertions run through
 * PrismaService + TenantContextService (the production enforcement path).
 * Notifications are captured with a mock events service: the assertion is
 * that publish — and only publish — calls it.
 */
const run = process.env.RUN_GRADE_GATE_INTEGRATION === 'true' ? describe : describe.skip;

run('Grade publish gate (draft → approve → publish)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);

  const notifications = {
    onGradeCreated: jest.fn().mockResolvedValue(undefined),
    onGradeApproved: jest.fn().mockResolvedValue(undefined),
    onGradePublished: jest.fn().mockResolvedValue(undefined),
    onExamResultsPublished: jest.fn().mockResolvedValue(undefined),
  };
  const counters = {
    incrementCounters: jest.fn().mockResolvedValue(undefined),
    transitionStatus: jest.fn().mockResolvedValue(undefined),
  };

  const gradeRepository = new GradeRepository(prisma);
  const gradeValidation = new GradeValidationService(prisma, gradeRepository);
  const gradeService = new GradeService(
    prisma,
    gradeRepository,
    gradeValidation,
    notifications as any,
    counters as any,
  );
  const statisticsService = new GradeStatisticsService(prisma, gradeRepository);

  const examResultRepository = new ExamResultRepository(prisma);
  const examResultService = new ExamResultService(
    prisma,
    { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    examResultRepository,
    new ExamValidationService(prisma, new ExamRepository(prisma), examResultRepository),
  );

  const cache = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const parentValidation = new ParentValidationService(
    {} as any,
    new ParentStudentRepository(prisma),
  );
  const childGrades = new ChildGradesService(prisma, parentValidation, cache as any);
  const studentSelf = new StudentSelfService(prisma, {} as any, {} as any, {} as any);

  let schoolA: string;
  let schoolB: string;
  let teacherA: string;
  let managerA: string;
  let parentA: string;
  let studentA: string;
  let studentA2: string;
  let subjectA: string;
  let classA: string;
  let yearA: string;
  let examA: string;
  let parentB: string;
  let studentB: string;

  const asA = <T>(fn: () => Promise<T>) => tenantContext.run(schoolA, fn);
  const asB = <T>(fn: () => Promise<T>) => tenantContext.run(schoolB, fn);
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  const makeSchool = async (label: string) => {
    const school = await raw.schools.create({
      data: { name: `Grade Gate ${label} ${suffix}`, currency: 'EGP' },
    });
    const makeUser = (name: string) =>
      raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `${name} ${suffix}`,
          email: `${name.toLowerCase()}-${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
        },
      });
    const teacher = await makeUser('Teacher');
    const manager = await makeUser('Manager');
    const parent = await makeUser('Parent');
    const studentUser = await makeUser('Student');
    const studentUser2 = await makeUser('StudentTwo');

    await raw.teachers.create({ data: { userId: teacher.id, schoolId: school.id } });
    const gradeLevel = await raw.gradeLevels.create({
      data: { schoolId: school.id, name: `Grade 5 ${suffix}`, code: `G5-${suffix}` },
    });
    const klass = await raw.classes.create({
      data: { schoolId: school.id, name: `5/A ${suffix}`, gradeLevelId: gradeLevel.id },
    });
    const subject = await raw.subjects.create({
      data: { schoolId: school.id, name: `Math ${suffix}`, code: `MATH-${suffix}` },
    });
    const year = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2026/2027 ${suffix}`,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    const student = await raw.students.create({
      data: { schoolId: school.id, userId: studentUser.id, classId: klass.id },
    });
    const student2 = await raw.students.create({
      data: { schoolId: school.id, userId: studentUser2.id, classId: klass.id },
    });
    await raw.parentStudents.create({
      data: { parentId: parent.id, studentId: student.id, schoolId: school.id },
    });
    const exam = await raw.exams.create({
      data: {
        schoolId: school.id,
        subjectId: subject.id,
        classId: klass.id,
        academicYearId: year.id,
        name: `Midterm ${suffix}`,
        type: 'MidTerm' as any,
        examDate: new Date('2026-11-15'),
        startTime: new Date('1970-01-01T09:00:00Z'),
        endTime: new Date('1970-01-01T10:00:00Z'),
        duration: 60,
        totalMarks: 40,
        passingMarks: 20,
      },
    });

    return {
      schoolId: school.id,
      teacherId: teacher.id,
      managerId: manager.id,
      parentId: parent.id,
      studentId: student.id,
      student2Id: student2.id,
      subjectId: subject.id,
      classId: klass.id,
      yearId: year.id,
      examId: exam.id,
    };
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Grade gate integration test requires a local test database');
    }

    const a = await makeSchool('A');
    schoolA = a.schoolId;
    teacherA = a.teacherId;
    managerA = a.managerId;
    parentA = a.parentId;
    studentA = a.studentId;
    studentA2 = a.student2Id;
    subjectA = a.subjectId;
    classA = a.classId;
    yearA = a.yearId;
    examA = a.examId;

    const b = await makeSchool('B');
    schoolB = b.schoolId;
    parentB = b.parentId;
    studentB = b.studentId;
  });

  afterAll(async () => {
    await raw.grades.deleteMany({ where: { schoolId: { in: [schoolA, schoolB] } } });
    await raw.schools.deleteMany({ where: { id: { in: [schoolA, schoolB] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  const parentVisibleIds = () =>
    asA(async () => {
      const list = await childGrades.getChildGrades(parentA, schoolA, studentA, {});
      return list.data.map((g) => g.id);
    });

  const studentVisibleIds = () =>
    asA(async () => {
      const list: any = await studentSelf.getGrades(studentA, schoolA, {
        page: 1,
        limit: 50,
      } as any);
      return (list.data ?? list.items ?? []).map((g: any) => g.id);
    });

  it('draft grade reaches neither parent nor student and sends no notification', async () => {
    const grade = await asA(() =>
      gradeService.create(
        {
          studentId: studentA,
          subjectId: subjectA,
          classId: classA,
          academicYearId: yearA,
          teacherId: teacherA,
          gradeType: 'Quiz',
          score: 80,
          maxScore: 100,
        } as any,
        teacherA,
      ),
    );
    await settle();

    expect(grade.status).toBe('draft');
    const stored = await raw.grades.findUnique({ where: { id: grade.id } });
    expect(stored?.status).toBe('draft');
    expect(stored?.schoolId).toBe(schoolA);

    expect(await parentVisibleIds()).not.toContain(grade.id);
    expect(await studentVisibleIds()).not.toContain(grade.id);

    const summary = await asA(() =>
      childGrades.getChildGradesSummary(parentA, schoolA, studentA),
    );
    expect(summary.totalGrades).toBe(0);

    expect(notifications.onGradeCreated).not.toHaveBeenCalled();
    expect(notifications.onGradeApproved).not.toHaveBeenCalled();
    expect(notifications.onGradePublished).not.toHaveBeenCalled();

    // Transcript (شهادة) must not include the draft either.
    await expect(
      asA(() => statisticsService.generateTranscript(studentA, yearA, schoolA)),
    ).rejects.toThrow(/No published grades/);

    (globalThis as any).__gradeId = grade.id;
  });

  it('approval alone still hides the grade and sends no notification', async () => {
    const gradeId = (globalThis as any).__gradeId as string;

    const approved = await asA(() => gradeService.approve(gradeId, managerA));
    await settle();

    expect(approved.status).toBe('approved');
    expect(approved.approvedBy).toBe(managerA);
    expect(approved.approvedAt).toBeInstanceOf(Date);

    expect(await parentVisibleIds()).not.toContain(gradeId);
    expect(await studentVisibleIds()).not.toContain(gradeId);
    expect(notifications.onGradePublished).not.toHaveBeenCalled();
    expect(notifications.onGradeApproved).not.toHaveBeenCalled();
  });

  it('publishing makes the grade visible to parent and student with one notification', async () => {
    const gradeId = (globalThis as any).__gradeId as string;

    const published = await asA(() => gradeService.publish(gradeId, managerA));
    await settle();

    expect(published.status).toBe('published');
    expect(published.publishedBy).toBe(managerA);
    expect(published.publishedAt).toBeInstanceOf(Date);
    // Approval audit trail survives publishing.
    expect(published.approvedBy).toBe(managerA);

    expect(await parentVisibleIds()).toContain(gradeId);
    expect(await studentVisibleIds()).toContain(gradeId);

    const summary = await asA(() =>
      childGrades.getChildGradesSummary(parentA, schoolA, studentA),
    );
    expect(summary.totalGrades).toBe(1);
    expect(summary.averagePercentage).toBe(80);

    const transcript = await asA(() =>
      statisticsService.generateTranscript(studentA, yearA, schoolA),
    );
    expect(transcript.subjects.flatMap((s: any) => s.grades)).toHaveLength(1);

    expect(notifications.onGradePublished).toHaveBeenCalledTimes(1);
    expect(notifications.onGradePublished).toHaveBeenCalledWith(
      expect.objectContaining({ gradeId, score: 80 }),
    );
  });

  it('a rejected grade never appears to parent or student', async () => {
    const grade = await asA(() =>
      gradeService.create(
        {
          studentId: studentA,
          subjectId: subjectA,
          classId: classA,
          academicYearId: yearA,
          teacherId: teacherA,
          gradeType: 'Homework',
          score: 10,
          maxScore: 100,
        } as any,
        teacherA,
      ),
    );

    const rejected = await asA(() =>
      gradeService.reject(grade.id, managerA, 'Recorded against the wrong assessment'),
    );
    await settle();

    expect(rejected.status).toBe('rejected');
    expect(await parentVisibleIds()).not.toContain(grade.id);
    expect(await studentVisibleIds()).not.toContain(grade.id);

    const summary = await asA(() =>
      childGrades.getChildGradesSummary(parentA, schoolA, studentA),
    );
    // Still only the one published grade counts.
    expect(summary.totalGrades).toBe(1);
    expect(notifications.onGradePublished).not.toHaveBeenCalled();
  });

  it('exam result is born draft; partial bulk save invents no zero for the blank student', async () => {
    const result = await asA(() =>
      examResultService.recordBulkResults(
        examA,
        { results: [{ studentId: studentA, score: 30 }] } as any,
        schoolA,
      ),
    );
    await settle();

    expect(result.successCount).toBe(1);
    expect(result.results[0].status).toBe('draft');
    expect(result.results[0].totalMarks).toBe(40);

    const stored = await raw.grades.findMany({ where: { examId: examA } });
    expect(stored).toHaveLength(1);
    expect(stored[0].status).toBe('draft');
    expect(Number(stored[0].maxScore)).toBe(40);
    // The blank student has no row at all — not a zero.
    expect(stored.some((g) => g.studentId === studentA2)).toBe(false);
    expect(stored.some((g) => Number(g.score) === 0)).toBe(false);

    expect(await parentVisibleIds()).not.toContain(stored[0].id);
    expect(await studentVisibleIds()).not.toContain(stored[0].id);
    expect(notifications.onExamResultsPublished).not.toHaveBeenCalled();
    expect(notifications.onGradePublished).not.toHaveBeenCalled();
  });

  it('nothing leaks across schools', async () => {
    const gradeId = (globalThis as any).__gradeId as string;

    // School B's parent has no access to school A's child.
    await expect(
      asB(() => childGrades.getChildGrades(parentB, schoolB, studentA, {})),
    ).rejects.toThrow();

    // School B's student sees none of school A's published grades.
    const bList: any = await asB(() =>
      studentSelf.getGrades(studentB, schoolB, { page: 1, limit: 50 } as any),
    );
    expect((bList.data ?? bList.items ?? []).map((g: any) => g.id)).not.toContain(gradeId);

    // Tenant layer: school B cannot read school A's grade by id.
    const leaked = await asB(() => prisma.grades.findUnique({ where: { id: gradeId } }));
    expect(leaked).toBeNull();
  });
});
