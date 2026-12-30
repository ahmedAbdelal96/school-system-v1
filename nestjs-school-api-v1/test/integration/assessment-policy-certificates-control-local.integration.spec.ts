import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { CurriculumScopeService } from '../../src/modules/academics/curriculum/services/curriculum-scope.service';
import { AssessmentScopeService } from '../../src/modules/academics/assessment/services/assessment-scope.service';
import { GradeFlowService } from '../../src/modules/academics/assessment/services/grade-flow.service';
import { PoliciesService } from '../../src/modules/academics/assessment/services/policies.service';
import { MatrixService } from '../../src/modules/academics/assessment/services/matrix.service';
import { CertificatesService } from '../../src/modules/academics/assessment/services/certificates.service';
import { ControlService } from '../../src/modules/academics/assessment/services/control.service';
import { ExamRepository } from '../../src/modules/academics/exams/repositories/exam.repository';
import { ExamResultRepository } from '../../src/modules/academics/exams/repositories/exam-result.repository';
import { ExamValidationService } from '../../src/modules/academics/exams/services/exam-validation.service';
import { ExamService } from '../../src/modules/academics/exams/services/exam.service';
import { ExamResultService } from '../../src/modules/academics/exams/services/exam-result.service';
import { HomeworkRepository } from '../../src/modules/academics/homework/repositories/homework.repository';
import { HomeworkSubmissionRepository } from '../../src/modules/academics/homework/repositories/homework-submission.repository';
import { HomeworkValidationService } from '../../src/modules/academics/homework/services/homework-validation.service';
import { HomeworkService } from '../../src/modules/academics/homework/services/homework.service';
import { HomeworkGradingService } from '../../src/modules/academics/homework/services/homework-grading.service';

/**
 * Assessment policy + matrix + results + certificates + control
 * (سياسة تقييم ودرجات وشهادات وكنترول) against a local PostgreSQL test
 * database: template policy, atomic matrix save, missing-is-not-zero,
 * submit/approve/publish with family notification only on publish,
 * داخل/خارج المجموع + second round + incomplete, certificate snapshot
 * immutability with versioned re-publish, control secret numbers /
 * double entry / mismatch resolve / grace / finalize, exam + homework
 * flow into component grades, teacher assignment scope, and two-school
 * isolation on every surface.
 *
 *   RUN_ASSESSMENT_INTEGRATION=true DATABASE_URL=postgresql://.../school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/assessment-policy-certificates-control-local.integration.spec.ts
 *
 * Setup/teardown use a raw PrismaClient; assertions run through
 * PrismaService + TenantContextService (the production enforcement path).
 */
const run = process.env.RUN_ASSESSMENT_INTEGRATION === 'true' ? describe : describe.skip;

run('Assessment policy, certificates and control', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);

  const notifications = {
    onGradePublished: jest.fn().mockResolvedValue(undefined),
    onExamScheduled: jest.fn().mockResolvedValue(undefined),
    onHomeworkAssigned: jest.fn().mockResolvedValue(undefined),
    onHomeworkGraded: jest.fn().mockResolvedValue(undefined),
  };
  const counters = {
    incrementCounters: jest.fn().mockResolvedValue(undefined),
    transitionStatus: jest.fn().mockResolvedValue(undefined),
  };
  const logger = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as any;

  const curriculumScope = new CurriculumScopeService(prisma);
  const scope = new AssessmentScopeService(prisma, curriculumScope);
  const gradeFlow = new GradeFlowService(prisma);
  const policies = new PoliciesService(prisma, scope);
  const matrix = new MatrixService(prisma, scope, gradeFlow, notifications as any);
  const certificates = new CertificatesService(prisma, scope, matrix);
  const control = new ControlService(prisma, scope, gradeFlow);

  const examRepository = new ExamRepository(prisma);
  const examResultRepository = new ExamResultRepository(prisma);
  const examValidation = new ExamValidationService(prisma, examRepository, examResultRepository);
  const examService = new ExamService(
    prisma,
    logger,
    examRepository,
    examValidation,
    notifications as any,
    counters as any,
    gradeFlow,
  );
  const examResults = new ExamResultService(
    prisma,
    logger,
    examResultRepository,
    examValidation,
    gradeFlow,
  );

  const homeworkRepository = new HomeworkRepository(prisma);
  const submissionRepository = new HomeworkSubmissionRepository(prisma);
  const homeworkValidation = new HomeworkValidationService(
    prisma,
    homeworkRepository,
    submissionRepository,
  );
  const homeworkService = new HomeworkService(
    prisma,
    logger,
    homeworkRepository,
    homeworkValidation,
    notifications as any,
    counters as any,
    {} as any,
    gradeFlow,
  );
  const homeworkGrading = new HomeworkGradingService(
    prisma,
    logger,
    submissionRepository,
    homeworkValidation,
    notifications as any,
    gradeFlow,
  );

  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenantContext.run(schoolId, fn);

  const makeSchool = async (label: string) => {
    const school = await raw.schools.create({
      data: { name: `Assessment ${label} ${suffix}`, nameAr: `مدرسة ${label}`, currency: 'EGP' },
    });
    const makeUser = (name: string) =>
      raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `${name} ${label} ${suffix}`,
          nameAr: `${name} ${label}`,
          email: `${name.toLowerCase()}-${label}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
        },
      });
    const admin = await makeUser('Admin');
    const manager = await makeUser('Manager');
    const teacher1 = await makeUser('TeacherOne');
    const teacher2 = await makeUser('TeacherTwo');
    const parent1 = await makeUser('ParentOne');
    const parent2 = await makeUser('ParentTwo');
    await raw.teachers.create({ data: { userId: teacher1.id, schoolId: school.id } });
    await raw.teachers.create({ data: { userId: teacher2.id, schoolId: school.id } });

    const gradeLevel = await raw.gradeLevels.create({
      data: {
        schoolId: school.id,
        name: `Grade 5 ${label} ${suffix}`,
        nameAr: 'الصف الخامس',
        code: `G5-${label}-${suffix}`,
      },
    });
    const klass = await raw.classes.create({
      data: {
        schoolId: school.id,
        name: `5/A ${label} ${suffix}`,
        nameAr: '5/أ',
        gradeLevelId: gradeLevel.id,
      },
    });
    const makeSubject = (name: string, nameAr: string, code: string) =>
      raw.subjects.create({
        data: {
          schoolId: school.id,
          name: `${name} ${label} ${suffix}`,
          nameAr,
          code: `${code}-${label}-${suffix}`,
        },
      });
    const math = await makeSubject('Math', 'رياضيات', 'MATH');
    const arabic = await makeSubject('Arabic', 'لغة عربية', 'AR');
    const religion = await makeSubject('Religion', 'دين', 'REL');

    const year = await raw.academicYears.create({
      data: {
        schoolId: school.id,
        name: `2026/2027 ${label} ${suffix}`,
        nameAr: '2026/2027',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    const term1 = await raw.academicTerms.create({
      data: {
        schoolId: school.id,
        academicYearId: year.id,
        name: `Term 1 ${label} ${suffix}`,
        nameAr: 'الترم الأول',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-01-31'),
        status: 'active',
      },
    });
    const term2 = await raw.academicTerms.create({
      data: {
        schoolId: school.id,
        academicYearId: year.id,
        name: `Term 2 ${label} ${suffix}`,
        nameAr: 'الترم الثاني',
        startDate: new Date('2027-02-01'),
        endDate: new Date('2027-06-30'),
        status: 'draft',
      },
    });

    // Curriculum: math + arabic داخل المجموع, religion خارج المجموع (70%).
    for (const [subject, countsInTotal, passMark, displayOrder] of [
      [math, true, 50, 0],
      [arabic, true, 50, 1],
      [religion, false, 70, 2],
    ] as const) {
      await raw.gradeLevelCurriculum.create({
        data: {
          schoolId: school.id,
          gradeLevelId: gradeLevel.id,
          academicYearId: year.id,
          subjectId: subject.id,
          weeklyPeriods: 4,
          maxScore: 100,
          passMark,
          countsInTotal,
          displayOrder,
        },
      });
    }
    // TeacherOne teaches math + arabic; religion is unassigned to them.
    for (const subject of [math, arabic]) {
      await raw.classSubjects.create({
        data: {
          schoolId: school.id,
          classId: klass.id,
          subjectId: subject.id,
          teacherId: teacher1.id,
          academicYearId: year.id,
          termId: null,
        },
      });
    }

    const students: string[] = [];
    for (let i = 1; i <= 4; i++) {
      const user = await makeUser(`Student${i}`);
      const student = await raw.students.create({
        data: {
          schoolId: school.id,
          userId: user.id,
          classId: klass.id,
          gradeLevelId: gradeLevel.id,
        },
      });
      await raw.studentAcademicYears.create({
        data: {
          schoolId: school.id,
          studentId: student.id,
          academicYearId: year.id,
          gradeLevelId: gradeLevel.id,
          classId: klass.id,
          placementStatus: 'assigned',
        },
      });
      students.push(student.id);
    }
    await raw.parentStudents.create({
      data: { parentId: parent1.id, studentId: students[0], schoolId: school.id },
    });
    await raw.parentStudents.create({
      data: { parentId: parent2.id, studentId: students[1], schoolId: school.id },
    });

    return {
      schoolId: school.id,
      admin: { userId: admin.id, roles: ['Admin'] },
      manager: { userId: manager.id, roles: ['Manager'] },
      teacher1: { userId: teacher1.id, roles: ['Teacher'] },
      teacher2: { userId: teacher2.id, roles: ['Teacher'] },
      parent1: { userId: parent1.id, roles: ['Parent'] },
      parent2: { userId: parent2.id, roles: ['Parent'] },
      gradeLevelId: gradeLevel.id,
      classId: klass.id,
      mathId: math.id,
      arabicId: arabic.id,
      religionId: religion.id,
      yearId: year.id,
      term1Id: term1.id,
      term2Id: term2.id,
      students,
    };
  };

  let a: Awaited<ReturnType<typeof makeSchool>>;
  let b: Awaited<ReturnType<typeof makeSchool>>;
  let policyId: string;
  let courseworkId: string;
  let examComponentId: string;

  const matrixQuery = (subjectId: string) => ({
    classId: a.classId,
    subjectId,
    academicYearId: a.yearId,
    termId: a.term1Id,
  });
  const entriesFor = (rows: Array<[number, number | null, number | null, boolean?]>) =>
    rows.flatMap(([studentIndex, coursework, exam, examAbsent]) => [
      { studentId: a.students[studentIndex], componentId: courseworkId, score: coursework },
      {
        studentId: a.students[studentIndex],
        componentId: examComponentId,
        score: exam,
        isAbsent: !!examAbsent,
      },
    ]);

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Assessment integration test requires a local test database');
    }
    a = await makeSchool('A');
    b = await makeSchool('B');
  });

  afterAll(async () => {
    await raw.schools.deleteMany({ where: { id: { in: [a.schoolId, b.schoolId] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('matrix without a policy fails in Arabic directing to policy setup', async () => {
    await expect(
      as(b.schoolId, () =>
        matrix.getMatrix(b.schoolId, b.admin, {
          classId: b.classId,
          subjectId: b.mathId,
          academicYearId: b.yearId,
          termId: b.term1Id,
        }),
      ),
    ).rejects.toThrow(/سياسة تقييم/);
  });

  it('creates a policy from the Egypt starter template (editable data)', async () => {
    const templates = policies.templates();
    expect(templates.map((t) => t.key)).toEqual(
      expect.arrayContaining(['egypt-term', 'saudi-term']),
    );

    const policy = await as(a.schoolId, () =>
      policies.fromTemplate(a.schoolId, a.admin, {
        templateKey: 'egypt-term',
        academicYearId: a.yearId,
        termId: a.term1Id,
        gradeLevelId: a.gradeLevelId,
      }),
    );
    policyId = policy.id;
    expect(policy.version).toBe(1);
    expect(policy.status).toBe('active');
    expect(policy.passPercent).toBe(50);
    expect(policy.components.map((c: any) => [c.nameAr, c.maxScore])).toEqual([
      ['أعمال السنة', 40],
      ['امتحان الترم', 60],
    ]);
    courseworkId = policy.components[0].id;
    examComponentId = policy.components[1].id;
    expect(policy.bands).toHaveLength(5);
  });

  it('teacher records only own assignments; matrix save is atomic and honest', async () => {
    // TeacherTwo has no assignment here.
    await expect(
      as(a.schoolId, () =>
        matrix.saveMatrix(a.schoolId, a.teacher2, {
          ...matrixQuery(a.mathId),
          entries: entriesFor([[0, 35, 50]]),
        }),
      ),
    ).rejects.toThrow(/غير مسندة إليك/);
    // TeacherOne does not teach religion.
    await expect(
      as(a.schoolId, () =>
        matrix.saveMatrix(a.schoolId, a.teacher1, {
          ...matrixQuery(a.religionId),
          entries: entriesFor([[0, 35, 50]]),
        }),
      ),
    ).rejects.toThrow(/غير مسندة إليك/);

    const saved = await as(a.schoolId, () =>
      matrix.saveMatrix(a.schoolId, a.teacher1, {
        ...matrixQuery(a.mathId),
        entries: entriesFor([
          [0, 35, 50],
          [1, 20, 25],
          [2, 40, null, true], // absent in the exam: recorded zero
          [3, 30, null], // exam not recorded yet: missing, not zero
        ]),
      }),
    );
    expect(saved.saved).toBe(8);
    const examStats = saved.stats.perComponent.find((s: any) => s.componentId === examComponentId);
    expect(examStats.missingCount).toBe(1);
    expect(examStats.absentCount).toBe(1);
    expect(examStats.average).toBe(37.5);

    // Out-of-range score rejects the whole save, previous data intact.
    await expect(
      as(a.schoolId, () =>
        matrix.saveMatrix(a.schoolId, a.teacher1, {
          ...matrixQuery(a.mathId),
          entries: entriesFor([[0, 41, 50]]),
        }),
      ),
    ).rejects.toThrow(/خارج النطاق/);
    const after = await as(a.schoolId, () =>
      matrix.getMatrix(a.schoolId, a.admin, matrixQuery(a.mathId)),
    );
    expect(
      after.grades.find((g: any) => g.studentId === a.students[0] && g.componentId === courseworkId)
        ?.score,
    ).toBe(35);
  });

  it('submit blocks on missing unless force; approve/publish notify families only on publish', async () => {
    const blocked = await as(a.schoolId, () =>
      matrix.submitMatrix(a.schoolId, a.teacher1, { ...matrixQuery(a.mathId) }),
    );
    expect(blocked.submitted).toBe(false);
    expect(blocked.submittedCount).toBe(0);
    expect(blocked.blocked).toBe(true);
    expect(blocked.missingCount).toBe(1);
    expect(blocked.missing[0].componentName).toBe('امتحان الترم');

    const submitted = await as(a.schoolId, () =>
      matrix.submitMatrix(a.schoolId, a.teacher1, { ...matrixQuery(a.mathId), force: true }),
    );
    expect(submitted.submitted).toBe(true);
    expect(submitted.submittedCount).toBe(7); // 8 entries minus the unrecorded one
    expect(submitted.missingCount).toBe(1);

    const approved = await as(a.schoolId, () =>
      matrix.approve(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
        subjectId: a.mathId,
      }),
    );
    expect(approved.approved).toBe(7);
    expect(notifications.onGradePublished).not.toHaveBeenCalled();

    const published = await as(a.schoolId, () =>
      matrix.publish(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
        subjectId: a.mathId,
      }),
    );
    expect(published.published).toBe(7);
    expect(notifications.onGradePublished).toHaveBeenCalledTimes(7);
  });

  it('editing a published grade returns it to draft with a change log', async () => {
    await as(a.schoolId, () =>
      matrix.saveMatrix(a.schoolId, a.admin, {
        ...matrixQuery(a.mathId),
        entries: [{ studentId: a.students[0], componentId: courseworkId, score: 36 }],
      }),
    );
    const grade = await raw.grades.findFirst({
      where: { studentId: a.students[0], componentId: courseworkId, subjectId: a.mathId },
    });
    expect(grade?.status).toBe('draft');
    expect(Number(grade?.score)).toBe(36);

    const log = await raw.gradeChangeLogs.findFirst({
      where: { schoolId: a.schoolId, studentId: a.students[0], componentId: courseworkId },
      orderBy: { createdAt: 'desc' },
    });
    expect(log?.source).toBe('matrix');
    expect(Number(log?.oldScore)).toBe(35);
    expect(Number(log?.newScore)).toBe(36);
    expect(log?.changedBy).toBe(a.admin.userId);
  });

  it('results: داخل/خارج المجموع, second round, fail, incomplete, rank', async () => {
    // Arabic (داخل المجموع): s1 85, s2 80, s3 40 (fail), s4 90
    await as(a.schoolId, () =>
      matrix.saveMatrix(a.schoolId, a.admin, {
        ...matrixQuery(a.arabicId),
        entries: entriesFor([
          [0, 35, 50],
          [1, 32, 48],
          [2, 16, 24],
          [3, 36, 54],
        ]),
      }),
    );
    // Religion (خارج المجموع, pass 70): s1 65 fail, s2 80, s3 60 fail, s4 90
    await as(a.schoolId, () =>
      matrix.saveMatrix(a.schoolId, a.admin, {
        ...matrixQuery(a.religionId),
        entries: entriesFor([
          [0, 26, 39],
          [1, 32, 48],
          [2, 24, 36],
          [3, 36, 54],
        ]),
      }),
    );

    const results = await as(a.schoolId, () =>
      matrix.results(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
      }),
    );
    const byStudent = new Map(results.students.map((s: any) => [s.studentId, s]));

    // s1: math 86 + arabic 85 = 171/200 = 85.5 ممتاز, religion failed → second round
    const s1 = byStudent.get(a.students[0]);
    expect(s1.total).toBe(171);
    expect(s1.maxTotal).toBe(200);
    expect(s1.percent).toBe(85.5);
    expect(s1.band).toBe('ممتاز');
    expect(s1.status).toBe('second_round');
    expect(s1.failedSubjects).toEqual(['دين']);
    expect(s1.rank).toBe(1);

    // s2: math 45 fail + arabic 80 = 125/200, one failed → second round
    const s2 = byStudent.get(a.students[1]);
    expect(s2.percent).toBe(62.5);
    expect(s2.status).toBe('second_round');
    expect(s2.failedSubjects).toEqual(['رياضيات']);
    expect(s2.rank).toBe(2);

    // s3: math 40 (absent exam), arabic 40, religion 60 → three failed → fail
    const s3 = byStudent.get(a.students[2]);
    expect(s3.status).toBe('fail');
    expect(s3.failedSubjects).toHaveLength(3);
    expect(s3.rank).toBe(3);

    // s4: math exam unrecorded → incomplete, unranked, never fail
    const s4 = byStudent.get(a.students[3]);
    expect(s4.status).toBe('incomplete');
    expect(s4.rank).toBeNull();
    const s4Math = s4.subjects.find((s: any) => s.subjectId === a.mathId);
    expect(s4Math.passed).toBeNull();
    expect(s4Math.missingComponents).toEqual(['امتحان الترم']);

    expect(results.summary).toMatchObject({
      studentsCount: 4,
      passCount: 0,
      secondRoundCount: 2,
      failCount: 1,
      incompleteCount: 1,
    });
    expect(results.missing).toHaveLength(1);
  });

  it('certificates are immutable snapshots; re-publish versions and supersedes', async () => {
    const first = await as(a.schoolId, () =>
      certificates.publish(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
      }),
    );
    expect(first.created).toBe(4);
    const s1V1 = first.certificates.find((c: any) => c.studentId === a.students[0]);
    expect(s1V1.version).toBe(1);
    expect(s1V1.percent).toBe(85.5);

    // Change a grade, then publish again: new version, old snapshot frozen.
    await as(a.schoolId, () =>
      matrix.saveMatrix(a.schoolId, a.admin, {
        ...matrixQuery(a.mathId),
        entries: [{ studentId: a.students[0], componentId: examComponentId, score: 55 }],
      }),
    );
    const second = await as(a.schoolId, () =>
      certificates.publish(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
      }),
    );
    const s1V2 = second.certificates.find((c: any) => c.studentId === a.students[0]);
    expect(s1V2.version).toBe(2);
    expect(s1V2.percent).toBe(88); // math 91 + arabic 85 = 176/200

    const oldSnapshot = await as(a.schoolId, () => certificates.get(a.schoolId, a.admin, s1V1.id));
    expect(oldSnapshot.percent).toBe(85.5);
    expect(oldSnapshot.version).toBe(1);
    expect(oldSnapshot.school.nameAr).toBe('مدرسة A');
    expect(oldSnapshot.subjects).toHaveLength(3);

    // Family: own published only; superseded and other children refused.
    const own = await as(a.schoolId, () => certificates.get(a.schoolId, a.parent1, s1V2.id));
    expect(own.percent).toBe(88);
    await expect(
      as(a.schoolId, () => certificates.get(a.schoolId, a.parent1, s1V1.id)),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(a.schoolId, () => certificates.get(a.schoolId, a.parent2, s1V2.id)),
    ).rejects.toThrow(/ليست لابنك/);

    const list = await as(a.schoolId, () =>
      certificates.list(a.schoolId, a.admin, {
        classId: a.classId,
        academicYearId: a.yearId,
        termId: a.term1Id,
      }),
    );
    expect(list).toHaveLength(4);
    expect(list.every((c: any) => c.version === 2)).toBe(true);
  });

  it('control: secrets, double entry, mismatch resolve, grace, finalize, privacy', async () => {
    const created = await as(a.schoolId, () =>
      control.createBatch(a.schoolId, a.admin, {
        classId: a.classId,
        subjectId: a.mathId,
        academicYearId: a.yearId,
        termId: a.term1Id,
        componentId: examComponentId,
        graceMax: 3,
      }),
    );
    const batchId = created.batch.id;

    const generated = await as(a.schoolId, () =>
      control.generateSecrets(a.schoolId, a.admin, batchId),
    );
    expect(generated.entries).toHaveLength(4);
    // Privacy: no student names or ids anywhere in the batch payload.
    const payload = JSON.stringify(generated);
    expect(payload).not.toContain('Student1');
    expect(payload).not.toContain(a.students[0]);
    expect(generated.entries[0]).not.toHaveProperty('studentId');

    const mapping = await as(a.schoolId, () => control.mapping(a.schoolId, a.admin, batchId));
    const entryOf = (studentId: string) => {
      const secret = mapping.find((m: any) => m.studentId === studentId)?.secretNumber;
      return generated.entries.find((e: any) => e.secretNumber === secret);
    };

    // Agreed scores: s1 50, s2 28 (grace → 30), s3 45, s4 mismatch 55/54 → 55
    const plan: Array<[number, number, number]> = [
      [0, 50, 50],
      [1, 28, 28],
      [2, 45, 45],
      [3, 55, 54],
    ];
    for (const [index, first, second] of plan) {
      const entry = entryOf(a.students[index]);
      await as(a.schoolId, () =>
        control.enterFirst(a.schoolId, a.admin, batchId, entry.id, { score: first }),
      );
      if (index === 0) {
        // Same person may not do the second entry.
        await expect(
          as(a.schoolId, () =>
            control.enterSecond(a.schoolId, a.admin, batchId, entry.id, { score: second }),
          ),
        ).rejects.toThrow(/شخص آخر/);
      }
      const saved = await as(a.schoolId, () =>
        control.enterSecond(a.schoolId, a.manager, batchId, entry.id, { score: second }),
      );
      expect(saved.status).toBe(first === second ? 'matched' : 'mismatch');
    }

    // Finalize refuses while a mismatch is unresolved.
    await expect(
      as(a.schoolId, () => control.finalize(a.schoolId, a.admin, batchId)),
    ).rejects.toThrow(/لا يمكن اعتماد الكنترول/);

    const s4Entry = entryOf(a.students[3]);
    const resolved = await as(a.schoolId, () =>
      control.resolveEntry(a.schoolId, a.admin, batchId, s4Entry.id, {
        score: 55,
        note: 'أعيد جمع الدرجات فكانت 55',
      }),
    );
    expect(resolved.status).toBe('resolved');

    const graced = await as(a.schoolId, () =>
      control.applyGraceToBatch(a.schoolId, a.admin, batchId),
    );
    expect(graced.applied).toBe(1);
    const s2Entry = graced.entries.find((e: any) => e.id === entryOf(a.students[1]).id);
    expect(s2Entry.graceApplied).toBe(2);
    expect(s2Entry.finalScore).toBe(30); // pass mark of 60 at 50%

    const finalized = await as(a.schoolId, () => control.finalize(a.schoolId, a.admin, batchId));
    expect(finalized.finalized).toBe(4);
    expect(finalized.batch.status).toBe('finalized');

    // Grades written into the component with term + change log.
    const s2Grade = await raw.grades.findFirst({
      where: { studentId: a.students[1], componentId: examComponentId, subjectId: a.mathId },
    });
    expect(Number(s2Grade?.score)).toBe(30);
    expect(s2Grade?.termId).toBe(a.term1Id);
    expect(s2Grade?.status).toBe('draft');
    const graceLog = await raw.gradeChangeLogs.findFirst({
      where: { schoolId: a.schoolId, studentId: a.students[1], source: 'grace' },
      orderBy: { createdAt: 'desc' },
    });
    expect(graceLog).toBeTruthy();
    expect(Number(graceLog?.newScore)).toBe(30);

    // Sheet has secret numbers only; mapping is top-admin only.
    const sheet = await as(a.schoolId, () => control.sheet(a.schoolId, a.manager, batchId));
    expect(JSON.stringify(sheet)).not.toContain('Student');
    await expect(
      as(a.schoolId, () => control.mapping(a.schoolId, a.manager, batchId)),
    ).rejects.toThrow(/الإدارة العليا/);
  });

  it('exam results flow into the component grade scaled, with no duplicate', async () => {
    const exam = await as(a.schoolId, () =>
      examService.create(
        {
          name: 'Arabic quiz',
          nameAr: 'اختبار عربي',
          examType: 'Quiz' as any,
          subjectId: a.arabicId,
          classId: a.classId,
          academicYearId: a.yearId,
          examDate: '2026-11-20',
          startTime: '09:00:00',
          endTime: '10:00:00',
          duration: 60,
          totalMarks: 40,
          passingMarks: 20,
          termId: a.term1Id,
          componentId: examComponentId,
        },
        a.admin.userId,
        a.schoolId,
      ),
    );
    await as(a.schoolId, () =>
      examResults.recordSingleResult(exam.id, { studentId: a.students[0], score: 30 }, a.schoolId),
    );
    const grades = await raw.grades.findMany({
      where: { studentId: a.students[0], componentId: examComponentId, subjectId: a.arabicId },
    });
    expect(grades).toHaveLength(1);
    expect(Number(grades[0].score)).toBe(45); // 30/40 scaled to the 60-mark component
    expect(grades[0].examId).toBe(exam.id);
    const log = await raw.gradeChangeLogs.findFirst({
      where: { schoolId: a.schoolId, studentId: a.students[0], source: 'exam' },
      orderBy: { createdAt: 'desc' },
    });
    expect(Number(log?.newScore)).toBe(45);
  });

  it('homework grading flows into the component as average percent', async () => {
    const makeHomework = async (title: string, totalMarks: number) =>
      as(a.schoolId, () =>
        homeworkService.create(
          {
            subjectId: a.arabicId,
            classId: a.classId,
            title,
            description: 'واجب',
            dueDate: new Date(Date.now() + 86400000).toISOString(),
            totalMarks,
            termId: a.term1Id,
            componentId: courseworkId,
          },
          a.teacher1.userId,
          a.schoolId,
        ),
      );

    const hw1 = await makeHomework('Homework 1', 10);
    const sub1 = await raw.homeworkSubmissions.create({
      data: {
        schoolId: a.schoolId,
        homeworkId: hw1.id,
        studentId: a.students[1],
        submittedText: 'حل',
      },
    });
    await as(a.schoolId, () =>
      homeworkGrading.grade(sub1.id, { marksObtained: 8 }, a.teacher1.userId, a.schoolId),
    );
    let grade = await raw.grades.findFirst({
      where: { studentId: a.students[1], componentId: courseworkId, subjectId: a.arabicId },
    });
    expect(Number(grade?.score)).toBe(32); // 8/10 of the 40-mark component

    const hw2 = await makeHomework('Homework 2', 20);
    const sub2 = await raw.homeworkSubmissions.create({
      data: {
        schoolId: a.schoolId,
        homeworkId: hw2.id,
        studentId: a.students[1],
        submittedText: 'حل',
      },
    });
    await as(a.schoolId, () =>
      homeworkGrading.grade(sub2.id, { marksObtained: 15 }, a.teacher1.userId, a.schoolId),
    );
    grade = await raw.grades.findFirst({
      where: { studentId: a.students[1], componentId: courseworkId, subjectId: a.arabicId },
    });
    expect(Number(grade?.score)).toBe(31); // average(80%, 75%) of 40
  });

  it('policy copy/update keep component ids; recorded component cannot be deleted', async () => {
    const copied = await as(a.schoolId, () =>
      policies.copy(a.schoolId, a.admin, policyId, {
        academicYearId: a.yearId,
        termId: a.term2Id,
        gradeLevelId: a.gradeLevelId,
      }),
    );
    expect(copied.termId).toBe(a.term2Id);
    expect(copied.components).toHaveLength(2);
    expect(copied.components[0].id).not.toBe(courseworkId);

    const current = await as(a.schoolId, () => policies.get(a.schoolId, policyId));
    const updated = await as(a.schoolId, () =>
      policies.update(a.schoolId, a.admin, policyId, {
        name: current.name,
        academicYearId: a.yearId,
        termId: a.term1Id,
        gradeLevelId: a.gradeLevelId,
        passPercent: 50,
        secondRoundMaxFailed: 2,
        components: current.components,
        bands: current.bands,
      }),
    );
    expect(updated.version).toBe(current.version + 1);
    expect(updated.components.map((c: any) => c.id)).toEqual(
      current.components.map((c: any) => c.id),
    );

    await expect(
      as(a.schoolId, () =>
        policies.update(a.schoolId, a.admin, policyId, {
          academicYearId: a.yearId,
          termId: a.term1Id,
          gradeLevelId: a.gradeLevelId,
          components: [current.components[1]],
          bands: current.bands,
        }),
      ),
    ).rejects.toThrow(/لا يمكن حذف مكون مرصودة/);

    await expect(
      as(a.schoolId, () =>
        policies.create(a.schoolId, a.admin, {
          academicYearId: a.yearId,
          termId: a.term2Id,
          gradeLevelId: a.gradeLevelId,
          components: current.components.map((c: any) => ({
            name: c.name,
            nameAr: c.nameAr,
            maxScore: c.maxScore,
            weight: c.weight,
            displayOrder: c.displayOrder,
            sourceType: c.sourceType,
          })),
          bands: [
            { labelAr: 'ممتاز', minPercent: 80, maxPercent: 100 },
            { labelAr: 'جيد', minPercent: 0, maxPercent: 85 },
          ],
        }),
      ),
    ).rejects.toThrow(/متداخلان/);
  });

  it('two-school isolation on every assessment surface', async () => {
    const listB = await as(b.schoolId, () => policies.list(b.schoolId, {}));
    expect(listB).toHaveLength(0);
    await expect(as(b.schoolId, () => policies.get(b.schoolId, policyId))).rejects.toThrow(
      /غير موجودة/,
    );
    await expect(
      as(b.schoolId, () =>
        matrix.getMatrix(b.schoolId, b.admin, {
          classId: a.classId,
          subjectId: a.mathId,
          academicYearId: a.yearId,
          termId: a.term1Id,
        }),
      ),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(b.schoolId, () =>
        matrix.results(b.schoolId, b.admin, {
          classId: a.classId,
          academicYearId: a.yearId,
          termId: a.term1Id,
        }),
      ),
    ).rejects.toThrow(/غير موجودة/);
    const certA = await raw.certificates.findFirst({ where: { schoolId: a.schoolId } });
    await expect(
      as(b.schoolId, () => certificates.get(b.schoolId, b.admin, certA!.id)),
    ).rejects.toThrow(/غير موجودة/);
    const batchA = await raw.controlBatches.findFirst({ where: { schoolId: a.schoolId } });
    await expect(
      as(b.schoolId, () => control.getBatch(b.schoolId, b.admin, batchA!.id)),
    ).rejects.toThrow(/غير موجودة/);
    await expect(
      as(b.schoolId, () => control.mapping(b.schoolId, b.admin, batchA!.id)),
    ).rejects.toThrow(/غير موجودة/);
  });
});
