import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { SiblingPolicyService } from '../../src/modules/operations/fees-finance/services/sibling-policy.service';
import { PaymentPlanService } from '../../src/modules/operations/fees-finance/services/payment-plan.service';
import { AccountantDeskService } from '../../src/modules/operations/fees-finance/services/accountant-desk.service';
import { StudentCurrentPlacementService } from '../../src/modules/people/students/services/student-current-placement.service';
import { schoolWindowFor } from '../../src/common/finance/finance-definitions';

/**
 * مكتب المحاسب — شاشة واحدة (local PostgreSQL, two schools).
 * RUN_ACCOUNTANT_DESK_TEST=true DATABASE_URL=postgresql://...@localhost/... npx jest ...
 *
 * Hand-calculated (school A, EGP, Africa/Cairo):
 *  older invoice 3000 = 1000 overdue + 1000 due today + 1000 future
 *  younger (sibling) invoice 900 due today
 *  older credit balance 500 (two credits 300 + 200, FIFO)
 *  cash payment today by accountant 400 on younger -> collected net 400
 *  expense today POSTED 150 -> expensesToday 150, expected cash 250
 *  apply credit 500 to older -> balance 2500, overdue 500, credit 0,
 *    journal DEBIT 2150 / CREDIT 1400 = 500, replay idempotent
 *  accountant closes own day; closing for another cashier is refused
 *  school B: today all zero, student of A not found from B
 */
const run = process.env.RUN_ACCOUNTANT_DESK_TEST === 'true' ? describe : describe.skip;

run('Accountant desk one screen (local PostgreSQL)', () => {
  jest.setTimeout(120000);
  const raw = new PrismaClient();
  const tenant = new TenantContextService();
  const prisma = new PrismaService(tenant);
  const logger: any = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  const ledger = new LedgerService(prisma as any);
  const placement = new StudentCurrentPlacementService(prisma as any);
  const fees = new FeesFinanceService(
    prisma as any, logger, ledger,
    new SiblingPolicyService(prisma as any, logger, placement),
    new PaymentPlanService(prisma as any, logger),
    placement,
  );
  const desk = new AccountantDeskService(prisma as any, tenant, fees);
  const suffix = randomUUID().slice(0, 8);
  const as = <T>(schoolId: string, fn: () => Promise<T>) => tenant.run(schoolId, fn);
  const num = (v: any) => Number(v ?? 0);
  const day = (base: Date, offset: number) => new Date(base.getTime() + offset * 86400000);

  let A = ''; let B = ''; let older = ''; let younger = '';
  let invOlder = ''; let invYounger = '';
  let accountant: any; let otherCashier: any;
  let todayOnly: Date; let todayIso = '';

  const mkUser = (schoolId: string, name: string) =>
    raw.users.create({
      data: {
        schoolId, fullName: name, nameAr: name,
        email: `${suffix}.${randomUUID().slice(0, 8)}@test.local`,
        passwordHash: 'test-only',
      },
    });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('requires local database');
    const a = await raw.schools.create({ data: { name: `Desk A ${suffix}`, currency: 'EGP' } });
    const b = await raw.schools.create({ data: { name: `Desk B ${suffix}`, currency: 'EGP' } });
    A = a.id; B = b.id;
    await raw.schoolSettings.create({ data: { schoolId: A, currency: 'EGP', timezone: 'Africa/Cairo' } });
    await raw.schoolSettings.create({ data: { schoolId: B, currency: 'EGP', timezone: 'Africa/Cairo' } });
    const win = await schoolWindowFor(raw, A);
    todayOnly = win.dateOnly; todayIso = win.date;

    const parent = await mkUser(A, 'Desk Parent');
    const mkStudent = async (name: string) => {
      const u = await mkUser(A, name);
      const st = await raw.students.create({
        data: { schoolId: A, userId: u.id, studentCode: `DSK-${suffix}-${randomUUID().slice(0, 6)}` },
      });
      await raw.parentStudents.create({
        data: { schoolId: A, parentId: parent.id, studentId: st.id, isPrimary: true },
      });
      return st.id;
    };
    older = await mkStudent('Older Desk');
    younger = await mkStudent('Younger Desk');
    const acc = await mkUser(A, 'Desk Accountant');
    const other = await mkUser(A, 'Other Cashier');
    accountant = { id: acc.id, schoolId: A, roles: ['Accountant'] };
    otherCashier = { id: other.id, schoolId: A, roles: ['Accountant'] };

    const mkInvoice = async (studentId: string, total: number, parts: Array<[number, number]>) => {
      const invoice = await raw.feeInvoices.create({
        data: {
          schoolId: A, studentId, invoiceNumber: `DSK-${suffix}-${randomUUID().slice(0, 6)}`,
          currency: 'EGP', title: 'المصروفات الدراسية',
          totalAmount: total, paidAmount: 0, balanceAmount: total,
          issueDate: day(todayOnly, -60), dueDate: day(todayOnly, parts[0][1]),
        },
      });
      for (const [index, [amount, offset]] of parts.entries()) {
        await raw.feeInstallments.create({
          data: {
            schoolId: A, invoiceId: invoice.id, sequenceNo: index + 1,
            amount, paidAmount: 0, balance: amount, dueDate: day(todayOnly, offset),
          },
        });
      }
      return invoice.id;
    };
    invOlder = await mkInvoice(older, 3000, [[1000, -10], [1000, 0], [1000, 30]]);
    invYounger = await mkInvoice(younger, 900, [[900, 0]]);

    // Credit balance 500 = 300 (older) + 200, FIFO consumption order.
    await raw.feeStudentCredits.create({
      data: {
        schoolId: A, studentId: older, amount: 300, remainingAmount: 300, currency: 'EGP',
        sourceType: 'TEST', sourceKey: `desk-credit-1-${suffix}`, reason: 'تسوية زائدة',
        createdAt: day(todayOnly, -5),
      },
    });
    await raw.feeStudentCredits.create({
      data: {
        schoolId: A, studentId: older, amount: 200, remainingAmount: 200, currency: 'EGP',
        sourceType: 'TEST', sourceKey: `desk-credit-2-${suffix}`, reason: 'نشاط ملغي',
        createdAt: day(todayOnly, -2),
      },
    });
    await raw.studentWallets.create({ data: { schoolId: A, studentId: older, balance: 75 } });
    await raw.financeExpense.create({
      data: {
        schoolId: A, category: 'utilities', amount: 150, currency: 'EGP',
        date: todayOnly, paymentMethod: 'CASH', status: 'POSTED',
        description: 'كهرباء', createdBy: accountant.id,
      },
    });
  });

  afterAll(async () => { await raw.$disconnect(); });

  it('desk today + student show one-definition numbers, siblings, wallet, queue', async () => {
    // Cashier collects 400 cash from younger today (installment due today).
    await as(A, () => fees.postPayment({
      invoiceId: invYounger, studentId: younger, amount: 400, method: 'Cash',
      idempotencyKey: `desk-pay-${suffix}`,
    }, accountant, A));

    const today: any = await as(A, () => desk.today(A, accountant));
    expect(today.collectedTodayNet).toBe(400);
    expect(today.overdueTotal).toBe(1000);
    expect(today.dueTodayTotal).toBe(1500); // older 1000 + younger 500 remaining
    expect(today.expensesToday).toBe(150);
    expect(today.myExpectedCash).toBe(250); // 400 cash - 150 cash expense
    expect(today.queue.map((r: any) => r.studentId)).toEqual(
      expect.arrayContaining([older, younger]),
    );

    const student: any = await as(A, () => desk.student(A, older));
    expect(student.student.outstanding).toBe(3000);
    expect(student.student.overdue).toBe(1000);
    expect(student.student.dueToday).toBe(1000);
    expect(student.student.creditBalance).toBe(500);
    expect(student.wallet.balance).toBe(75);
    expect(student.siblings).toHaveLength(1);
    expect(student.siblings[0].studentId).toBe(younger);
    expect(student.siblings[0].outstanding).toBe(500);
    const invoice = student.invoices.find((i: any) => i.id === invOlder);
    expect(invoice.dueNow).toBe(2000); // overdue 1000 + due today 1000
    expect(invoice.installments.map((i: any) => i.isOverdue)).toEqual([true, false, false]);
  });

  it('apply credit FIFO settles installments, posts 2150/1400, replay idempotent', async () => {
    const result: any = await as(A, () => desk.applyCredit(A, older, {
      invoiceId: invOlder, idempotencyKey: `desk-apply-${suffix}`,
    }, accountant));
    expect(result.appliedAmount).toBe(500);
    expect(result.invoiceBalanceAfter).toBe(2500);
    expect(result.creditRemainingAfter).toBe(0);
    expect(result.consumedCredits.map((c: any) => c.amount)).toEqual([300, 200]);

    const invoice = await raw.feeInvoices.findUnique({ where: { id: invOlder } });
    expect(num(invoice?.balanceAmount)).toBe(2500);
    const installments = await raw.feeInstallments.findMany({
      where: { invoiceId: invOlder }, orderBy: { sequenceNo: 'asc' },
    });
    expect(installments.map((i) => num(i.balance))).toEqual([500, 1000, 1000]);
    const credits = await raw.feeStudentCredits.findMany({ where: { schoolId: A, studentId: older } });
    expect(credits.every((c) => num(c.remainingAmount) === 0 && c.status === 'APPLIED')).toBe(true);

    const journal = await raw.ledgerJournal.findFirst({
      where: { schoolId: A, sourceType: 'FeeStudentCredit', sourceEventType: 'APPLIED' },
      include: { postings: { include: { account: true } } },
    });
    expect(journal).toBeTruthy();
    const byCode = Object.fromEntries(
      journal!.postings.map((l: any) => [l.account.code, `${l.direction}:${num(l.amount)}`]),
    );
    expect(byCode['2150']).toBe('DEBIT:500');
    expect(byCode['1400']).toBe('CREDIT:500');

    const replay: any = await as(A, () => desk.applyCredit(A, older, {
      invoiceId: invOlder, idempotencyKey: `desk-apply-${suffix}`,
    }, accountant));
    expect(replay.replayed).toBe(true);
    expect(replay.appliedAmount).toBe(500);
    const after = await raw.feeInvoices.findUnique({ where: { id: invOlder } });
    expect(num(after?.balanceAmount)).toBe(2500);

    const student: any = await as(A, () => desk.student(A, older));
    expect(student.student.creditBalance).toBe(0);
    expect(student.student.overdue).toBe(500);

    // Statement net is unchanged by applying held credit (2500), and the
    // application is not counted as a discount adjustment.
    const ledger: any = await as(A, () => fees.getStudentLedger(older, { page: 1, limit: 50 }, accountant, A));
    expect(ledger.outstandingAmount).toBe(2500);
    expect(ledger.studentCreditAmount).toBe(0);
    const appliedEntry = ledger.data.find((e: any) => e.entryType === 'STUDENT_CREDIT_APPLIED');
    expect(appliedEntry).toBeTruthy();
    expect(appliedEntry.balanceAfter).toBe(2500);

    const found: any = await as(A, () => desk.searchStudents(A, 'Older Desk'));
    expect(found.map((r: any) => r.id)).toContain(older);
    const foundB: any = await as(B, () => desk.searchStudents(B, 'Older Desk'));
    expect(foundB).toHaveLength(0);
  });

  it('accountant closes own day only; school B isolated', async () => {
    await expect(
      as(A, () => fees.closeDay({ date: todayIso, cashierUserId: otherCashier.id }, accountant, A)),
    ).rejects.toThrow(/يغلق يومه هو فقط/);
    const closed: any = await as(A, () => fees.closeDay({ date: todayIso }, accountant, A));
    expect(closed.expectedCashTotal).toBe(250);
    const today: any = await as(A, () => desk.today(A, accountant));
    expect(today.myDayClose.alreadyClosed).toBe(true);

    const todayB: any = await as(B, () => desk.today(B, { id: accountant.id, schoolId: B, roles: ['Accountant'] }));
    expect(todayB.collectedTodayNet).toBe(0);
    expect(todayB.overdueTotal).toBe(0);
    expect(todayB.queue).toHaveLength(0);
    await expect(as(B, () => desk.student(B, older))).rejects.toThrow(/غير موجود/);
  });
});
