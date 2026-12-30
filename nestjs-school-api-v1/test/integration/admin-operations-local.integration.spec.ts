import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { AdminOperationsService } from '../../src/modules/operations/admin-operations/admin-operations.service';
import { ExternalMessageOutboxService } from '../../src/modules/engagement/external-messaging/external-message-outbox.service';
import { StudentAdmissionService } from '../../src/modules/people/students/admission/student-admission.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';
import { CountersService } from '../../src/modules/platform/counters/counters.service';
import { FinanceOperationsService } from '../../src/modules/operations/finance-operations/finance-operations.service';

/**
 * RUN_ADMIN_OPS_TEST=true DATABASE_URL=postgresql://postgres@127.0.0.1:54329/school_admin_ops_test
 * Local PostgreSQL, all migrations applied. Two schools; exact figures.
 */
const run = process.env.RUN_ADMIN_OPS_TEST === 'true' ? describe : describe.skip;

run('Admin operations completion (local PostgreSQL)', () => {
  const raw = new PrismaClient();
  const tenant = new TenantContextService();
  const prisma = new PrismaService(tenant);
  const logger: any = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
  const outbox = new ExternalMessageOutboxService(prisma as any, tenant, {} as any);
  const admission = new StudentAdmissionService(
    prisma as any,
    new WalletService(prisma as any, {} as any),
    new CountersService(prisma as any, logger),
  );
  const ops = new AdminOperationsService(prisma as any, tenant, outbox, admission);
  const finance = new FinanceOperationsService(prisma as any, {} as any);
  const suffix = randomUUID().slice(0, 8);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenant.run(schoolId, fn);
  let A = '';
  let B = '';
  let adminA = '';
  let classA = '';
  let gradeA = '';
  const studentsA: string[] = [];
  let studentB = '';
  let employeeA = '';

  const mkUser = (schoolId: string, name: string, phone?: string) =>
    raw.users.create({
      data: {
        schoolId,
        fullName: name,
        nameAr: name,
        phone,
        email: `${name.replace(/\W+/g, '.')}.${suffix}.${randomUUID().slice(0, 6)}@test.local`,
        passwordHash: 'test-only',
      },
    });
  const mkStudent = async (
    schoolId: string,
    name: string,
    classId?: string,
    gradeLevelId?: string,
  ) => {
    const u = await mkUser(schoolId, name);
    return raw.students.create({ data: { schoolId, userId: u.id, classId, gradeLevelId } });
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('requires local test database');
    }
    for (const name of ['Student', 'Parent', 'Teacher'] as const) {
      await raw.roles.upsert({ where: { name }, create: { name }, update: {} });
    }
    const a = await raw.schools.create({ data: { name: `Ops A ${suffix}`, currency: 'SAR' } });
    const b = await raw.schools.create({ data: { name: `Ops B ${suffix}`, currency: 'EGP' } });
    A = a.id;
    B = b.id;
    await raw.schoolSettings.create({ data: { schoolId: A, currency: 'SAR' } as any });
    await raw.schoolSettings.create({ data: { schoolId: B, currency: 'EGP' } as any });
    adminA = (await mkUser(A, 'Admin A')).id;
    await raw.academicYears.create({
      data: {
        schoolId: A,
        name: '2026/2027',
        startDate: new Date('2026-09-01'),
        endDate: new Date('2027-06-30'),
        status: 'active',
      },
    });
    gradeA = (
      await raw.gradeLevels.create({
        data: { schoolId: A, name: 'Grade 1', nameAr: 'الأول', code: `G1${suffix}` },
      })
    ).id;
    classA = (
      await raw.classes.create({
        data: { schoolId: A, name: '1A', nameAr: '١-أ', gradeLevelId: gradeA, maxStudents: 35 },
      })
    ).id;
    for (const n of ['طالب واحد', 'طالب اثنان', 'طالب ثلاثة']) {
      studentsA.push((await mkStudent(A, n, classA, gradeA)).id);
    }
    studentB = (await mkStudent(B, 'طالب مدرسة أخرى')).id;
    employeeA = (await mkUser(A, 'معلم الرواتب')).id;
    const teacherRole = await raw.roles.findUnique({ where: { name: 'Teacher' } });
    await raw.users.update({ where: { id: employeeA }, data: { roleId: teacherRole!.id } });
    await raw.teachers.create({ data: { schoolId: A, userId: employeeA } });
    await raw.salaryStructure.create({
      data: {
        schoolId: A,
        employeeUserId: employeeA,
        baseSalary: 9000,
        currency: 'SAR',
        allowances: [],
        deductions: [],
      },
    });
  });

  afterAll(async () => {
    await raw.$disconnect();
    await prisma.$disconnect();
  });

  it('activity from template: bulk class register, capacity, waitlist, consent fee invoice, promotion', async () => {
    const template: any = await as(A, () =>
      ops.createActivity(A, {
        nameAr: 'رحلة المتحف',
        kind: 'trip',
        isTemplate: true,
        maxParticipants: 2,
        feeAmount: 150,
        requiresParentConsent: true,
      }),
    );
    const trip: any = await as(A, () =>
      ops.createActivity(A, {
        fromActivityId: template.id,
        startDate: '2027-01-15',
      }),
    );
    expect(trip.kind).toBe('trip');
    expect(Number(trip.feeAmount)).toBe(150);
    const res: any = await as(A, () => ops.bulkRegister(A, trip.id, { classId: classA }));
    expect(res).toMatchObject({ registered: 2, waitlisted: 1, invoiced: 0 }); // consent pending
    // consent approval creates exactly one 150 invoice, idempotent
    const c1: any = await as(A, () => ops.setConsent(A, trip.id, studentsA[0], true));
    const c2: any = await as(A, () => ops.setConsent(A, trip.id, studentsA[0], true));
    expect(c1.feeInvoiceId).toBeTruthy();
    expect(c2.feeInvoiceId).toBe(c1.feeInvoiceId);
    const invoice = await raw.feeInvoices.findUnique({ where: { id: c1.feeInvoiceId } });
    expect(Number(invoice!.totalAmount)).toBe(150);
    expect(invoice!.schoolId).toBe(A);
    // cancel registered -> waitlisted promoted (consent still pending, no invoice yet)
    const cancel: any = await as(A, () => ops.cancelRegistration(A, trip.id, studentsA[0]));
    expect(cancel.promoted).toBe(studentsA[2]);
    const overview: any = await as(A, () => ops.activityOverview(A));
    expect(overview.totals.full).toBe(1);
    const att: any = await as(A, () =>
      ops.bulkActivityAttendance(A, trip.id, { absentStudentIds: [studentsA[1]] }),
    );
    expect(att).toMatchObject({ present: 1, absent: 1, total: 2 });
    // isolation: school B cannot register its student / see participants
    await expect(
      as(B, () => ops.bulkRegister(B, trip.id, { studentIds: [studentB] })),
    ).rejects.toThrow();
    await expect(
      as(A, () => ops.bulkRegister(A, trip.id, { studentIds: [studentB] })),
    ).rejects.toThrow();
  });

  it('clinic follow-up open/close + library scan borrow, overdue reminder outbox, stocktake diff', async () => {
    const fu: any = await as(A, () =>
      ops.createFollowUp(A, adminA, {
        studentId: studentsA[0],
        reason: 'مراجعة حرارة',
        dueDate: new Date().toISOString().slice(0, 10),
      }),
    );
    let open: any = await as(A, () => ops.listFollowUps(A));
    expect(open.some((r: any) => r.id === fu.id && r.dueToday)).toBe(true);
    await as(A, () => ops.closeFollowUp(A, adminA, fu.id, 'تمت المراجعة'));
    open = await as(A, () => ops.listFollowUps(A));
    expect(open.some((r: any) => r.id === fu.id)).toBe(false);

    const book1 = await raw.libraryBooks.create({
      data: { schoolId: A, title: 'Book1', titleAr: 'كتاب١', isbn: `ISBN-${suffix}-1` },
    });
    const book2 = await raw.libraryBooks.create({
      data: { schoolId: A, title: 'Book2', titleAr: 'كتاب٢', isbn: `ISBN-${suffix}-2` },
    });
    const loan: any = await as(A, () =>
      ops.borrowByScan(A, { bookCode: book1.isbn, studentId: studentsA[0], days: 7 }),
    );
    expect(loan.status).toBe('borrowed');
    await expect(
      as(A, () => ops.borrowByScan(A, { bookCode: book1.isbn, studentId: studentsA[1] })),
    ).rejects.toThrow();
    // make overdue + parent with phone
    await raw.borrowRecords.update({
      where: { id: loan.id },
      data: { expectedReturnDate: new Date(Date.now() - 3 * 864e5) },
    });
    const parent = await mkUser(A, 'ولي أمر', '+966500000001');
    await raw.parents.create({ data: { schoolId: A, userId: parent.id } });
    await raw.parentStudents.create({
      data: { schoolId: A, parentId: parent.id, studentId: studentsA[0], isPrimary: true },
    });
    const remind: any = await as(A, () => ops.remindOverdue(A));
    expect(remind).toMatchObject({ overdue: 1, enqueued: 1 });
    const out = await raw.outboxEvents.findMany({
      where: { schoolId: A, idempotencyScope: 'external-message' },
    });
    expect(out.some((o) => o.idempotencyKey?.startsWith('library-overdue:'))).toBe(true);
    // stocktake: book2 available+counted, book1 borrowed but scanned = unexpected, nothing missing
    const session: any = await as(A, () => ops.startStocktake(A, adminA));
    await as(A, () => ops.countInStocktake(A, session.id, { bookCode: book2.isbn }));
    await as(A, () => ops.countInStocktake(A, session.id, { bookCode: book1.isbn }));
    const closed: any = await as(A, () => ops.closeStocktake(A, adminA, session.id));
    expect(closed.summary.counted).toBe(2);
    expect(closed.summary.missing).toHaveLength(0);
    expect(closed.summary.unexpected.map((x: any) => x.id)).toContain(book1.id);
  });

  it('transport bulk assign capacity + stops + manifest; HR attendance -> exact payroll absence deduction', async () => {
    const bus = await raw.buses.create({
      data: { schoolId: A, busNumber: `BUS-${suffix}`, capacity: 2 },
    });
    const route = await raw.busRoutes.create({
      data: { schoolId: A, name: 'Route1', nameAr: 'مسار١', busId: bus.id },
    });
    const stop: any = await as(A, () =>
      ops.addStop(A, route.id, { name: 'محطة السوق', pickupTime: '06:45' }),
    );
    await expect(
      as(A, () => ops.bulkAssignTransport(A, route.id, { classId: classA, stopId: stop.id })),
    ).rejects.toThrow(/سعة/);
    const ok: any = await as(A, () =>
      ops.bulkAssignTransport(A, route.id, { studentIds: studentsA.slice(0, 2), stopId: stop.id }),
    );
    expect(ok).toMatchObject({ assigned: 2, totalOnRoute: 2, capacity: 2 });
    const manifest: any = await as(A, () => ops.routeManifest(A, route.id));
    expect(manifest.rows).toHaveLength(2);
    expect(manifest.rows[0].stop).toBe('محطة السوق');
    await expect(as(B, () => ops.routeManifest(B, route.id))).rejects.toThrow();

    await as(A, () =>
      ops.upsertLeavePolicy(A, adminA, {
        workDaysPerMonth: 30,
        absenceDeductionRate: 1,
        lateDeductionRate: 0,
        leaveTypes: [{ code: 'annual', labelAr: 'سنوية', daysPerYear: 21, paid: true }],
      }),
    );
    const d1: any = await as(A, () =>
      ops.bulkEmployeeAttendance(A, adminA, {
        date: '2026-12-01',
        exceptions: [{ employeeUserId: employeeA, status: 'absent' }],
      }),
    );
    expect(d1.absent).toBe(1);
    await as(A, () =>
      ops.bulkEmployeeAttendance(A, adminA, {
        date: '2026-12-02',
        exceptions: [{ employeeUserId: employeeA, status: 'absent' }],
      }),
    );
    await as(A, () =>
      ops.bulkEmployeeAttendance(A, adminA, { date: '2026-12-03', exceptions: [] }),
    );
    const payroll: any = await as(A, () =>
      finance.generatePayrollRun(A, adminA, { year: 2026, month: 12 } as any),
    );
    const item = payroll.items.find((i: any) => i.employeeUserId === employeeA);
    // 9000 / 30 * 2 absent days = 600 exactly; net 8400
    expect(Number(item.absenceDeduction)).toBe(600);
    expect(Number(item.netPay)).toBe(8400);
  });

  it('online admission public submit -> review -> convert to student; gate QR scan + isolation', async () => {
    const link: any = await as(A, () => ops.ensureAdmissionLink(A, adminA));
    const info: any = await ops.publicAdmissionInfo(link.code);
    expect(info.grades.some((g: any) => g.id === gradeA)).toBe(true);
    const submitted: any = await ops.submitAdmission(
      link.code,
      {
        parentName: 'أم الطالب الجديد',
        parentPhone: '+966511111111',
        parentEmail: `parent.${suffix}@test.local`,
        studentName: 'طالب جديد',
        birthDate: '2020-05-01',
        gradeLevelId: gradeA,
      },
      '127.0.0.1',
    );
    expect(submitted.trackingCode).toMatch(/^ADM-/);
    const dup: any = await ops.submitAdmission(
      link.code,
      {
        parentName: 'أم الطالب الجديد',
        parentPhone: '+966511111111',
        studentName: 'طالب جديد',
      },
      '127.0.0.1',
    );
    expect(dup.duplicate).toBe(true);
    const list: any = await as(A, () => ops.listAdmissions(A, 'submitted'));
    const app = list.find((r: any) => r.trackingCode === submitted.trackingCode);
    expect(app).toBeTruthy();
    await as(A, () =>
      ops.reviewAdmission(A, adminA, app.id, { status: 'accepted', classId: classA }),
    );
    const converted: any = await as(A, () => ops.convertAdmission(A, adminA, app.id, {}));
    expect(converted.studentId).toBeTruthy();
    const student = await raw.students.findUnique({ where: { id: converted.studentId } });
    expect(student!.schoolId).toBe(A);
    expect(student!.classId).toBe(classA);
    const again: any = await as(A, () => ops.convertAdmission(A, adminA, app.id, {}));
    expect(again).toMatchObject({ studentId: converted.studentId, alreadyConverted: true });
    // school B sees none of it
    const listB: any = await as(B, () => ops.listAdmissions(B));
    expect(listB).toHaveLength(0);
    await expect(ops.publicAdmissionInfo('invalid-code-123456')).rejects.toThrow();

    const pass: any = await as(A, () => ops.issueGatePass(A, adminA, studentsA[0]));
    const scan: any = await as(A, () =>
      ops.gateScan(A, adminA, { token: pass.token, lateAfter: '23:59' }),
    );
    expect(scan).toMatchObject({
      studentId: studentsA[0],
      status: 'Present',
      alreadyRecorded: false,
    });
    const rescan: any = await as(A, () => ops.gateScan(A, adminA, { token: pass.token }));
    expect(rescan.alreadyRecorded).toBe(true);
    await expect(as(B, () => ops.gateScan(B, adminA, { token: pass.token }))).rejects.toThrow();
  });
});
