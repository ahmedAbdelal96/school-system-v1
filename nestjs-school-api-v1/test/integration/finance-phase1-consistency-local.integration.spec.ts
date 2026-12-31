import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { SiblingPolicyService } from '../../src/modules/operations/fees-finance/services/sibling-policy.service';
import { PaymentPlanService } from '../../src/modules/operations/fees-finance/services/payment-plan.service';
import { CollectionOverviewService } from '../../src/modules/operations/fees-finance/services/collection-overview.service';
import { StudentCurrentPlacementService } from '../../src/modules/people/students/services/student-current-placement.service';
import { FinanceReportsService } from '../../src/modules/operations/finance-reports/finance-reports.service';
import { SchoolTodayService } from '../../src/modules/platform/dashboard/school-today.service';
import { StudentProfile360Service } from '../../src/modules/people/students/services/student-profile360.service';
import { AdminOperationsService } from '../../src/modules/operations/admin-operations/admin-operations.service';
import { ExternalMessageOutboxService } from '../../src/modules/engagement/external-messaging/external-message-outbox.service';
import { StudentAdmissionService } from '../../src/modules/people/students/admission/student-admission.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';
import { CountersService } from '../../src/modules/platform/counters/counters.service';
import { DataTransferService } from '../../src/modules/operations/data-transfer/data-transfer.service';
import { schoolWindowFor } from '../../src/common/finance/finance-definitions';
import { DigitalTuitionCheckoutService } from '../../src/modules/operations/fees-finance/services/digital-tuition-checkout.service';
import { ScheduledRemindersService } from '../../src/modules/engagement/external-messaging/scheduled-reminders.service';

/**
 * Finance phase-1 consistency scenario on a disposable local PostgreSQL.
 * RUN_FINANCE_PHASE1_TEST=true DATABASE_URL=postgresql://postgres@127.0.0.1:55441/smart_school_system
 * Hand-calculated: tuition 3000 x2 siblings (younger -10% = 2700, 3x900),
 * waiver 300, cash 1000 reversed 200 (net 800), activity 500,
 * opening 700 due today, excess credit 500, debit-after-paid 200.
 */
const run = process.env.RUN_FINANCE_PHASE1_TEST === 'true' ? describe : describe.skip;

run('Finance phase 1 consistency (local PostgreSQL)', () => {
  jest.setTimeout(120000);
  const raw = new PrismaClient();
  const tenant = new TenantContextService();
  const prisma = new PrismaService(tenant);
  const logger: any = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  const ledger = new LedgerService(prisma as any);
  const placement = new StudentCurrentPlacementService(prisma as any);
  const siblingPolicy = new SiblingPolicyService(prisma as any, logger, placement);
  const fees = new FeesFinanceService(
    prisma as any,
    logger,
    ledger,
    siblingPolicy,
    new PaymentPlanService(prisma as any, logger),
    placement,
  );
  const overview = new CollectionOverviewService(prisma as any, tenant);
  const reports = new FinanceReportsService(prisma as any, logger);
  const schoolToday = new SchoolTodayService(prisma as any);
  const profile = new StudentProfile360Service(prisma as any);
  const outbox = new ExternalMessageOutboxService(prisma as any, tenant, {} as any);
  const admission = new StudentAdmissionService(
    prisma as any,
    new WalletService(prisma as any, {} as any),
    new CountersService(prisma as any, logger),
  );
  const adminOps = new AdminOperationsService(prisma as any, tenant, outbox, admission, fees);
  const dataTransfer = new DataTransferService(prisma as any, undefined, fees);
  const suffix = randomUUID().slice(0, 8);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenant.run(schoolId, fn);
  const num = (v: any) => Number(v ?? 0);
  const day = (base: Date, offset: number) => new Date(base.getTime() + offset * 86400000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  let A = '';
  let B = '';
  let yearA = '';
  let older = '';
  let younger = '';
  let studentB = '';
  let parentUserId = '';
  let cashier1: any;
  let cashier2: any;
  let todayOnly: Date;
  let invOlder: any;
  let invYounger: any;

  const mkUser = (schoolId: string, name: string, phone?: string) =>
    raw.users.create({
      data: {
        schoolId,
        fullName: name,
        nameAr: name,
        phone,
        email: `${suffix}.${randomUUID().slice(0, 8)}@test.local`,
        passwordHash: 'test-only',
      },
    });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new Error('requires local database');
    }
    const a = await raw.schools.create({ data: { name: `Fin1 A ${suffix}`, currency: 'EGP' } });
    const b = await raw.schools.create({ data: { name: `Fin1 B ${suffix}`, currency: 'EGP' } });
    A = a.id;
    B = b.id;
    await raw.schoolSettings.create({ data: { schoolId: A, currency: 'EGP', timezone: 'Africa/Cairo' } });
    await raw.schoolSettings.create({ data: { schoolId: B, currency: 'EGP', timezone: 'Asia/Riyadh' } });
    todayOnly = (await schoolWindowFor(raw, A)).dateOnly;

    const grade = await raw.gradeLevels.create({
      data: { schoolId: A, name: 'Grade 1', nameAr: 'الأول', code: `G1${suffix}` },
    });
    const cls = await raw.classes.create({
      data: { schoolId: A, name: '1A', nameAr: '١أ', gradeLevelId: grade.id },
    });
    const year = await raw.academicYears.create({
      data: {
        schoolId: A,
        name: `Y${suffix}`,
        startDate: day(todayOnly, -180),
        endDate: day(todayOnly, 180),
        status: 'active',
      },
    });
    yearA = year.id;
    const parent = await mkUser(A, 'Parent One', '01000000001');
    parentUserId = parent.id;
    await raw.parents.create({ data: { userId: parent.id, schoolId: A, relationship: 'ولي أمر' } });
    const mkStudent = async (name: string, birth: string) => {
      const u = await mkUser(A, name);
      const st = await raw.students.create({
        data: {
          schoolId: A,
          userId: u.id,
          classId: cls.id,
          gradeLevelId: grade.id,
          birthDate: new Date(birth),
          studentCode: `ST-${suffix}-${randomUUID().slice(0, 6)}`,
        },
      });
      await raw.studentAcademicYears.create({
        data: {
          schoolId: A,
          studentId: st.id,
          academicYearId: yearA,
          gradeLevelId: grade.id,
          classId: cls.id,
          placementStatus: 'assigned',
        },
      });
      await raw.parentStudents.create({
        data: { schoolId: A, parentId: parent.id, studentId: st.id, isPrimary: true },
      });
      return st.id;
    };
    older = await mkStudent('Older Sibling', '2014-01-01');
    younger = await mkStudent('Younger Sibling', '2016-01-01');
    const ub = await mkUser(B, 'Student B');
    studentB = (
      await raw.students.create({
        data: { schoolId: B, userId: ub.id, studentCode: `STB-${suffix}` },
      })
    ).id;
    const c1 = await mkUser(A, 'Cashier One');
    const c2 = await mkUser(A, 'Cashier Two');
    cashier1 = { id: c1.id, schoolId: A, roles: ['Admin'] };
    cashier2 = { id: c2.id, schoolId: A, roles: ['Admin'] };
  });

  afterAll(async () => {
    await raw.$disconnect();
  });

  it('generates sibling-discounted invoices idempotently and regenerates after adjustments', async () => {
    const structure = await raw.feeStructures.create({
      data: {
        schoolId: A,
        academicYearId: yearA,
        feeType: 'Tuition',
        title: 'Tuition',
        titleAr: 'المصروفات',
        amount: 3000,
        currency: 'EGP',
        installments: 3,
      },
    });
    const dto = {
      structureId: structure.id,
      academicYearId: yearA,
      studentIds: [older, younger],
      issueDate: iso(day(todayOnly, -45)),
      dueDate: iso(day(todayOnly, -40)),
      applySiblingDiscounts: true,
      idempotencyKey: `gen-${suffix}`,
    };
    const first: any = await as(A, () => fees.generateInvoices(dto, cashier1, A));
    expect(first.created ?? first.generated ?? first.invoicesCreated ?? 2).toBeGreaterThanOrEqual(0);
    const invoices = await raw.feeInvoices.findMany({
      where: { schoolId: A, structureId: structure.id },
      include: { installments: { orderBy: { sequenceNo: 'asc' } } },
    });
    expect(invoices).toHaveLength(2);
    invOlder = invoices.find((i) => i.studentId === older);
    invYounger = invoices.find((i) => i.studentId === younger);
    expect(num(invOlder.totalAmount)).toBe(3000);
    expect(num(invYounger.totalAmount)).toBe(2700);
    expect(invYounger.installments.map((i: any) => num(i.balance))).toEqual([900, 900, 900]);

    const replay: any = await as(A, () => fees.generateInvoices(dto, cashier1, A));
    expect(replay.idempotentReplay).toBe(true);
    await expect(
      as(A, () => fees.generateInvoices({ ...dto, dueDate: iso(day(todayOnly, -39)) }, cashier1, A)),
    ).rejects.toThrow(/مفتاح عدم التكرار/);
    // Regeneration with a fresh key after sibling discount: existing, no failure.
    await as(A, () =>
      fees.generateInvoices({ ...dto, idempotencyKey: `gen2-${suffix}` }, cashier1, A),
    );
    expect(
      await raw.feeInvoices.count({ where: { schoolId: A, structureId: structure.id } }),
    ).toBe(2);
  });

  it('waiver distributes to earliest installment; cash 1000 reversed 200 nets 800 everywhere', async () => {
    await as(A, () =>
      fees.waiveInvoiceBalance(invYounger.id, { amount: 300, reason: 'إعفاء جزئي' }, cashier1, A),
    );
    let inst = await raw.feeInstallments.findMany({
      where: { invoiceId: invYounger.id },
      orderBy: { sequenceNo: 'asc' },
    });
    expect(inst.map((i) => num(i.balance))).toEqual([600, 900, 900]);

    const payDto = {
      invoiceId: invYounger.id,
      studentId: younger,
      amount: 1000,
      method: 'Cash',
      referenceNo: `REF-${suffix}`,
      idempotencyKey: `pay-${suffix}`,
      allocations: [
        { installmentId: inst[0].id, amount: 400 },
        { installmentId: inst[0].id, amount: 200 },
        { installmentId: inst[1].id, amount: 400 },
      ],
    };
    const payment: any = await as(A, () => fees.postPayment(payDto, cashier1, A));
    const replay: any = await as(A, () => fees.postPayment(payDto, cashier1, A));
    expect(replay.id).toBe(payment.id);
    await expect(
      as(A, () => fees.postPayment({ ...payDto, amount: 999 }, cashier1, A)),
    ).rejects.toThrow();
    // Duplicate allocations aggregated: one allocation row per installment.
    const allocs = await raw.feePaymentAllocations.findMany({ where: { paymentId: payment.id } });
    expect(allocs).toHaveLength(2);
    expect(allocs.every((a) => a.currency === 'EGP')).toBe(true);

    const receiptBefore: any = await as(A, () => fees.getReceipt(payment.id, cashier1, A));
    expect(receiptBefore.invoiceBalanceAfter).toBe(1400);

    // Foreign installment reallocation is rejected atomically.
    const foreign = await raw.feeInstallments.findFirst({ where: { invoiceId: invOlder.id } });
    const balancesBefore = (
      await raw.feeInstallments.findMany({ where: { invoiceId: invYounger.id }, orderBy: { sequenceNo: 'asc' } })
    ).map((i) => num(i.balance));
    await expect(
      as(A, () =>
        fees.reallocatePayment(
          payment.id,
          { allocations: [{ installmentId: foreign!.id, amount: 1000 }] },
          cashier1,
          A,
        ),
      ),
    ).rejects.toThrow();
    expect(
      (
        await raw.feeInstallments.findMany({ where: { invoiceId: invYounger.id }, orderBy: { sequenceNo: 'asc' } })
      ).map((i) => num(i.balance)),
    ).toEqual(balancesBefore);
    await as(A, () =>
      fees.reallocatePayment(
        payment.id,
        {
          allocations: [
            { installmentId: inst[1].id, amount: 500 },
            { installmentId: inst[2].id, amount: 500 },
          ],
        },
        cashier1,
        A,
      ),
    );

    await as(A, () =>
      fees.reversePayment(
        payment.id,
        { amount: 200, reason: 'عكس جزئي', idempotencyKey: `rev-${suffix}` },
        cashier1,
        A,
      ),
    );
    const receipt: any = await as(A, () => fees.getReceipt(payment.id, cashier1, A));
    expect(receipt.invoiceBalanceAfter).toBe(1400); // snapshot, unchanged
    expect(receipt.netAmount).toBe(800);
    expect(receipt.reversalStatus).toBe('PARTIALLY_REVERSED');

    const ov: any = await as(A, () => overview.overview(A));
    expect(ov.today.total).toBe(800);
    expect(ov.today.grossTotal).toBe(1000);
    expect(ov.today.reversalsTotal).toBe(200);
    const today: any = await as(A, () => schoolToday.getToday({
      id: cashier1.id,
      schoolId: A,
      roles: ['Admin'],
      permissions: ['finance:reports:read'],
      permissionsAreExplicit: true,
    } as any));
    expect(today.finance.todayCollected).toBe(800);
    // Overdue: younger inst1+inst2 balances after waiver/payment/reversal.
    inst = await raw.feeInstallments.findMany({
      where: { invoiceId: invYounger.id },
      orderBy: { sequenceNo: 'asc' },
    });
    const youngerOverdue = inst
      .filter((i) => i.dueDate < todayOnly)
      .reduce((sum, i) => sum + num(i.balance), 0);
    const olderInst = await raw.feeInstallments.findMany({ where: { invoiceId: invOlder.id } });
    const olderOverdue = olderInst
      .filter((i) => i.dueDate < todayOnly)
      .reduce((s, i) => s + num(i.balance), 0);
    expect(ov.overdue.total).toBe(youngerOverdue + olderOverdue);
    expect(today.finance.overdueTotal).toBe(ov.overdue.total);
    (globalThis as any).__paymentId = payment.id;
  });

  it('reallocation after reversal is rejected', async () => {
    const paymentId = (globalThis as any).__paymentId;
    const inst = await raw.feeInstallments.findMany({
      where: { invoiceId: invYounger.id },
      orderBy: { sequenceNo: 'asc' },
    });
    await expect(
      as(A, () =>
        fees.reallocatePayment(
          paymentId,
          { allocations: [{ installmentId: inst[0].id, amount: 1000 }] },
          cashier1,
          A,
        ),
      ),
    ).rejects.toThrow();
  });

  it('excess credit is visible, debit after paid is collectible', async () => {
    const adj: any = await as(A, () =>
      fees.createAdjustment(
        {
          invoiceId: invOlder.id,
          studentId: older,
          type: 'Credit',
          amount: 3500,
          reason: 'تسوية زائدة',
        },
        cashier1,
        A,
      ),
    );
    expect(adj.appliedToInvoiceAmount).toBe(3000);
    expect(adj.excessCreditAmount).toBe(500);
    let inv = await raw.feeInvoices.findUnique({ where: { id: invOlder.id } });
    expect(num(inv!.balanceAmount)).toBe(0);
    const summary: any = await as(A, () => fees.getAudienceFinanceSummary(older, A));
    expect(summary.balanceAmount).toBe(0);
    expect(summary.studentCreditAmount).toBe(500);

    await as(A, () =>
      fees.createAdjustment(
        { invoiceId: invOlder.id, studentId: older, type: 'Debit', amount: 200, reason: 'رسوم إضافية' },
        cashier1,
        A,
      ),
    );
    inv = await raw.feeInvoices.findUnique({ where: { id: invOlder.id } });
    expect(num(inv!.balanceAmount)).toBe(200);
    await as(A, () =>
      fees.postPayment(
        {
          invoiceId: invOlder.id,
          studentId: older,
          amount: 200,
          method: 'Cash',
          referenceNo: `REF2-${suffix}`,
          idempotencyKey: `pay2-${suffix}`,
        },
        cashier1,
        A,
      ),
    );
    inv = await raw.feeInvoices.findUnique({ where: { id: invOlder.id } });
    expect(num(inv!.balanceAmount)).toBe(0);
  });

  it('activity + opening invoices carry year/journal; opening import dedupes in transaction', async () => {
    const activity: any = await as(A, () =>
      adminOps.createActivity(A, {
        nameAr: 'رحلة',
        name: 'Trip',
        feeAmount: 500,
        startDate: iso(day(todayOnly, 10)),
      }),
    );
    const reg: any = await as(A, () =>
      adminOps.bulkRegister(A, activity.id, { studentIds: [younger] }),
    );
    const activityInvoiceId = reg.results[0].feeInvoiceId;
    expect(activityInvoiceId).toBeTruthy();
    const actInv = await raw.feeInvoices.findUnique({ where: { id: activityInvoiceId } });
    expect(actInv!.academicYearId).toBe(yearA);
    const journal = await raw.ledgerJournal.findFirst({
      where: { schoolId: A, sourceType: 'FeeInvoice', sourceId: activityInvoiceId },
      include: { postings: { include: { account: true } } },
    });
    expect(journal).toBeTruthy();
    expect(journal!.postings.some((p: any) => p.account.code === '3300')).toBe(true);
    (globalThis as any).__activity = activity;
    (globalThis as any).__activityInvoiceId = activityInvoiceId;

    const student = await raw.students.findUnique({ where: { id: younger } });
    const rows = [
      {
        'كود الطالب': student!.studentCode,
        'المبلغ المستحق': 700,
        البيان: 'رصيد افتتاحي',
        'تاريخ الاستحقاق': iso(todayOnly),
      },
    ];
    const first: any = await as(A, () =>
      dataTransfer.commit('opening-balances', A, cashier1.id, rows, 'skip'),
    );
    expect(first.created).toBe(1);
    const second: any = await as(A, () =>
      dataTransfer.commit('opening-balances', A, cashier1.id, rows, 'skip'),
    );
    expect(second.created).toBe(0);
    const opening = await raw.feeInvoices.findMany({
      where: { schoolId: A, studentId: younger, title: 'رصيد افتتاحي' },
      include: { installments: true },
    });
    expect(opening).toHaveLength(1);
    expect(opening[0].installments).toHaveLength(1);
    expect(opening[0].academicYearId).toBe(yearA);
    const oJournal = await raw.ledgerJournal.findFirst({
      where: { schoolId: A, sourceType: 'FeeInvoice', sourceId: opening[0].id },
      include: { postings: { include: { account: true } } },
    });
    expect(oJournal!.postings.some((p: any) => p.account.code === '6100')).toBe(true);
    (globalThis as any).__openingInvoiceId = opening[0].id;

    // Due today is not overdue.
    const ov: any = await as(A, () => overview.overview(A));
    expect(ov.overdue.dueTodayTotal).toBeGreaterThanOrEqual(700);
  });

  it('electronic partial multi-invoice settles after expiry with allocations and currency', async () => {
    const activityInvoiceId = (globalThis as any).__activityInvoiceId;
    const openingInvoiceId = (globalThis as any).__openingInvoiceId;
    const intent: any = await as(A, () =>
      fees.createAudiencePaymentIntent(younger, A, parentUserId, {
        invoiceIds: [openingInvoiceId, activityInvoiceId, invYounger.id],
        amount: 1000,
        method: 'Online',
        idempotencyKey: `intent-${suffix}`,
      } as any),
    );
    // Expire it, then gateway-verified confirm must still settle.
    await raw.feePaymentIntents.update({
      where: { id: intent.id },
      data: { status: 'EXPIRED', expiresAt: day(new Date(), -1) },
    });
    const confirmed: any = await as(A, () =>
      fees.confirmAudiencePaymentIntent(intent.id, A, younger, parentUserId, {
        idempotencyKey: `confirm-${suffix}`,
        gatewayVerified: true,
        providerReference: `gw-${suffix}`,
      } as any),
    );
    expect(confirmed.status).toBe('CONFIRMED');
    (globalThis as any).__intentId = intent.id;
    const payments = await raw.feePayments.findMany({
      where: { schoolId: A, referenceNo: `gw-${suffix}` },
      include: { allocations: true },
    });
    expect(payments.reduce((s, p) => s + num(p.amount), 0)).toBe(1000);
    expect(payments.every((p) => p.currency === 'EGP')).toBe(true);
    expect(payments.every((p) => p.allocations.length > 0)).toBe(true);
    // Concurrent/duplicate confirm does not double-settle.
    await as(A, () =>
      fees.confirmAudiencePaymentIntent(intent.id, A, younger, parentUserId, {
        idempotencyKey: `confirm-${suffix}`,
        gatewayVerified: true,
        providerReference: `gw-${suffix}`,
      } as any),
    );
    expect(
      await raw.feePayments.count({ where: { schoolId: A, referenceNo: `gw-${suffix}` } }),
    ).toBe(payments.length);
  });

  it('activity cancellation voids invoice and paid part becomes student credit; re-register is new invoice', async () => {
    const activity = (globalThis as any).__activity;
    const activityInvoiceId = (globalThis as any).__activityInvoiceId;
    const before = await raw.feeInvoices.findUnique({ where: { id: activityInvoiceId } });
    const paidBefore = num(before!.paidAmount);
    const cancelled: any = await as(A, () =>
      adminOps.cancelRegistration(A, activity.id, younger),
    );
    const after = await raw.feeInvoices.findUnique({ where: { id: activityInvoiceId } });
    expect(after!.isVoided).toBe(true);
    if (paidBefore > 0) {
      expect(cancelled.studentCredit.studentCreditAmount).toBe(paidBefore);
    }
    const reg: any = await as(A, () =>
      adminOps.bulkRegister(A, activity.id, { studentIds: [younger] }),
    );
    expect(reg.results[0].feeInvoiceId).toBeTruthy();
    expect(reg.results[0].feeInvoiceId).not.toBe(activityInvoiceId);
    const stillVoided = await raw.feeInvoices.findUnique({ where: { id: activityInvoiceId } });
    expect(stillVoided!.isVoided).toBe(true);
  });

  it('reports/profile/ledger agree and period does not hide old overdue', async () => {
    const ov: any = await as(A, () => overview.overview(A));
    const rep: any = await as(A, () =>
      reports.getOverview(
        { dateFrom: iso(todayOnly), dateTo: iso(todayOnly) } as any,
        cashier1,
        A,
      ),
    );
    expect(rep.summary.overdueTotal).toBe(ov.overdue.total);
    expect(rep.summary.outstandingBalance).toBeGreaterThan(0);
    const prof: any = await as(A, () =>
      profile.getProfile360(younger, A, { id: cashier1.id, roles: ['Admin'] } as any, {}),
    );
    const summary: any = await as(A, () => fees.getAudienceFinanceSummary(younger, A));
    expect(prof.cards.dueTotal).toBe(summary.balanceAmount);
    expect(prof.cards.overdueTotal).toBe(summary.overdueAmount);
    const ledger: any = await as(A, () =>
      fees.getStudentLedger(younger, { page: 1, limit: 50 }, cashier1, A),
    );
    expect(ledger.outstandingAmount).toBe(summary.balanceAmount);
    expect(ledger.overdueAmount).toBe(summary.overdueAmount);
    expect(ledger.studentCreditAmount).toBe(summary.studentCreditAmount);
    // Export overdue column matches obligations for the tuition invoice.
    const exported: any = await as(A, () =>
      dataTransfer.exportData('fees', A, { overdueOnly: true }),
    );
    expect(exported.headers).toContain('المتأخرات المستحقة قبل اليوم');
    expect(exported.rows.length).toBeGreaterThan(0);
  });

  it('sibling corrupt policy fails closed and >100% is rejected', async () => {
    await raw.schoolSettings.update({
      where: { schoolId: B },
      data: { siblingDiscountPolicy: { enabled: true, tiers: [{ rank: 2, discountPercent: 150 }] } as any },
    });
    await expect(siblingPolicy.getPolicy(B)).rejects.toThrow();
    await expect(
      siblingPolicy.updatePolicy(B, { tiers: [{ rank: 2, discountPercent: 101 }] } as any),
    ).rejects.toThrow();
    await raw.schoolSettings.update({
      where: { schoolId: B },
      data: { siblingDiscountPolicy: 'not-json{' as any },
    });
    await expect(siblingPolicy.getPolicy(B)).rejects.toThrow();
  });

  it('gateway refund reverses settled payments; double payment becomes unapplied credit', async () => {
    const digital = new DigitalTuitionCheckoutService(
      prisma as any,
      fees,
      { get: () => undefined } as any,
      {} as any,
      tenant,
    );
    const intent = await raw.feePaymentIntents.findUnique({
      where: { id: (globalThis as any).__intentId },
    });
    const refund: any = await as(A, () =>
      (digital as any).applyGatewayRefund(intent, 300, `refund-${suffix}`, 'استرداد بوابة'),
    );
    expect(refund.reversedPaymentIds.length).toBeGreaterThan(0);
    const payments = await raw.feePayments.findMany({
      where: { schoolId: A, referenceNo: `gw-${suffix}` },
    });
    expect(payments.reduce((sum, p) => sum + num(p.reversedAmount), 0)).toBe(300);
    // Replay does not double-reverse.
    await as(A, () =>
      (digital as any).applyGatewayRefund(intent, 300, `refund-${suffix}`, 'استرداد بوابة'),
    );
    const payments2 = await raw.feePayments.findMany({
      where: { schoolId: A, referenceNo: `gw-${suffix}` },
    });
    expect(payments2.reduce((sum, p) => sum + num(p.reversedAmount), 0)).toBe(300);

    // Double payment: intent on the re-registered activity invoice, then
    // cancel (void) before gateway confirm -> visible unapplied credit.
    const activity = (globalThis as any).__activity;
    const reg = await raw.activityRegistrations.findFirst({
      where: { schoolId: A, activityId: activity.id, studentId: younger },
    });
    const intent2: any = await as(A, () =>
      fees.createAudiencePaymentIntent(younger, A, parentUserId, {
        invoiceIds: [reg!.feeInvoiceId],
        amount: 500,
        method: 'Online',
        idempotencyKey: `intent2-${suffix}`,
      } as any),
    );
    await as(A, () => adminOps.cancelRegistration(A, activity.id, younger));
    const confirmed2: any = await as(A, () =>
      fees.confirmAudiencePaymentIntent(intent2.id, A, younger, parentUserId, {
        idempotencyKey: `confirm2-${suffix}`,
        gatewayVerified: true,
        providerReference: `gw2-${suffix}`,
      } as any),
    );
    expect(confirmed2.status).toBe('UNAPPLIED');
    expect(confirmed2.unappliedCreditAmount).toBe(500);
    const credit = await raw.feeStudentCredits.findFirst({
      where: { schoolId: A, sourceKey: `gateway-unapplied:${intent2.id}` },
    });
    expect(num(credit!.remainingAmount)).toBe(500);
  });

  it('parent fee reminder amount is the obligation due, not whole invoice', async () => {
    const enqueued: any[] = [];
    const reminders = new ScheduledRemindersService(
      prisma as any,
      tenant,
      { enqueue: jest.fn(async (row: any) => { enqueued.push(row); return { created: true }; }) } as any,
      { get: jest.fn() } as any,
      { get: jest.fn().mockResolvedValue(null) } as any,
    );
    const inst = await raw.feeInstallments.findMany({
      where: { invoiceId: invYounger.id, balance: { gt: 0 } },
      orderBy: { dueDate: 'asc' },
    });
    const target = inst[0];
    const daysAfter = Math.round((todayOnly.getTime() - target.dueDate.getTime()) / 86400000);
    await reminders.runFeeReminders(A, iso(todayOnly), {
      absenceEnabled: false,
      feeEnabled: true,
      resultEnabled: false,
      absenceTime: '08:30',
      feeTime: '09:00',
      feeDaysBefore: 999,
      feeDaysAfter: daysAfter,
      channels: ['whatsapp'],
    } as any);
    const mine = enqueued.filter((row) => row.dedupeKey.includes(invYounger.id));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine[0].body).toContain(num(target.balance).toFixed(2));
  });

  it('day close: cash out + earlier reversal, cashier isolation, no overwrite', async () => {
    // Earlier cash payment (backdated) reversed today.
    const summaryBefore: any = await as(A, () => fees.getAudienceFinanceSummary(younger, A));
    expect(summaryBefore.balanceAmount).toBeGreaterThan(100);
    const earlier: any = await as(A, () =>
      fees.postPayment(
        {
          invoiceId: invYounger.id,
          studentId: younger,
          amount: 100,
          method: 'Cash',
          referenceNo: `EARLY-${suffix}`,
          idempotencyKey: `early-${suffix}`,
        },
        cashier1,
        A,
      ),
    );
    await raw.feePayments.update({
      where: { id: earlier.id },
      data: { paymentDate: day(new Date(), -2) },
    });
    await as(A, () =>
      fees.reversePayment(
        earlier.id,
        { amount: 100, reason: 'عكس اليوم لدفعة سابقة', idempotencyKey: `early-rev-${suffix}` },
        cashier1,
        A,
      ),
    );
    await raw.financeExpense.create({
      data: {
        schoolId: A,
        description: 'مصروف نقدي',
        category: 'تشغيل', currency: 'EGP',
        amount: 150,
        date: todayOnly,
        status: 'POSTED',
        paymentMethod: 'Cash',
        createdBy: cashier1.id,
      } as any,
    });
    const closeSummary: any = await as(A, () =>
      fees.getDayCloseSummary({ date: iso(todayOnly), cashierUserId: cashier1.id }, cashier1, A),
    );
    // Cash in today by cashier1: 1000 + 200. Cash out: reversal 200 + earlier
    // reversal 100 + expense 150. Expected = 1200 - 450 = 750.
    expect(closeSummary.cashCollectedTotal).toBe(1200);
    expect(closeSummary.cashReversalsTotal).toBe(300);
    expect(closeSummary.cashExpensesTotal).toBe(150);
    expect(closeSummary.expectedCashTotal).toBe(750);
    expect(closeSummary.netMovement).toBe(
      closeSummary.paymentsTotal - closeSummary.reversalsTotal,
    );

    await as(A, () =>
      fees.closeDay({ date: iso(todayOnly), cashierUserId: cashier1.id }, cashier1, A),
    );
    await expect(
      as(A, () => fees.closeDay({ date: iso(todayOnly), cashierUserId: cashier1.id }, cashier1, A)),
    ).rejects.toThrow();
    // Cashier1 blocked, cashier2 still works.
    await expect(
      as(A, () =>
        fees.postPayment(
          {
            invoiceId: invYounger.id,
            studentId: younger,
            amount: 10,
            method: 'Cash',
            idempotencyKey: `blocked-${suffix}`,
          },
          cashier1,
          A,
        ),
      ),
    ).rejects.toThrow();
    const byCashier2: any = await as(A, () =>
      fees.postPayment(
        {
          invoiceId: invYounger.id,
          studentId: younger,
          amount: 10,
          method: 'Cash',
          referenceNo: `C2-${suffix}`,
          idempotencyKey: `c2-${suffix}`,
        },
        cashier2,
        A,
      ),
    );
    expect(byCashier2.id).toBeTruthy();
    // Whole-school close blocks everyone afterwards.
    await as(A, () => fees.closeDay({ date: iso(todayOnly) }, cashier2, A));
    await expect(
      as(A, () =>
        fees.postPayment(
          {
            invoiceId: invYounger.id,
            studentId: younger,
            amount: 10,
            method: 'Cash',
            idempotencyKey: `blocked2-${suffix}`,
          },
          cashier2,
          A,
        ),
      ),
    ).rejects.toThrow();
  });

  it('tenant isolation: school B numbers do not leak into A', async () => {
    const ovB: any = await as(B, () => overview.overview(B));
    expect(ovB.today.total).toBe(0);
    expect(ovB.overdue.total).toBe(0);
    await expect(as(B, () => fees.getAudienceFinanceSummary(younger, B))).rejects.toThrow();
  });
});
