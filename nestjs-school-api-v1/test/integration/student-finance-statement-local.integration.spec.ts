import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';

const localTest = process.env.RUN_LOCAL_FINANCE_INTEGRATION === 'true' ? describe : describe.skip;
localTest('Student finance statement against the existing local database', () => {
  const marker = `st-${randomUUID()}`;
  const accountIds: string[] = [];
  const journalIds: string[] = [];
  const sourceIds: string[] = [];
  let prisma: PrismaClient;
  let schoolId: string;
  let studentId: string;
  let invoiceId: string;
  let lifecycleInvoiceId: string;

  afterAll(async () => {
    if (!prisma) return;
    try {
      await prisma.ledgerJournal.deleteMany({ where: { schoolId, id: { in: journalIds } } });
      if (lifecycleInvoiceId) {
        const lifecyclePostings = await prisma.ledgerPosting.findMany({ where: { schoolId, invoiceId: lifecycleInvoiceId }, select: { journalId: true } });
        await prisma.ledgerJournal.deleteMany({ where: { schoolId, id: { in: lifecyclePostings.map((item) => item.journalId) } } });
      }
      await prisma.ledgerJournal.deleteMany({ where: { schoolId, sourceId: { in: sourceIds }, sourceType: { in: ['FeeInvoice', 'FeePayment', 'FeeAdjustment', 'FeePaymentReversal'] } } });
      await prisma.ledgerAccount.deleteMany({ where: { schoolId, id: { in: accountIds }, name: marker } });
      if (invoiceId) await prisma.feeInvoices.deleteMany({ where: { id: invoiceId, schoolId, invoiceNumber: marker } });
      if (lifecycleInvoiceId) await prisma.feeInvoices.deleteMany({ where: { id: lifecycleInvoiceId, schoolId, invoiceNumber: `${marker}-lifecycle` } });
    } finally { await prisma.$disconnect(); }
  });

  it('agrees with real receivable postings for charges, discounts, payments and refunds', async () => {
    const target = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
      throw new Error('This fixture requires the existing local smart_school_system database');
    }
    prisma = new PrismaClient();
    const student = await prisma.students.findFirst({ where: { isDeleted: false } });
    if (!student?.schoolId) throw new Error('A seeded student is required');
    schoolId = student.schoolId; studentId = student.id;
    const settings = await prisma.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
    const currency = settings.currency;
    const logger = { setContext: jest.fn(), warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    const ledger = new LedgerService(prisma as unknown as PrismaService);
    const service = new (FeesFinanceService as any)(prisma, logger, ledger);
    const actor = { roles: ['Admin'], schoolId };
    const before = await service.getStudentLedger(studentId, { limit: 100 }, actor, schoolId);
    const invoice = await prisma.feeInvoices.create({ data: {
      schoolId, studentId, invoiceNumber: marker, title: marker, currency,
      totalAmount: '90.10', paidAmount: '15.10', balanceAmount: '75.00',
      issueDate: new Date('2026-01-01'), dueDate: new Date('2026-12-01'),
      financialIdentitySnapshot: { grossAmount: '100.10' },
    } });
    invoiceId = invoice.id;
    sourceIds.push(invoice.id);
    const payment = await prisma.feePayments.create({ data: {
      schoolId, studentId, invoiceId, receiptNumber: marker, paymentDate: new Date('2026-01-05'),
      amount: '20.10', reversedAmount: '5', currency, method: 'Cash', idempotencyKey: marker,
    } });
    sourceIds.push(payment.id);
    const adjustment = await prisma.feeAdjustments.create({ data: { schoolId, studentId, invoiceId, type: 'Credit', amount: '10', reason: marker, effectiveDate: new Date('2026-01-02') } });
    const reversal = await prisma.feePaymentReversals.create({ data: { schoolId, studentId, invoiceId, paymentId: payment.id, amount: '5', reason: marker, createdAt: new Date('2026-01-08') } });
    sourceIds.push(adjustment.id, reversal.id);
    let receivableId = '';
    for (const [code, type, normalBalance] of [
      ['1400', 'RECEIVABLE', 'DEBIT'], ['3100', 'REVENUE', 'CREDIT'],
      ['1100', 'ASSET', 'DEBIT'], ['4100', 'EXPENSE', 'DEBIT'],
    ] as const) {
      let account = await prisma.ledgerAccount.findFirst({ where: { schoolId, code } });
      if (!account) {
        account = await prisma.ledgerAccount.create({ data: { schoolId, code, name: marker, type, normalBalance } });
        accountIds.push(account.id);
      }
      if (!account.isActive) throw new Error(`Fixture account ${code} is inactive`);
      if (code === '1400') receivableId = account.id;
    }
    const backfill = await ledger.applyBackfill(schoolId, null, {
      dateFrom: '2026-01-01', dateTo: '2026-01-10', invoiceId, maxRecords: 10, dryRunFirst: false,
    });
    expect(backfill.results).toEqual(expect.arrayContaining([expect.objectContaining({ sourceType: 'FeePaymentReversal', status: 'CREATED' })]));
    expect(backfill.createdCount).toBe(4);
    expect(backfill.failedCount).toBe(0);
    const paymentJournal = await prisma.ledgerJournal.findFirstOrThrow({ where: { schoolId, sourceType: 'FeePayment', sourceId: payment.id } });
    const reversalJournal = await prisma.ledgerJournal.findFirstOrThrow({ where: { schoolId, sourceType: 'FeePaymentReversal', sourceId: reversal.id } });
    expect(reversalJournal.reversalOfJournalId).toBe(paymentJournal.id);
    expect(Number(reversalJournal.totalDebit)).toBe(5);
    const retry = await ledger.applyBackfill(schoolId, null, {
      dateFrom: '2026-01-01', dateTo: '2026-01-10', invoiceId, maxRecords: 10, dryRunFirst: false,
    });
    expect(retry.createdCount).toBe(0);
    expect(retry.skippedCount).toBe(4);
    const billing = await service.getStudentLedger(studentId, { limit: 100 }, actor, schoolId);
    const statement = await ledger.getStudentStatement(schoolId, studentId, { accountId: receivableId, invoiceId });
    expect(billing.balance - before.balance).toBeCloseTo(75, 2);
    expect(statement.summary.closingBalance).toBe(75);
    expect(Number(invoice.balanceAmount)).toBe(statement.summary.closingBalance);
    expect(billing.data.some((entry: any) => entry.entryType === 'REVERSAL' && entry.reference === marker)).toBe(true);
  });

  it('matches stored invoice balances for students across the existing seed schools', async () => {
    const logger = { setContext: jest.fn(), warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    const ledger = new LedgerService(prisma as unknown as PrismaService);
    const service = new (FeesFinanceService as any)(prisma, logger, ledger);
    const schools = await prisma.feeInvoices.findMany({ distinct: ['schoolId'], select: { schoolId: true } });
    expect(schools.length).toBeGreaterThan(0);
    for (const school of schools) {
      const students = await prisma.feeInvoices.findMany({
        where: { schoolId: school.schoolId, isVoided: false }, distinct: ['studentId'],
        select: { studentId: true }, take: 10,
      });
      for (const student of students) {
        const aggregate = await prisma.feeInvoices.aggregate({
          where: { schoolId: school.schoolId, studentId: student.studentId, isVoided: false },
          _sum: { balanceAmount: true },
        });
        const result = await service.getStudentLedger(student.studentId, { limit: 1 }, { roles: ['Admin'], schoolId: school.schoolId }, school.schoolId);
        expect(result.balance).toBeCloseTo(Number(aggregate._sum.balanceAmount || 0), 2);
      }
    }
  });

  it('keeps discounted invoice cancellation and repeated reopening aligned with receivables', async () => {
    const logger = { setContext: jest.fn(), warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    const ledger = new LedgerService(prisma as unknown as PrismaService);
    const service = new (FeesFinanceService as any)(prisma, logger, ledger);
    const actor = { roles: ['Admin'], schoolId };
    const invoice = await prisma.feeInvoices.create({ data: {
      schoolId, studentId, invoiceNumber: `${marker}-lifecycle`, title: marker,
      totalAmount: 90, paidAmount: 0, balanceAmount: 90,
      issueDate: new Date('2026-01-01'), dueDate: new Date('2026-12-01'), financialIdentitySnapshot: { grossAmount: '100' },
    } });
    lifecycleInvoiceId = invoice.id;
    await prisma.feeAdjustments.create({ data: { schoolId, studentId, invoiceId: invoice.id, type: 'Credit', amount: 10, reason: marker, effectiveDate: new Date('2026-01-02') } });
    const backfill = await ledger.applyBackfill(schoolId, undefined, { dateFrom: '2026-01-01', dateTo: '2026-01-10', invoiceId: invoice.id, maxRecords: 10, dryRunFirst: false });
    expect(backfill.createdCount).toBe(2);
    const statement = () => ledger.getStudentStatement(schoolId, studentId, { invoiceId: invoice.id });
    expect((await statement()).summary.closingBalance).toBe(90);
    for (let cycle = 0; cycle < 2; cycle++) {
      await service.cancelInvoice(invoice.id, { reason: marker }, actor, schoolId);
      expect((await statement()).summary.closingBalance).toBe(0);
      await service.reopenInvoice(invoice.id, { reason: marker }, actor, schoolId);
      expect((await statement()).summary.closingBalance).toBe(90);
    }
    const concurrent = await Promise.allSettled([
      service.cancelInvoice(invoice.id, { reason: marker }, actor, schoolId),
      service.createAdjustment({ invoiceId: invoice.id, studentId, type: 'Credit', amount: 5, reason: marker }, actor, schoolId),
    ]);
    expect(concurrent[0].status).toBe('fulfilled');
    expect((await statement()).summary.closingBalance).toBe(0);
    expect((await prisma.feeInvoices.findUniqueOrThrow({ where: { id: invoice.id } })).isVoided).toBe(true);
  });
});
