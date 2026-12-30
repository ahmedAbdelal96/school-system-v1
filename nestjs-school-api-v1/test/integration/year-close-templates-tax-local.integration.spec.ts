import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { YearCloseService } from '../../src/modules/academics/academic-years/services/year-close.service';
import { CountryTemplatesService } from '../../src/modules/platform/school-setup/country-templates.service';
import { TaxService } from '../../src/modules/platform/printing/services/tax.service';
import { decodeZatcaQrBase64 } from '../../src/modules/platform/printing/services/tax-calc';

/**
 * Year close + promotion + country templates + ZATCA/ETA tax
 * (إغلاق سنة وترحيل وقوالب بلد وضرائب) against a local PostgreSQL
 * test database: close-checks (hard block on unapproved grades,
 * confirmable incomplete, warn-only money/library/timetable),
 * promotion preview from published certificates (incomplete is not
 * fail, last grade graduates), atomic idempotent close with
 * documented exceptions and optional copy, history preserved,
 * country template applied twice on an empty school without
 * duplication, ZATCA QR TLV decode + Saudi/non-Saudi/defaulted
 * nationality treatments, ETA internal document fail-closed, and
 * two-school isolation on every surface.
 *
 *   RUN_YEAR_CLOSE_INTEGRATION=true \
 *     DATABASE_URL=postgresql://school_test:***@127.0.0.1:55432/school_test \
 *     npx jest --config=jest.config.ts \
 *       --testPathPatterns=test/integration/year-close-templates-tax-local.integration.spec.ts
 *
 * Setup uses a raw PrismaClient; assertions run through PrismaService
 * + TenantContextService (the production enforcement path).
 */
const run = process.env.RUN_YEAR_CLOSE_INTEGRATION === 'true' ? describe : describe.skip;

run('Year close, country templates and tax', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const suffix = randomUUID().slice(0, 8);
  const yearClose = new YearCloseService(prisma);
  const templates = new CountryTemplatesService(prisma);
  const tax = new TaxService(prisma);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenantContext.run(schoolId, fn);
  const admin = (userId: string) => ({ userId, roles: ['Admin'] });
  const teacher = (userId: string) => ({ userId, roles: ['Teacher'] });

  let a: any;
  let b: any;
  let c: any;

  const makeUser = (schoolId: string, name: string, nameAr: string) =>
    raw.users.create({
      data: {
        schoolId,
        fullName: `${name} ${suffix}`,
        nameAr,
        email: `${name.toLowerCase()}-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });

  beforeAll(async () => {
    // ---- School A: Saudi, full year-close scenario -------------------
    const schoolA = await raw.schools.create({
      data: {
        name: `Close School A ${suffix}`,
        nameAr: 'مدارس الإغلاق الأهلية',
        currency: 'SAR',
        countryCode: 'SA',
        address: 'الرياض',
      },
    });
    const adminA = await makeUser(schoolA.id, 'AdminA', 'مدير أ');
    const teacherA = await makeUser(schoolA.id, 'TeacherA', 'معلم أ');

    const grade5 = await raw.gradeLevels.create({
      data: {
        schoolId: schoolA.id,
        name: 'Grade 5',
        nameAr: 'الصف الخامس',
        code: `G5-${suffix}`,
        displayOrder: 5,
      },
    });
    const grade6 = await raw.gradeLevels.create({
      data: {
        schoolId: schoolA.id,
        name: 'Grade 6',
        nameAr: 'الصف السادس',
        code: `G6-${suffix}`,
        displayOrder: 6,
      },
    });
    const grade7 = await raw.gradeLevels.create({
      data: {
        schoolId: schoolA.id,
        name: 'Grade 7',
        nameAr: 'الصف السابع',
        code: `G7-${suffix}`,
        displayOrder: 7,
      },
    });
    const class5 = await raw.classes.create({
      data: {
        schoolId: schoolA.id,
        name: '5/A',
        nameAr: 'الصف الخامس / أ',
        gradeLevelId: grade5.id,
      },
    });
    const class6 = await raw.classes.create({
      data: {
        schoolId: schoolA.id,
        name: '6/A',
        nameAr: 'الصف السادس / أ',
        gradeLevelId: grade6.id,
      },
    });
    const class7 = await raw.classes.create({
      data: {
        schoolId: schoolA.id,
        name: '7/A',
        nameAr: 'الصف السابع / أ',
        gradeLevelId: grade7.id,
      },
    });
    const subject = await raw.subjects.create({
      data: { schoolId: schoolA.id, name: 'Math', nameAr: 'رياضيات', code: `MATH-${suffix}` },
    });
    const year = await raw.academicYears.create({
      data: {
        schoolId: schoolA.id,
        name: `2026/2027-${suffix}`,
        nameAr: '2026/2027',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    const term1 = await raw.academicTerms.create({
      data: {
        schoolId: schoolA.id,
        academicYearId: year.id,
        name: 'Term 1',
        nameAr: 'الفصل الأول',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-01-31'),
        status: 'closed',
      },
    });
    const term2 = await raw.academicTerms.create({
      data: {
        schoolId: schoolA.id,
        academicYearId: year.id,
        name: 'Term 2',
        nameAr: 'الفصل الثاني',
        startDate: new Date('2027-02-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });

    const makeStudent = async (
      name: string,
      nameAr: string,
      grade: any,
      klass: any,
      nationality: string | null,
      resultStatus: string | null,
      percent: number | null,
    ) => {
      const user = await makeUser(schoolA.id, name, nameAr);
      const student = await raw.students.create({
        data: {
          schoolId: schoolA.id,
          userId: user.id,
          gradeLevelId: grade.id,
          classId: klass.id,
          nationality,
        },
      });
      await raw.studentAcademicYears.create({
        data: {
          schoolId: schoolA.id,
          studentId: student.id,
          academicYearId: year.id,
          gradeLevelId: grade.id,
          classId: klass.id,
          placementStatus: 'assigned',
        },
      });
      if (resultStatus) {
        await raw.certificates.create({
          data: {
            schoolId: schoolA.id,
            studentId: student.id,
            classId: klass.id,
            gradeLevelId: grade.id,
            academicYearId: year.id,
            termId: term2.id,
            status: 'published',
            resultStatus,
            percent,
            snapshot: { student: { name: nameAr } },
          },
        });
      }
      return student;
    };

    const promoted = await makeStudent(
      'Promoted',
      'طالب مرحّل',
      grade5,
      class5,
      'سعودي',
      'pass',
      90,
    );
    const secondRound = await makeStudent(
      'Second',
      'طالب دور ثانٍ',
      grade5,
      class5,
      'سعودي',
      'second_round',
      55,
    );
    const repeat = await makeStudent('Repeat', 'طالب معيد', grade5, class5, 'مصري', 'fail', 30);
    const incomplete = await makeStudent(
      'Incomplete',
      'طالب ناقص',
      grade5,
      class5,
      null,
      null,
      null,
    );
    const exceptionStudent = await makeStudent(
      'Exception',
      'طالب استثناء',
      grade5,
      class5,
      'سعودي',
      'fail',
      40,
    );
    const graduated = await makeStudent(
      'Graduated',
      'طالب متخرج',
      grade7,
      class7,
      'سعودي',
      'pass',
      88,
    );

    // Draft grade: hard block until approved/published.
    const draftGrade = await raw.grades.create({
      data: {
        schoolId: schoolA.id,
        studentId: promoted.id,
        subjectId: subject.id,
        classId: class5.id,
        academicYearId: year.id,
        termId: term2.id,
        score: 80,
        maxScore: 100,
        status: 'draft',
        examType: `final-${suffix}`,
      },
    });

    // Copy sources: curriculum, assignment, published timetable, fee structure.
    await raw.gradeLevelCurriculum.create({
      data: {
        schoolId: schoolA.id,
        gradeLevelId: grade5.id,
        academicYearId: year.id,
        subjectId: subject.id,
        weeklyPeriods: 5,
      },
    });
    const assignment = await raw.classSubjects.create({
      data: {
        schoolId: schoolA.id,
        classId: class5.id,
        subjectId: subject.id,
        teacherId: teacherA.id,
        academicYearId: year.id,
        weeklyPeriods: 5,
      },
    });
    const dayStructure = await raw.timetableDayStructures.create({
      data: {
        schoolId: schoolA.id,
        name: `Day ${suffix}`,
        workingDays: ['Sunday'],
        isDefault: true,
      },
    });
    const publishedVersion = await raw.timetableVersions.create({
      data: {
        schoolId: schoolA.id,
        classId: class5.id,
        academicYearId: year.id,
        dayStructureId: dayStructure.id,
        status: 'published',
        versionNumber: 1,
      },
    });
    await raw.timetableVersionEntries.create({
      data: {
        schoolId: schoolA.id,
        versionId: publishedVersion.id,
        dayOfWeek: 'Sunday',
        periodOrder: 1,
        teachingAssignmentId: assignment.id,
        subjectId: subject.id,
        teacherId: teacherA.id,
      },
    });
    await raw.timetableVersions.create({
      data: {
        schoolId: schoolA.id,
        classId: class6.id,
        academicYearId: year.id,
        dayStructureId: dayStructure.id,
        status: 'draft',
        versionNumber: 1,
      },
    });
    const feeStructure = await raw.feeStructures.create({
      data: {
        schoolId: schoolA.id,
        academicYearId: year.id,
        scope: 'School',
        feeType: 'الرسوم الدراسية',
        title: 'Tuition',
        titleAr: 'الرسوم الدراسية',
        amount: 1150,
        currency: 'SAR',
      },
    });

    const makeInvoice = (studentId: string, number: string) =>
      raw.feeInvoices.create({
        data: {
          schoolId: schoolA.id,
          studentId,
          academicYearId: year.id,
          structureId: feeStructure.id,
          invoiceNumber: number,
          title: 'الرسوم الدراسية',
          totalAmount: 1150,
          balanceAmount: 1150,
          status: 'Overdue',
          issueDate: new Date('2026-09-15'),
          dueDate: new Date('2026-10-01'),
          currency: 'SAR',
        },
      });
    const invoiceSaudi = await makeInvoice(promoted.id, `INV-SA-${suffix}`);
    const invoiceNonSaudi = await makeInvoice(repeat.id, `INV-NS-${suffix}`);
    const invoiceUnknown = await makeInvoice(incomplete.id, `INV-UN-${suffix}`);

    const book = await raw.libraryBooks.create({
      data: { schoolId: schoolA.id, title: 'Book', titleAr: 'كتاب', isbn: `ISBN-${suffix}` },
    });
    await raw.borrowRecords.create({
      data: {
        schoolId: schoolA.id,
        studentId: promoted.id,
        bookId: book.id,
        borrowDate: new Date('2026-10-01'),
        expectedReturnDate: new Date('2026-10-15'),
        returnDate: null,
        status: 'borrowed',
      },
    });

    a = {
      schoolId: schoolA.id,
      admin: admin(adminA.id),
      teacher: teacher(teacherA.id),
      yearId: year.id,
      term1Id: term1.id,
      term2Id: term2.id,
      grade5,
      grade6,
      grade7,
      class5,
      class6,
      class7,
      promoted,
      secondRound,
      repeat,
      incomplete,
      exceptionStudent,
      graduated,
      draftGradeId: draftGrade.id,
      invoiceSaudi,
      invoiceNonSaudi,
      invoiceUnknown,
    };

    // ---- School B: Egypt, ETA + isolation ----------------------------
    const schoolB = await raw.schools.create({
      data: {
        name: `Tax School B ${suffix}`,
        nameAr: 'مدرسة الضريبة المصرية',
        currency: 'EGP',
        countryCode: 'EG',
        address: 'القاهرة',
      },
    });
    const adminB = await makeUser(schoolB.id, 'AdminB', 'مدير ب');
    const studentUserB = await makeUser(schoolB.id, 'StudentB', 'طالب مصري');
    const studentB = await raw.students.create({
      data: { schoolId: schoolB.id, userId: studentUserB.id, nationality: 'مصري' },
    });
    const invoiceB = await raw.feeInvoices.create({
      data: {
        schoolId: schoolB.id,
        studentId: studentB.id,
        invoiceNumber: `INV-EG-${suffix}`,
        title: 'المصروفات الدراسية',
        totalAmount: 11400,
        balanceAmount: 11400,
        status: 'Open',
        issueDate: new Date('2026-09-15'),
        dueDate: new Date('2026-10-01'),
        currency: 'EGP',
      },
    });
    const yearB = await raw.academicYears.create({
      data: {
        schoolId: schoolB.id,
        name: `2026/2027-B-${suffix}`,
        nameAr: '2026/2027',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    b = { schoolId: schoolB.id, admin: admin(adminB.id), invoiceB, yearId: yearB.id };

    // ---- School C: empty, country template ---------------------------
    const schoolC = await raw.schools.create({
      data: {
        name: `Template School C ${suffix}`,
        nameAr: 'مدرسة القالب',
        currency: 'EGP',
        countryCode: 'EG',
      },
    });
    const adminC = await makeUser(schoolC.id, 'AdminC', 'مدير ج');
    c = { schoolId: schoolC.id, admin: admin(adminC.id) };
  });

  afterAll(async () => {
    await raw.$disconnect();
    await prisma.$disconnect();
  });

  it('close-checks: hard block, confirmable incomplete, warn-only findings', async () => {
    const result = await as(a.schoolId, () => yearClose.closeChecks(a.schoolId, a.admin, a.yearId));
    const byKey = Object.fromEntries(result.checks.map((check: any) => [check.key, check]));
    expect(byKey.grades_unapproved).toMatchObject({ status: 'block', count: 1 });
    expect(byKey.certificates_unpublished).toMatchObject({ status: 'block', count: 1 });
    expect(byKey.students_without_result).toMatchObject({ status: 'block', count: 1 });
    expect(byKey.invoices_open.status).toBe('warn');
    expect(byKey.invoices_open.count).toBe(3);
    expect(byKey.library_overdue).toMatchObject({ status: 'warn', count: 1 });
    expect(byKey.timetables_unpublished).toMatchObject({ status: 'warn', count: 1 });
    expect(result.canClose).toBe(false);
    expect(result.copyPreview).toEqual({
      curriculum: 1,
      assignments: 1,
      timetableDraft: 1,
      feeStructure: 1,
    });

    await expect(
      as(a.schoolId, () => yearClose.closeChecks(a.schoolId, a.teacher, a.yearId)),
    ).rejects.toThrow(/صلاحيات إدارة المدرسة/);
  });

  it('promotion-preview: computed from published certificates, incomplete is not fail', async () => {
    const preview = await as(a.schoolId, () =>
      yearClose.promotionPreview(a.schoolId, a.admin, a.yearId),
    );
    expect(preview.counts).toEqual({
      promoted: 1,
      secondRound: 1,
      repeat: 2,
      graduated: 1,
      incomplete: 1,
      total: 6,
    });
    expect(preview.lists.promoted[0]).toMatchObject({
      studentId: a.promoted.id,
      percentage: 90,
      status: 'promoted',
    });
    expect(preview.lists.graduated[0].studentId).toBe(a.graduated.id);
    expect(preview.lists.incomplete[0].studentId).toBe(a.incomplete.id);
    expect(preview.lists.incomplete[0].percentage).toBeNull();
  });

  it('close refuses unapproved grades, then refuses unconfirmed incomplete', async () => {
    const body = {
      targetYear: {
        name: `2027/2028-${suffix}`,
        nameAr: '2027/2028',
        startDate: '2027-09-01',
        endDate: '2028-06-30',
        terms: [
          { name: 'Term 1', nameAr: 'الفصل الأول', startDate: '2027-09-01', endDate: '2028-01-31' },
          {
            name: 'Term 2',
            nameAr: 'الفصل الثاني',
            startDate: '2028-02-01',
            endDate: '2028-06-30',
          },
        ],
      },
      exceptions: [
        {
          studentId: a.exceptionStudent.id,
          decision: 'promote' as const,
          reasonAr: 'قرار مجلس الإدارة',
        },
      ],
      copy: { curriculum: true, assignments: true, timetableDraft: true, feeStructure: true },
      confirmIncomplete: true,
    };
    await expect(
      as(a.schoolId, () => yearClose.close(a.schoolId, a.admin, a.yearId, body)),
    ).rejects.toThrow(/درجة غير معتمدة/);

    await raw.grades.update({ where: { id: a.draftGradeId }, data: { status: 'published' } });
    await expect(
      as(a.schoolId, () =>
        yearClose.close(a.schoolId, a.admin, a.yearId, { ...body, confirmIncomplete: false }),
      ),
    ).rejects.toThrow(/بلا نتيجة مكتملة/);

    // Nothing was created by the refused attempts (atomicity).
    const years = await raw.academicYears.count({ where: { schoolId: a.schoolId } });
    expect(years).toBe(1);
  });

  it('close executes atomically: enrollments, graduation, copy, archive, record', async () => {
    const result = await as(a.schoolId, () =>
      yearClose.close(a.schoolId, a.admin, a.yearId, {
        targetYear: {
          name: `2027/2028-${suffix}`,
          nameAr: '2027/2028',
          startDate: '2027-09-01',
          endDate: '2028-06-30',
          terms: [
            {
              name: 'Term 1',
              nameAr: 'الفصل الأول',
              startDate: '2027-09-01',
              endDate: '2028-01-31',
            },
            {
              name: 'Term 2',
              nameAr: 'الفصل الثاني',
              startDate: '2028-02-01',
              endDate: '2028-06-30',
            },
          ],
        },
        exceptions: [
          {
            studentId: a.exceptionStudent.id,
            decision: 'promote' as const,
            reasonAr: 'قرار مجلس الإدارة',
          },
        ],
        copy: { curriculum: true, assignments: true, timetableDraft: true, feeStructure: true },
        confirmIncomplete: true,
      }),
    );
    expect(result.alreadyClosed).toBe(false);
    expect(result.counts).toEqual({
      promoted: 2,
      secondRound: 1,
      repeat: 1,
      graduated: 1,
      incomplete: 1,
      total: 6,
    });
    expect(result.targetYear.status).toBe('active');
    expect(result.copyCounts).toMatchObject({
      curriculum: 1,
      assignments: 1,
      timetableVersions: 1,
      timetableEntries: 1,
      timetableEntriesSkipped: 0,
      feeStructures: 1,
    });
    const targetYearId = result.targetYear.id;
    a.targetYearId = targetYearId;
    a.closeRecordId = result.closeRecord.id;

    const enrollmentOf = (studentId: string) =>
      raw.studentAcademicYears.findFirst({
        where: { schoolId: a.schoolId, academicYearId: targetYearId, studentId },
      });
    const promotedEnrollment = await enrollmentOf(a.promoted.id);
    expect(promotedEnrollment).toMatchObject({
      gradeLevelId: a.grade6.id,
      classId: a.class6.id,
      placementStatus: 'assigned',
    });
    const repeatEnrollment = await enrollmentOf(a.repeat.id);
    expect(repeatEnrollment).toMatchObject({
      gradeLevelId: a.grade5.id,
      classId: a.class5.id,
      placementStatus: 'assigned',
    });
    const secondEnrollment = await enrollmentOf(a.secondRound.id);
    expect(secondEnrollment).toMatchObject({
      gradeLevelId: a.grade6.id,
      classId: null,
      placementStatus: 'second_round',
    });
    const exceptionEnrollment = await enrollmentOf(a.exceptionStudent.id);
    expect(exceptionEnrollment?.gradeLevelId).toBe(a.grade6.id);
    expect(await enrollmentOf(a.graduated.id)).toBeNull();
    expect(await enrollmentOf(a.incomplete.id)).toBeNull();

    const graduatedStudent = await raw.students.findUnique({ where: { id: a.graduated.id } });
    expect(graduatedStudent?.status).toBe('Graduated');

    const sourceYear = await raw.academicYears.findUnique({ where: { id: a.yearId } });
    expect(sourceYear?.status).toBe('closed');
    const sourceTerms = await raw.academicTerms.findMany({ where: { academicYearId: a.yearId } });
    expect(sourceTerms.every((term) => term.status === 'closed')).toBe(true);

    // History preserved: source enrollments, certificates, grades intact.
    expect(
      await raw.studentAcademicYears.count({
        where: { schoolId: a.schoolId, academicYearId: a.yearId },
      }),
    ).toBe(6);
    expect(await raw.certificates.count({ where: { schoolId: a.schoolId } })).toBe(5);
    expect(
      await raw.studentAcademicYears.count({
        where: { schoolId: a.schoolId, studentId: a.promoted.id },
      }),
    ).toBe(2);
    const history = await raw.studentPlacementHistory.findMany({
      where: { schoolId: a.schoolId },
      select: { action: true },
    });
    expect(history.map((row) => row.action).sort()).toEqual(
      ['graduate', 'promote', 'promote', 'repeat', 'second_round'].sort(),
    );

    const record = await as(a.schoolId, () => yearClose.closeRecord(a.schoolId, a.admin, a.yearId));
    expect(record).toMatchObject({
      id: a.closeRecordId,
      targetAcademicYearId: targetYearId,
      confirmIncomplete: true,
    });
    expect(record.exceptions).toHaveLength(1);
    expect(record.checksSnapshot.length).toBe(6);
  });

  it('re-closing is idempotent: same record, no duplicate enrollments', async () => {
    const before = await raw.studentAcademicYears.count({
      where: { schoolId: a.schoolId, academicYearId: a.targetYearId },
    });
    const again = await as(a.schoolId, () =>
      yearClose.close(a.schoolId, a.admin, a.yearId, {
        targetYearId: a.targetYearId,
      }),
    );
    expect(again.alreadyClosed).toBe(true);
    expect(again.closeRecord.id).toBe(a.closeRecordId);
    const after = await raw.studentAcademicYears.count({
      where: { schoolId: a.schoolId, academicYearId: a.targetYearId },
    });
    expect(after).toBe(before);
  });

  it('country template applies on an empty school and re-applying creates nothing', async () => {
    const list = templates.list(c.admin);
    expect(list.map((template) => template.code)).toEqual(['EG', 'SA', 'GULF']);

    const body = {
      templateCode: 'EG' as const,
      year: {
        name: `2026/2027-C-${suffix}`,
        nameAr: '2026/2027',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
      },
      stages: [
        {
          nameAr: 'الابتدائية',
          grades: [
            { nameAr: 'الصف الأول الابتدائي', sections: 2 },
            { nameAr: 'الصف الثاني الابتدائي', sections: 2 },
          ],
        },
        { nameAr: 'الإعدادية', grades: [{ nameAr: 'الصف الأول الإعدادي', sections: 1 }] },
      ],
      feeTypes: [{ nameAr: 'المصروفات الدراسية', amount: 10000 }],
    };
    const applied = await as(c.schoolId, () => templates.apply(c.schoolId, c.admin, body));
    expect(applied.year.status).toBe('active');
    expect(applied.counts).toEqual({
      terms: 2,
      gradeLevels: 3,
      classes: 5,
      subjects: 9,
      curriculum: 27,
      policies: 6,
      feeStructures: 1,
      dayStructures: 1,
    });
    const periods = await raw.timetableDayPeriods.count({ where: { schoolId: c.schoolId } });
    expect(periods).toBe(8); // 7 periods + break
    const settings = await raw.schoolSettings.findUnique({ where: { schoolId: c.schoolId } });
    expect(settings?.periodCount).toBe(7);

    const again = await as(c.schoolId, () => templates.apply(c.schoolId, c.admin, body));
    expect(again.counts).toEqual({
      terms: 0,
      gradeLevels: 0,
      classes: 0,
      subjects: 0,
      curriculum: 0,
      policies: 0,
      feeStructures: 0,
      dayStructures: 0,
    });
    expect(again.reused.gradeLevels).toBe(3);
    expect(await raw.gradeLevels.count({ where: { schoolId: c.schoolId } })).toBe(3);
    expect(await raw.classes.count({ where: { schoolId: c.schoolId } })).toBe(5);
  });

  it('ZATCA: fail-closed without VAT number, then Saudi/non-Saudi/defaulted invoices', async () => {
    const defaults = await as(a.schoolId, () => tax.getSettings(a.schoolId, a.admin));
    expect(defaults).toMatchObject({ country: 'SA', vatRate: 15, configured: false });

    await expect(
      as(a.schoolId, () => tax.taxInvoice(a.schoolId, a.admin, a.invoiceSaudi.id)),
    ).rejects.toThrow(/الرقم الضريبي/);

    await expect(
      as(a.schoolId, () =>
        tax.updateSettings(a.schoolId, a.admin, {
          country: 'SA',
          vatNumber: '123',
          vatRate: 15,
          saudiTreatment: 'exempt',
          nonSaudiTreatment: 'standard',
        }),
      ),
    ).rejects.toThrow(/15 رقمًا/);

    const saved = await as(a.schoolId, () =>
      tax.updateSettings(a.schoolId, a.admin, {
        country: 'SA',
        vatNumber: '300000000000003',
        vatRate: 15,
        saudiTreatment: 'exempt',
        nonSaudiTreatment: 'standard',
        eta: { enabled: false },
      }),
    );
    expect(saved).toMatchObject({ country: 'SA', vatNumber: '300000000000003', configured: true });

    const saudi = await as(a.schoolId, () =>
      tax.taxInvoice(a.schoolId, a.admin, a.invoiceSaudi.id),
    );
    expect(saudi.buyer).toMatchObject({ isSaudi: true, nationalitySource: 'student' });
    expect(saudi).toMatchObject({
      subtotal: 1150,
      vatTotal: 0,
      total: 1150,
      taxTreatment: 'exempt',
    });
    expect(decodeZatcaQrBase64(saudi.zatcaQrBase64!)).toMatchObject({
      1: 'مدارس الإغلاق الأهلية',
      2: '300000000000003',
      4: '1150.00',
      5: '0.00',
    });

    const nonSaudi = await as(a.schoolId, () =>
      tax.taxInvoice(a.schoolId, a.admin, a.invoiceNonSaudi.id),
    );
    expect(nonSaudi.buyer).toMatchObject({ isSaudi: false, nationality: 'مصري' });
    expect(nonSaudi).toMatchObject({
      subtotal: 1000,
      vatTotal: 150,
      total: 1150,
      taxTreatment: 'standard',
    });
    expect(nonSaudi.lines[0]).toMatchObject({ vatRate: 15, vatAmount: 150 });
    const qrFields = decodeZatcaQrBase64(nonSaudi.zatcaQrBase64!);
    expect(qrFields[4]).toBe('1150.00');
    expect(qrFields[5]).toBe('150.00');
    expect(qrFields[3]).toBe(nonSaudi.issuedAt);

    const unknown = await as(a.schoolId, () =>
      tax.taxInvoice(a.schoolId, a.admin, a.invoiceUnknown.id),
    );
    expect(unknown.buyer).toMatchObject({
      isSaudi: true,
      nationalitySource: 'default',
      isSaudiDefaulted: true,
    });
    expect(unknown.buyer.nationalityNoteAr).toContain('غير مسجلة');
  });

  it('ETA: internal document, not_configured until enabled with seller identity', async () => {
    const before = await as(b.schoolId, () => tax.taxInvoice(b.schoolId, b.admin, b.invoiceB.id));
    expect(before.zatcaQrBase64).toBeNull();
    expect(before.eta.status).toBe('not_configured');
    expect(before.eta.document).toMatchObject({ internal: true, submitted: false });

    await expect(
      as(b.schoolId, () =>
        tax.updateSettings(b.schoolId, b.admin, {
          country: 'EG',
          vatRate: 14,
          saudiTreatment: 'exempt',
          nonSaudiTreatment: 'standard',
          eta: { enabled: true },
        }),
      ),
    ).rejects.toThrow(/الرقم الضريبي للبائع/);

    await as(b.schoolId, () =>
      tax.updateSettings(b.schoolId, b.admin, {
        country: 'EG',
        vatRate: 14,
        saudiTreatment: 'exempt',
        nonSaudiTreatment: 'standard',
        eta: {
          sellerTaxId: '123456789',
          sellerNameAr: 'مدرسة الضريبة المصرية',
          activityCode: '8520',
          branchCode: '0',
          enabled: true,
        },
      }),
    );
    const ready = await as(b.schoolId, () => tax.taxInvoice(b.schoolId, b.admin, b.invoiceB.id));
    expect(ready.eta.status).toBe('ready');
    expect(ready.eta.document).toMatchObject({
      internal: true,
      submitted: false,
      seller: { taxId: '123456789', activityCode: '8520' },
    });
  });

  it('two-school isolation on every new surface', async () => {
    await expect(
      as(a.schoolId, () => yearClose.closeChecks(a.schoolId, a.admin, b.yearId)),
    ).rejects.toThrow(/غير موجودة في هذه المدرسة/);
    await expect(
      as(a.schoolId, () => tax.taxInvoice(a.schoolId, a.admin, b.invoiceB.id)),
    ).rejects.toThrow(/غير موجودة في هذه المدرسة/);
    const recordB = await as(b.schoolId, () =>
      yearClose.closeRecord(b.schoolId, b.admin, b.yearId),
    );
    expect(recordB).toBeNull();
    const settingsB = await as(b.schoolId, () => tax.getSettings(b.schoolId, b.admin));
    expect(settingsB.country).toBe('EG');
  });
});
