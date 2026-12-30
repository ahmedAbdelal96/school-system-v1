import { randomUUID } from 'crypto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { SchoolTodayService } from '../../src/modules/platform/dashboard/school-today.service';
import { DashboardService } from '../../src/modules/platform/dashboard/dashboard.service';
import { StudentProfile360Service } from '../../src/modules/people/students/services/student-profile360.service';

/**
 * School-today overview + student file from day one, against a real local
 * PostgreSQL database with all migrations applied from scratch.
 *
 *   RUN_SCHOOL_TODAY_TEST=true DATABASE_URL=postgresql://…@127.0.0.1:…/…_test
 *
 * Seeds two schools with deliberately overlapping names/numbers and asserts
 * exact computed figures, role masking, cursor paging past 50 events back
 * to admission day, cross-school isolation on every new endpoint, and that
 * hard-deleting a student/homework/exam with history is refused by FK
 * RESTRICT. Seeded rows are left in the disposable test database (the
 * RESTRICT rules intentionally make cascade cleanup of history impossible).
 */
const run = process.env.RUN_SCHOOL_TODAY_TEST === 'true' ? describe : describe.skip;

const NOW = new Date('2026-12-30T12:00:00.000Z');
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const at = (iso: string) => new Date(iso);

run('School today + student profile360/timeline-v2 (local PostgreSQL)', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const todayService = new SchoolTodayService(prisma as any);
  const profileService = new StudentProfile360Service(prisma as any);
  const dashboardService = new DashboardService(
    { countByRole: jest.fn() } as any,
    prisma as any,
    { get: jest.fn(), set: jest.fn() } as any,
  );

  const suffix = randomUUID().slice(0, 8);
  const ids: Record<string, string> = {};
  let schoolA: string;
  let schoolB: string;
  let studentA1: string;
  let studentB1: string;

  const user = async (schoolId: string, fullName: string, nameAr?: string) =>
    raw.users.create({
      data: {
        schoolId,
        fullName,
        nameAr: nameAr ?? '',
        email: `${fullName.replace(/\W+/g, '.').toLowerCase()}.${schoolId.slice(0, 8)}.${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });

  const asSchool = <T>(schoolId: string, fn: () => Promise<T>): Promise<T> =>
    tenantContext.run(schoolId, fn);

  const adminA = () => ({
    sub: ids.adminUser,
    schoolId: schoolA,
    roles: ['Admin'],
    permissions: ['VIEW_STUDENTS', 'finance:reports:read'],
  });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('School-today integration test requires a local test database');
    }

    // ------------------------------------------------------------------ A
    const a = await raw.schools.create({
      data: { name: `Today School A ${suffix}`, currency: 'SAR' },
    });
    schoolA = a.id;
    await raw.schoolSettings.create({
      data: {
        schoolId: schoolA,
        currency: 'SAR',
        timezone: 'UTC',
        maxTeacherWeeklyPeriods: 7,
      },
    });
    const prevYear = await raw.academicYears.create({
      data: {
        schoolId: schoolA,
        name: '2025/2026',
        startDate: day('2025-09-01'),
        endDate: day('2026-06-30'),
        status: 'closed',
      },
    });
    const year = await raw.academicYears.create({
      data: {
        schoolId: schoolA,
        name: '2026/2027',
        startDate: day('2026-09-01'),
        endDate: day('2027-06-30'),
        status: 'active',
      },
    });
    ids.prevYear = prevYear.id;
    ids.year = year.id;
    const prevTerm = await raw.academicTerms.create({
      data: {
        schoolId: schoolA,
        academicYearId: prevYear.id,
        name: 'Term 2',
        startDate: day('2026-01-15'),
        endDate: day('2026-06-30'),
      },
    });

    const g1 = await raw.gradeLevels.create({
      data: { schoolId: schoolA, name: 'Grade 1', nameAr: 'الصف الأول', code: `G1-${suffix}` },
    });
    const g2 = await raw.gradeLevels.create({
      data: {
        schoolId: schoolA,
        name: 'Grade 2',
        nameAr: 'الصف الثاني',
        code: `G2-${suffix}`,
        displayOrder: 1,
      },
    });
    const c1a = await raw.classes.create({
      data: { schoolId: schoolA, name: '1-A', gradeLevelId: g1.id, maxStudents: 30 },
    });
    const c1b = await raw.classes.create({
      data: { schoolId: schoolA, name: '1-B', gradeLevelId: g1.id, maxStudents: 30 },
    });
    const c2a = await raw.classes.create({
      data: { schoolId: schoolA, name: '2-A', gradeLevelId: g2.id, maxStudents: null },
    });
    ids.c1a = c1a.id;
    ids.c2a = c2a.id;
    ids.g1 = g1.id;

    const math = await raw.subjects.create({
      data: { schoolId: schoolA, name: 'Math', nameAr: 'رياضيات', code: `MATH-${suffix}` },
    });
    const arabic = await raw.subjects.create({
      data: { schoolId: schoolA, name: 'Arabic', nameAr: 'لغة عربية', code: `AR-${suffix}` },
    });
    const science = await raw.subjects.create({
      data: { schoolId: schoolA, name: 'Science', nameAr: 'علوم', code: `SCI-${suffix}` },
    });
    ids.math = math.id;

    await raw.gradeLevelCurriculum.createMany({
      data: [
        {
          schoolId: schoolA,
          gradeLevelId: g1.id,
          academicYearId: year.id,
          subjectId: math.id,
          weeklyPeriods: 5,
        },
        {
          schoolId: schoolA,
          gradeLevelId: g1.id,
          academicYearId: year.id,
          subjectId: arabic.id,
          weeklyPeriods: 5,
        },
        {
          schoolId: schoolA,
          gradeLevelId: g2.id,
          academicYearId: year.id,
          subjectId: science.id,
          weeklyPeriods: 4,
        },
      ],
    });

    const adminUser = await user(schoolA, 'Admin A');
    ids.adminUser = adminUser.id;
    const teacher1User = await user(schoolA, 'Teacher One', 'المعلم الأول');
    const teacher2User = await user(schoolA, 'Teacher Two', 'المعلم الثاني');
    const teacher1 = await raw.teachers.create({
      data: { schoolId: schoolA, userId: teacher1User.id },
    });
    ids.teacher1 = teacher1.id;
    await raw.classSubjects.createMany({
      data: [
        {
          schoolId: schoolA,
          classId: c1a.id,
          subjectId: math.id,
          teacherId: teacher1User.id,
          academicYearId: year.id,
          weeklyPeriods: 5,
        },
        {
          schoolId: schoolA,
          classId: c1a.id,
          subjectId: arabic.id,
          teacherId: teacher1User.id,
          academicYearId: year.id,
          weeklyPeriods: 3,
        },
        {
          schoolId: schoolA,
          classId: c1b.id,
          subjectId: math.id,
          teacherId: teacher2User.id,
          academicYearId: year.id,
          weeklyPeriods: 5,
        },
        {
          schoolId: schoolA,
          classId: c1b.id,
          subjectId: arabic.id,
          teacherId: teacher2User.id,
          academicYearId: year.id,
          weeklyPeriods: 5,
        },
      ],
    });

    // Students s1..s6 placed, s7 pending placement, s8 in grade 2.
    const studentRows: Record<string, { id: string; userId: string }> = {};
    const placements: Array<[string, string, string | null]> = [
      ['s1', g1.id, c1a.id],
      ['s2', g1.id, c1a.id],
      ['s3', g1.id, c1a.id],
      ['s4', g1.id, c1a.id],
      ['s5', g1.id, c1a.id],
      ['s6', g1.id, c1b.id],
      ['s7', g1.id, null],
      ['s8', g2.id, c2a.id],
    ];
    for (const [key, gradeLevelId, classId] of placements) {
      const u = await user(schoolA, `Student ${key.toUpperCase()}`, `طالب ${key}`);
      const s = await raw.students.create({
        data: {
          schoolId: schoolA,
          userId: u.id,
          gradeLevelId,
          classId,
          studentCode: `ST-${key}-${suffix}`,
          admissionNumber: `ADM-${key}-${suffix}`,
          status: 'Active',
          createdAt: key === 's1' ? day('2025-08-15') : day('2026-08-20'),
        },
      });
      studentRows[key] = { id: s.id, userId: u.id };
      await raw.studentAcademicYears.create({
        data: {
          schoolId: schoolA,
          studentId: s.id,
          academicYearId: year.id,
          gradeLevelId,
          classId,
          status: 'Active',
          placementStatus: classId ? 'assigned' : 'pending',
          enrolledAt: day('2026-09-01'),
        },
      });
    }
    studentA1 = studentRows.s1.id;
    ids.s2 = studentRows.s2.id;
    ids.s4 = studentRows.s4.id;
    ids.s8 = studentRows.s8.id;
    // s1 also enrolled last year (profile years = 2).
    await raw.studentAcademicYears.create({
      data: {
        schoolId: schoolA,
        studentId: studentA1,
        academicYearId: prevYear.id,
        gradeLevelId: g1.id,
        classId: c1a.id,
        status: 'Active',
        placementStatus: 'assigned',
        enrolledAt: day('2025-09-01'),
      },
    });

    const parentUser = await user(schoolA, 'Parent One', 'ولي أمر واحد');
    ids.parentUser = parentUser.id;
    const parent = await raw.parents.create({ data: { schoolId: schoolA, userId: parentUser.id } });
    ids.parent = parent.id;
    await raw.parentStudents.create({
      data: { schoolId: schoolA, parentId: parentUser.id, studentId: studentA1, isPrimary: true },
    });

    // Attendance: today + s1 history last year.
    const mark = async (
      studentId: string,
      classId: string | null,
      academicYearId: string,
      date: string,
      status: 'Present' | 'Absent' | 'Late' | 'Excused',
    ) =>
      raw.attendance.create({
        data: {
          sessionId: randomUUID(),
          schoolId: schoolA,
          studentId,
          contextType: 'DAILY_MOVEMENT',
          eventType: 'CheckIn',
          timestamp: at(`${date}T07:30:00.000Z`),
          attendanceDate: day(date),
          academicYearId,
          classId,
          status,
        },
      });
    await mark(studentRows.s1.id, c1a.id, year.id, '2026-12-30', 'Present');
    await mark(studentRows.s2.id, c1a.id, year.id, '2026-12-30', 'Present');
    await mark(studentRows.s3.id, c1a.id, year.id, '2026-12-30', 'Late');
    await mark(studentRows.s4.id, c1a.id, year.id, '2026-12-30', 'Absent');
    await mark(studentRows.s5.id, c1a.id, year.id, '2026-12-30', 'Excused');
    await mark(studentRows.s6.id, c1b.id, year.id, '2026-12-30', 'Present');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-01', 'Present');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-02', 'Present');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-03', 'Present');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-04', 'Absent');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-05', 'Excused');
    await mark(studentA1, c1a.id, prevYear.id, '2025-10-06', 'Late');

    // Grades (approved/published, current year unless noted).
    const examPast = await raw.exams.create({
      data: {
        schoolId: schoolA,
        subjectId: math.id,
        classId: c1a.id,
        academicYearId: year.id,
        name: 'Math Midterm',
        type: 'MidTerm',
        examDate: day('2026-11-20'),
        startTime: at('1970-01-01T09:00:00.000Z'),
        endTime: at('1970-01-01T10:00:00.000Z'),
        duration: 60,
        totalMarks: 100,
        passingMarks: 50,
      },
    });
    ids.examPast = examPast.id;
    const grade = async (
      studentId: string,
      subjectId: string,
      classId: string,
      score: number,
      examType: string,
      academicYearId = year.id,
      examId?: string,
    ) =>
      raw.grades.create({
        data: {
          schoolId: schoolA,
          studentId,
          subjectId,
          classId,
          academicYearId,
          score,
          maxScore: 100,
          status: 'published',
          examType,
          examId,
          publishedAt: at('2026-11-25T10:00:00.000Z'),
        },
      });
    await grade(studentRows.s1.id, math.id, c1a.id, 40, 'midterm', year.id, examPast.id);
    await grade(studentRows.s2.id, math.id, c1a.id, 60, 'midterm');
    await grade(studentRows.s3.id, math.id, c1a.id, 80, 'midterm', year.id, examPast.id);
    await grade(studentRows.s1.id, arabic.id, c1a.id, 90, 'midterm');
    await grade(studentRows.s2.id, arabic.id, c1a.id, 70, 'midterm');
    await grade(studentRows.s8.id, science.id, c2a.id, 30, 'midterm');
    await grade(studentA1, math.id, c1a.id, 100, 'final', prevYear.id);

    await raw.certificates.create({
      data: {
        schoolId: schoolA,
        studentId: studentA1,
        classId: c1a.id,
        gradeLevelId: g1.id,
        academicYearId: prevYear.id,
        termId: prevTerm.id,
        resultStatus: 'pass',
        percent: 88,
        rank: 2,
        snapshot: {},
        publishedAt: at('2026-06-20T10:00:00.000Z'),
      },
    });

    // Finance.
    const inv1 = await raw.feeInvoices.create({
      data: {
        schoolId: schoolA,
        studentId: studentA1,
        academicYearId: year.id,
        invoiceNumber: `INV-1-${suffix}`,
        title: 'Tuition',
        totalAmount: 1000,
        paidAmount: 400,
        balanceAmount: 600,
        issueDate: day('2026-09-01'),
        dueDate: day('2027-01-03'),
        status: 'Partial',
      },
    });
    ids.inv1Number = inv1.invoiceNumber;
    await raw.feeInstallments.createMany({
      data: [
        {
          schoolId: schoolA,
          invoiceId: inv1.id,
          sequenceNo: 1,
          amount: 400,
          paidAmount: 0,
          balance: 400,
          dueDate: day('2026-12-01'),
          status: 'Overdue',
        },
        {
          schoolId: schoolA,
          invoiceId: inv1.id,
          sequenceNo: 2,
          amount: 600,
          paidAmount: 400,
          balance: 200,
          dueDate: day('2027-01-03'),
          status: 'Partial',
        },
      ],
    });
    const payToday = await raw.feePayments.create({
      data: {
        schoolId: schoolA,
        invoiceId: inv1.id,
        studentId: studentA1,
        paymentDate: at('2026-12-30T09:00:00.000Z'),
        receiptNumber: `RC-1-${suffix}`,
        amount: 300,
        reversedAmount: 50,
        method: 'Cash',
        idempotencyKey: `pay-1-${suffix}`,
      },
    });
    await raw.feePayments.create({
      data: {
        schoolId: schoolA,
        invoiceId: inv1.id,
        studentId: studentA1,
        paymentDate: at('2026-12-05T09:00:00.000Z'),
        receiptNumber: `RC-2-${suffix}`,
        amount: 150,
        method: 'Cash',
        idempotencyKey: `pay-2-${suffix}`,
      },
    });
    await raw.feeAdjustments.create({
      data: {
        schoolId: schoolA,
        invoiceId: inv1.id,
        studentId: studentA1,
        amount: 100,
        type: 'Credit',
        reason: 'Sibling discount',
        effectiveDate: day('2026-11-20'),
      },
    });
    await raw.feePaymentReversals.create({
      data: {
        schoolId: schoolA,
        paymentId: payToday.id,
        invoiceId: inv1.id,
        studentId: studentA1,
        amount: 50,
        reason: 'Wrong amount',
        createdAt: at('2026-12-30T10:00:00.000Z'),
      },
    });
    await raw.feeInvoices.create({
      data: {
        schoolId: schoolA,
        studentId: studentRows.s2.id,
        academicYearId: year.id,
        invoiceNumber: `INV-2-${suffix}`,
        title: 'Tuition',
        totalAmount: 500,
        paidAmount: 0,
        balanceAmount: 500,
        issueDate: day('2026-09-01'),
        dueDate: day('2026-11-15'),
        status: 'Overdue',
      },
    });
    await raw.financeExpense.createMany({
      data: [
        {
          schoolId: schoolA,
          category: 'supplies',
          amount: 120,
          currency: 'SAR',
          date: day('2026-12-10'),
          paymentMethod: 'cash',
          status: 'POSTED',
        },
        {
          schoolId: schoolA,
          category: 'supplies',
          amount: 999,
          currency: 'SAR',
          date: day('2026-12-11'),
          paymentMethod: 'cash',
          status: 'PENDING',
        },
      ],
    });
    await raw.payrollRun.createMany({
      data: [
        {
          schoolId: schoolA,
          year: 2026,
          month: 12,
          currency: 'SAR',
          totalNet: 1000,
          status: 'APPROVED',
        },
        {
          schoolId: schoolA,
          year: 2026,
          month: 11,
          currency: 'SAR',
          totalNet: 5000,
          status: 'DRAFT',
        },
      ],
    });

    // Upcoming: event (Jan 1), activity (Jan 2), exam (Jan 3) + decoys.
    const activity = await raw.activities.create({
      data: {
        schoolId: schoolA,
        name: 'Science Fair',
        startDate: day('2027-01-02'),
        maxParticipants: 30,
        status: 'Active',
      },
    });
    const pastActivity = await raw.activities.create({
      data: {
        schoolId: schoolA,
        name: 'Old Trip',
        startDate: day('2026-10-01'),
        maxParticipants: 30,
        status: 'Active',
      },
    });
    await raw.activityRegistrations.createMany({
      data: [
        {
          schoolId: schoolA,
          activityId: activity.id,
          studentId: studentA1,
          status: 'registered',
          registeredAt: at('2026-12-20T10:00:00.000Z'),
        },
        {
          schoolId: schoolA,
          activityId: activity.id,
          studentId: studentRows.s2.id,
          status: 'registered',
          registeredAt: at('2026-12-20T11:00:00.000Z'),
        },
        {
          schoolId: schoolA,
          activityId: pastActivity.id,
          studentId: studentA1,
          status: 'registered',
          registeredAt: at('2026-09-20T10:00:00.000Z'),
        },
      ],
    });
    const event = await raw.events.create({
      data: {
        schoolId: schoolA,
        title: 'Parents Meeting',
        startTime: at('2027-01-01T10:00:00.000Z'),
        endTime: at('2027-01-01T12:00:00.000Z'),
        eventStatus: 'Confirmed',
        maxAttendees: 100,
      },
    });
    await raw.events.create({
      data: {
        schoolId: schoolA,
        title: 'Draft Event',
        startTime: at('2027-01-01T09:00:00.000Z'),
        endTime: at('2027-01-01T10:00:00.000Z'),
        eventStatus: 'Draft',
      },
    });
    await raw.eventAttendees.create({
      data: {
        schoolId: schoolA,
        eventId: event.id,
        userId: studentRows.s1.userId,
        createdAt: at('2026-12-15T10:00:00.000Z'),
      },
    });
    await raw.exams.create({
      data: {
        schoolId: schoolA,
        subjectId: math.id,
        classId: c1a.id,
        academicYearId: year.id,
        name: 'Math Quiz',
        type: 'Quiz',
        examDate: day('2027-01-03'),
        startTime: at('1970-01-01T09:00:00.000Z'),
        endTime: at('1970-01-01T10:00:00.000Z'),
        duration: 60,
        totalMarks: 20,
        passingMarks: 10,
      },
    });

    // Clinic / library / complaints / messaging.
    await raw.medicalRecords.createMany({
      data: [
        { schoolId: schoolA, studentId: studentA1, diagnosis: 'Headache', date: day('2026-12-30') },
        {
          schoolId: schoolA,
          studentId: studentRows.s3.id,
          diagnosis: 'Fever',
          date: day('2026-12-30'),
        },
        { schoolId: schoolA, studentId: studentA1, diagnosis: 'Cold', date: day('2025-11-01') },
      ],
    });
    const book1 = await raw.libraryBooks.create({
      data: { schoolId: schoolA, title: 'Book One', isbn: `ISBN1-${suffix}` },
    });
    const book2 = await raw.libraryBooks.create({
      data: { schoolId: schoolA, title: 'Book Two', isbn: `ISBN2-${suffix}` },
    });
    const book3 = await raw.libraryBooks.create({
      data: { schoolId: schoolA, title: 'Book Three', isbn: `ISBN3-${suffix}` },
    });
    await raw.borrowRecords.createMany({
      data: [
        {
          schoolId: schoolA,
          studentId: studentA1,
          bookId: book1.id,
          borrowDate: at('2026-12-01T10:00:00.000Z'),
          expectedReturnDate: at('2026-12-20T00:00:00.000Z'),
          status: 'borrowed',
        },
        {
          schoolId: schoolA,
          studentId: studentRows.s2.id,
          bookId: book2.id,
          borrowDate: at('2026-12-16T10:00:00.000Z'),
          expectedReturnDate: at('2026-12-30T18:00:00.000Z'),
          status: 'borrowed',
        },
        {
          schoolId: schoolA,
          studentId: studentRows.s3.id,
          bookId: book3.id,
          borrowDate: at('2026-11-01T10:00:00.000Z'),
          expectedReturnDate: at('2026-11-15T00:00:00.000Z'),
          returnDate: at('2026-11-10T10:00:00.000Z'),
          status: 'returned',
        },
      ],
    });
    const category = await raw.complaintCategories.create({
      data: { schoolId: schoolA, name: `General ${suffix}`, nameAr: 'عام' },
    });
    await raw.complaints.createMany({
      data: [
        {
          schoolId: schoolA,
          createdByUserId: parentUser.id,
          relatedStudentId: studentA1,
          categoryId: category.id,
          subject: 'Bus late',
          description: 'x',
          status: 'SUBMITTED',
          createdAt: at('2026-12-20T10:00:00.000Z'),
        },
        {
          schoolId: schoolA,
          createdByUserId: parentUser.id,
          relatedStudentId: studentRows.s2.id,
          categoryId: category.id,
          subject: 'Homework load',
          description: 'x',
          status: 'UNDER_REVIEW',
          createdAt: at('2026-12-28T10:00:00.000Z'),
        },
        {
          schoolId: schoolA,
          createdByUserId: parentUser.id,
          relatedStudentId: studentA1,
          categoryId: category.id,
          subject: 'Resolved one',
          description: 'x',
          status: 'RESOLVED',
          createdAt: at('2026-12-01T10:00:00.000Z'),
        },
      ],
    });
    const failed1 = await raw.outboxEvents.create({
      data: {
        aggregateType: 'ExternalMessage',
        eventType: 'external-message.whatsapp',
        payload: { channel: 'whatsapp', recipientName: 'ولي أمر واحد' },
        status: 'Failed',
        lastError: 'provider down',
        schoolId: schoolA,
        createdAt: at('2026-12-29T10:00:00.000Z'),
      },
    });
    const failed2 = await raw.outboxEvents.create({
      data: {
        aggregateType: 'ExternalMessage',
        eventType: 'external-message.sms',
        payload: { channel: 'sms', recipientUserId: parentUser.id },
        status: 'DeadLetter',
        lastError: 'invalid number',
        schoolId: schoolA,
        createdAt: at('2026-12-25T10:00:00.000Z'),
      },
    });
    await raw.outboxEvents.createMany({
      data: [
        {
          aggregateType: 'ExternalMessage',
          eventType: 'external-message.sms',
          payload: {},
          status: 'Failed',
          schoolId: schoolA,
          createdAt: at('2026-12-01T10:00:00.000Z'),
        },
        {
          aggregateType: 'ExternalMessage',
          eventType: 'external-message.sms',
          payload: {},
          status: 'Completed',
          schoolId: schoolA,
          createdAt: at('2026-12-29T10:00:00.000Z'),
        },
      ],
    });
    await raw.$executeRaw`UPDATE "outbox_events" SET "updated_at" = ${at('2026-12-29T11:00:00.000Z')} WHERE "_id" = ${failed1.id}::uuid`;
    await raw.$executeRaw`UPDATE "outbox_events" SET "updated_at" = ${at('2026-12-25T11:00:00.000Z')} WHERE "_id" = ${failed2.id}::uuid`;

    // Homework / placement / transport / notes (timeline depth for s1).
    const hw1 = await raw.homework.create({
      data: {
        schoolId: schoolA,
        subjectId: math.id,
        classId: c1a.id,
        teacherId: teacher1.id,
        title: 'Algebra sheet',
        description: 'x',
        dueDate: at('2026-12-10T23:59:00.000Z'),
      },
    });
    ids.hw1 = hw1.id;
    await raw.homeworkSubmissions.create({
      data: {
        schoolId: schoolA,
        homeworkId: hw1.id,
        studentId: studentA1,
        submittedAt: at('2026-12-12T10:00:00.000Z'),
        isLate: true,
        marksObtained: 8,
        gradedAt: at('2026-12-13T10:00:00.000Z'),
      },
    });
    await raw.studentPlacementHistory.createMany({
      data: [
        {
          schoolId: schoolA,
          studentId: studentA1,
          academicYearId: prevYear.id,
          gradeLevelId: g1.id,
          newClassId: c1a.id,
          action: 'assign',
          effectiveDate: day('2025-09-01'),
          createdAt: at('2025-09-01T09:00:00.000Z'),
        },
        {
          schoolId: schoolA,
          studentId: studentA1,
          academicYearId: year.id,
          gradeLevelId: g1.id,
          previousClassId: c1a.id,
          newClassId: c1a.id,
          action: 'promote',
          effectiveDate: day('2026-09-01'),
          createdAt: at('2026-09-01T09:00:00.000Z'),
        },
      ],
    });
    const route = await raw.busRoutes.create({
      data: { schoolId: schoolA, name: 'Route 1', nameAr: 'خط ١' },
    });
    await raw.studentBusRoutes.create({
      data: {
        schoolId: schoolA,
        studentId: studentA1,
        busRouteId: route.id,
        pickupPoint: 'Main gate',
        pickupTime: '07:00',
        createdAt: at('2025-09-02T09:00:00.000Z'),
      },
    });
    const notes = Array.from({ length: 55 }, (_, i) => ({
      schoolId: schoolA,
      studentId: studentA1,
      teacherId: teacher1.id,
      note: `Note ${i + 1}`,
      date: new Date(day('2025-09-05').getTime() + i * 7 * 86400000),
      createdAt: new Date(at('2025-09-05T10:00:00.000Z').getTime() + i * 7 * 86400000),
    }));
    await raw.teacherNotes.createMany({ data: notes });

    // ------------------------------------------------------------------ B
    const b = await raw.schools.create({
      data: { name: `Today School B ${suffix}`, currency: 'SAR' },
    });
    schoolB = b.id;
    await raw.schoolSettings.create({
      data: { schoolId: schoolB, currency: 'SAR', timezone: 'UTC' },
    });
    const yearB = await raw.academicYears.create({
      data: {
        schoolId: schoolB,
        name: '2026/2027',
        startDate: day('2026-09-01'),
        endDate: day('2027-06-30'),
        status: 'active',
      },
    });
    const gB = await raw.gradeLevels.create({
      data: { schoolId: schoolB, name: 'Grade 1', code: `G1-${suffix}` },
    });
    const cB = await raw.classes.create({
      data: { schoolId: schoolB, name: '1-A', gradeLevelId: gB.id, maxStudents: 30 },
    });
    const uB = await user(schoolB, 'Student S1', 'طالب s1');
    const sB = await raw.students.create({
      data: {
        schoolId: schoolB,
        userId: uB.id,
        gradeLevelId: gB.id,
        classId: cB.id,
        studentCode: `ST-s1-${suffix}`,
        status: 'Active',
      },
    });
    studentB1 = sB.id;
    await raw.studentAcademicYears.create({
      data: {
        schoolId: schoolB,
        studentId: sB.id,
        academicYearId: yearB.id,
        gradeLevelId: gB.id,
        classId: cB.id,
        status: 'Active',
        placementStatus: 'assigned',
        enrolledAt: day('2026-09-01'),
      },
    });
    await raw.attendance.create({
      data: {
        sessionId: randomUUID(),
        schoolId: schoolB,
        studentId: sB.id,
        contextType: 'DAILY_MOVEMENT',
        eventType: 'CheckIn',
        timestamp: at('2026-12-30T07:30:00.000Z'),
        attendanceDate: day('2026-12-30'),
        academicYearId: yearB.id,
        classId: cB.id,
        status: 'Absent',
      },
    });
    await raw.feeInvoices.create({
      data: {
        schoolId: schoolB,
        studentId: sB.id,
        academicYearId: yearB.id,
        invoiceNumber: `INV-1-${suffix}`,
        title: 'Tuition',
        totalAmount: 9999,
        paidAmount: 0,
        balanceAmount: 9999,
        issueDate: day('2026-09-01'),
        dueDate: day('2026-10-01'),
        status: 'Overdue',
      },
    });
    await raw.medicalRecords.create({
      data: { schoolId: schoolB, studentId: sB.id, diagnosis: 'B visit', date: day('2026-12-30') },
    });
  }, 120000);

  afterAll(async () => {
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('computes the exact school day for school A (admin with finance permission)', async () => {
    const res = await asSchool(schoolA, () => todayService.getToday(adminA() as any, NOW));
    expect(res.date).toBe('2026-12-30');
    expect(res.currency).toBe('SAR');

    expect(res.attendance).toMatchObject({
      present: 3,
      absent: 1,
      late: 1,
      excused: 1,
      ratePercent: 66.7,
    });
    expect(res.attendance!.unrecordedSections.map((s) => s.name)).toEqual(['2-A']);
    expect(res.attendance!.unexcusedAbsent).toHaveLength(1);
    expect(res.attendance!.unexcusedAbsent[0].studentId).toBe(ids.s4);
    expect(res.attendance!.unexcusedAbsent[0].sectionName).toBe('1-A');

    expect(res.finance).toMatchObject({
      todayCollected: 250,
      monthCollected: 400,
      overdueTotal: 900,
      overdueCount: 2,
      dueThisWeek: 200,
      monthExpenses: 120,
      monthPayroll: 1000,
      monthNet: -720,
    });
    expect(res.finance!.topOverdue.map((row) => [row.studentId, row.amount, row.dueDate])).toEqual([
      [ids.s2, 500, '2026-11-15'],
      [studentA1, 400, '2026-12-01'],
    ]);

    expect(res.timetable).toMatchObject({
      sectionsTotal: 3,
      sectionsComplete: 1,
      completenessPercent: 33.3,
      subjectsWithoutTeacher: 1,
    });
    expect(res.timetable!.incompleteSections.map((s) => [s.name, s.missingPeriods])).toEqual([
      ['2-A', 4],
      ['1-A', 2],
    ]);
    expect(res.timetable!.overloadedTeachers.map((t) => [t.periods, t.cap])).toEqual([
      [10, 7],
      [8, 7],
    ]);

    expect(res.results!.weakestSubjects.map((s) => [s.name, s.averagePercent, s.students])).toEqual(
      [
        ['علوم', 30, 1],
        ['رياضيات', 60, 3],
        ['لغة عربية', 80, 2],
      ],
    );
    expect(res.results!.weakestSections.map((s) => [s.name, s.averagePercent, s.students])).toEqual(
      [
        ['2-A', 30, 1],
        ['1-A', 68, 3],
      ],
    );
    expect(res.results).toMatchObject({ missingGrades: 7, belowPassStudents: 1 });

    expect(res.upcoming!.map((item) => [item.type, item.registered, item.capacity])).toEqual([
      ['event', 1, 100],
      ['activity', 2, 30],
      ['exam', 0, null],
    ]);

    expect(res.clinic).toEqual({ todayVisits: 2, openFollowUps: [] });
    expect(res.library).toMatchObject({ overdueLoans: 1, dueToday: 1, longestOverdueDays: 10 });
    expect(res.library!.topOverdue[0]).toMatchObject({ studentId: studentA1, daysLate: 10 });

    expect(res.complaints!.open).toBe(2);
    expect(res.complaints!.urgentUnassigned).toBeNull();
    expect(res.complaints!.oldest.map((c) => [c.title, c.ageDays, c.priority])).toEqual([
      ['Bus late', 10, null],
      ['Homework load', 2, null],
    ]);

    expect(res.admission!.pendingPlacement).toBe(1);
    expect(res.admission!.seatsAvailable).toBe(53);
    expect(res.admission!.byGrade.map((g) => [g.capacity, g.enrolled, g.available])).toEqual([
      [60, 7, 53],
      [null, 1, null],
    ]);

    expect(res.messaging!.failedLast7Days).toBe(2);
    expect(res.messaging!.recentFailed.map((row) => [row.channel, row.reason])).toEqual([
      ['whatsapp', 'provider down'],
      ['sms', 'invalid number'],
    ]);
    expect(res.messaging!.recentFailed[0].parentName).toBe('ولي أمر واحد');
    expect(res.messaging!.recentFailed[1].parentName).toBe('ولي أمر واحد');
  });

  it('masks sections per role and finance permission', async () => {
    const as = (roles: string[], permissions: string[] = []) =>
      asSchool(schoolA, () =>
        todayService.getToday({ schoolId: schoolA, roles, permissions } as any, NOW),
      );

    const nurse = await as(['Nurse']);
    expect(nurse.clinic).not.toBeNull();
    expect(nurse.attendance).toBeNull();
    expect(nurse.finance).toBeNull();
    expect(nurse.library).toBeNull();
    expect(nurse.complaints).toBeNull();
    expect(nurse.messaging).toBeNull();

    const librarian = await as(['Librarian']);
    expect(librarian.library).not.toBeNull();
    expect(librarian.clinic).toBeNull();

    const counselor = await as(['Counselor']);
    expect(counselor.complaints).not.toBeNull();
    expect(counselor.attendance).toBeNull();

    const accountantNoPerm = await as(['Accountant']);
    expect(accountantNoPerm.finance).toBeNull();
    expect(accountantNoPerm.messaging).not.toBeNull();
    expect(accountantNoPerm.attendance).toBeNull();

    const accountant = await as(['Accountant'], ['finance:reports:read']);
    expect(accountant.finance!.todayCollected).toBe(250);
    expect(accountant.clinic).toBeNull();

    const managerNoPerm = await as(['Manager']);
    expect(managerNoPerm.finance).toBeNull();
    expect(managerNoPerm.attendance).not.toBeNull();
    expect(managerNoPerm.clinic).not.toBeNull();

    const hr = await as(['HR']);
    const receptionist = await as(['Receptionist']);
    for (const res of [hr, receptionist]) {
      expect(res.attendance).toBeNull();
      expect(res.finance).toBeNull();
      expect(res.timetable).toBeNull();
      expect(res.results).toBeNull();
      expect(res.upcoming).toBeNull();
      expect(res.clinic).toBeNull();
      expect(res.library).toBeNull();
      expect(res.complaints).toBeNull();
      expect(res.admission).toBeNull();
      expect(res.messaging).toBeNull();
    }
  });

  it('isolates school B numbers from school A in the today overview', async () => {
    const resB = await asSchool(schoolB, () =>
      todayService.getToday(
        { schoolId: schoolB, roles: ['Admin'], permissions: ['finance:reports:read'] } as any,
        NOW,
      ),
    );
    expect(resB.attendance).toMatchObject({ present: 0, absent: 1, ratePercent: 0 });
    expect(resB.finance).toMatchObject({ overdueTotal: 9999, overdueCount: 1, todayCollected: 0 });
    expect(resB.clinic!.todayVisits).toBe(1);
    expect(resB.admission!.pendingPlacement).toBe(0);
  });

  it('builds the student file from day one with exact cards (admin)', async () => {
    await asSchool(schoolA, () =>
      profileService.upsertHealthProfile(studentA1, schoolA, adminA(), {
        bloodType: 'O+',
        allergies: 'Penicillin',
        chronicConditions: 'Asthma',
        medications: 'Ventolin',
        notes: null,
      }),
    );
    const profile = await asSchool(schoolA, () =>
      profileService.getProfile360(studentA1, schoolA, adminA()),
    );
    expect(profile.scope).toBe('all');
    expect(profile.yearsInSchool).toBe(2);
    expect(profile.years.map((y) => [y.name, y.isCurrent])).toEqual([
      ['2025/2026', false],
      ['2026/2027', true],
    ]);
    expect(profile.student).toMatchObject({
      id: studentA1,
      status: 'Active',
      admissionDate: '2025-08-15',
      sectionName: '1-A',
      gradeName: 'الصف الأول',
      academicYearName: '2026/2027',
      parentPhone: null,
    });
    expect(profile.student.parentName).toBe('ولي أمر واحد');
    // Attendance days: present 3 prev + 1 today, late 1, absent 1, excused 1.
    expect(profile.cards).toMatchObject({
      attendancePercent: 71.4,
      absentDays: 2,
      unexcusedDays: 1,
      averagePercent: 76.7,
      weakestSubject: 'رياضيات',
      dueTotal: 600,
      overdueTotal: 400,
      activeLoans: 1,
      overdueLoans: 1,
    });
    expect(profile.cards.nextInstallment).toEqual({ amount: 400, dueDate: '2026-12-01' });
    expect(profile.healthProfile).toMatchObject({ bloodType: 'O+', allergies: 'Penicillin' });
    expect(profile.alerts.map((alert) => alert.type).sort()).toEqual(
      [
        'late_homework',
        'open_complaint',
        'overdue_book',
        'overdue_installment',
        'unexcused_absence',
      ].sort(),
    );

    const scoped = await asSchool(schoolA, () =>
      profileService.getProfile360(studentA1, schoolA, adminA(), { academicYearId: ids.year }),
    );
    expect(scoped.scope).toBe('year');
    expect(scoped.cards).toMatchObject({
      attendancePercent: 100,
      absentDays: 0,
      averagePercent: 65,
      dueTotal: 600,
    });
  });

  it('hides finance and health from a teacher in profile and timeline', async () => {
    const teacher = { schoolId: schoolA, roles: ['Teacher'], permissions: ['VIEW_STUDENTS'] };
    const profile = await asSchool(schoolA, () =>
      profileService.getProfile360(studentA1, schoolA, teacher),
    );
    expect(profile.cards.dueTotal).toBeNull();
    expect(profile.cards.overdueTotal).toBeNull();
    expect(profile.cards.nextInstallment).toBeNull();
    expect(profile.healthProfile).toBeNull();
    expect(profile.alerts.some((alert) => alert.type === 'overdue_installment')).toBe(false);

    const financeTimeline = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, teacher, { domain: 'finance' }),
    );
    expect(financeTimeline).toEqual({ items: [], nextCursor: null, total: 0 });
    const clinicTimeline = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, teacher, { domain: 'clinic' }),
    );
    expect(clinicTimeline.total).toBe(0);
  });

  it('pages the full timeline past 50 events back to admission day', async () => {
    const first = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, adminA(), { limit: '50' }),
    );
    expect(first.total).toBe(83);
    expect(first.items).toHaveLength(50);
    expect(first.nextCursor).toBeTruthy();

    const second = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, adminA(), {
        limit: '50',
        cursor: first.nextCursor!,
      }),
    );
    expect(second.items).toHaveLength(33);
    expect(second.nextCursor).toBeNull();
    expect(second.total).toBe(83);

    const all = [...first.items, ...second.items];
    expect(new Set(all.map((item) => item.id)).size).toBe(83);
    const times = all.map((item) => item.at);
    expect(times).toEqual([...times].sort().reverse());
    expect(all[all.length - 1]).toMatchObject({ domain: 'admission', type: 'admitted' });
    expect(new Set(all.map((item) => item.domain))).toEqual(
      new Set([
        'admission',
        'placement',
        'attendance',
        'grades',
        'certificates',
        'homework',
        'exams',
        'finance',
        'clinic',
        'library',
        'activities',
        'complaints',
        'transport',
        'notes',
      ]),
    );

    const attendanceOnly = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, adminA(), { domain: 'attendance' }),
    );
    expect(attendanceOnly.total).toBe(3);
    expect(attendanceOnly.items.map((item) => item.type).sort()).toEqual([
      'absent',
      'excused',
      'late',
    ]);

    const prevYearOnly = await asSchool(schoolA, () =>
      profileService.getTimelineV2(studentA1, schoolA, adminA(), {
        academicYearId: ids.prevYear,
        limit: '100',
      }),
    );
    expect(prevYearOnly.total).toBeGreaterThan(0);
    expect(prevYearOnly.total).toBeLessThan(83);
    expect(prevYearOnly.items.some((item) => item.domain === 'certificates')).toBe(true);

    await expect(
      asSchool(schoolA, () =>
        profileService.getTimelineV2(studentA1, schoolA, adminA(), { cursor: 'not-a-cursor' }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      asSchool(schoolA, () =>
        profileService.getTimelineV2(studentA1, schoolA, adminA(), { limit: '0' }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses cross-school student access on every new endpoint', async () => {
    await expect(
      asSchool(schoolA, () => profileService.getProfile360(studentB1, schoolA, adminA())),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      asSchool(schoolA, () => profileService.getTimelineV2(studentB1, schoolA, adminA())),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      asSchool(schoolA, () =>
        profileService.upsertHealthProfile(studentB1, schoolA, adminA(), { bloodType: 'A+' }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      asSchool(schoolA, () =>
        profileService.getProfile360(studentA1, schoolA, adminA(), {
          academicYearId: randomUUID(),
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('searches omnibox for the new roles with real frontend routes', async () => {
    const receptionist = {
      schoolId: schoolA,
      roles: ['Receptionist'],
      permissions: ['VIEW_STUDENTS'],
    } as any;
    const byStudent = await asSchool(schoolA, () =>
      dashboardService.searchOmnibox('Student S1', receptionist),
    );
    expect(byStudent.students.map((item) => item.url)).toContain(`/admin/students/${studentA1}`);
    expect(byStudent.invoices).toEqual([]);

    const byParent = await asSchool(schoolA, () =>
      dashboardService.searchOmnibox('Parent One', receptionist),
    );
    expect(byParent.parents.map((item) => item.url)).toContain(`/admin/parents/${ids.parent}`);

    const accountant = {
      schoolId: schoolA,
      roles: ['Accountant'],
      permissions: ['finance:reports:read'],
    } as any;
    const byInvoice = await asSchool(schoolA, () =>
      dashboardService.searchOmnibox(ids.inv1Number, accountant),
    );
    expect(byInvoice.invoices.map((item) => item.url)).toContain(
      `/admin/fees-finance?search=${encodeURIComponent(ids.inv1Number)}`,
    );
    // School B has an invoice with the same number; it must not leak.
    expect(byInvoice.invoices).toHaveLength(1);
  });

  it('refuses hard deletion of a student, homework and exam that have history', async () => {
    await expect(raw.students.delete({ where: { id: studentA1 } })).rejects.toThrow();
    await expect(raw.homework.delete({ where: { id: ids.hw1 } })).rejects.toThrow();
    await expect(raw.exams.delete({ where: { id: ids.examPast } })).rejects.toThrow();
    // History is intact after the refused deletes.
    expect(await raw.students.count({ where: { id: studentA1 } })).toBe(1);
    expect(await raw.teacherNotes.count({ where: { studentId: studentA1 } })).toBe(55);
    expect(await raw.feeInvoices.count({ where: { studentId: studentA1 } })).toBe(1);
  });
});
