import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';

const localTest = process.env.RUN_LOCAL_FINANCE_INTEGRATION === 'true' ? describe : describe.skip;

localTest('Payment reversal retries on the existing local database', () => {
  const marker = `retry-${randomUUID()}`;
  let prisma: PrismaClient;
  let schoolId: string;
  let studentId: string;
  let invoiceId: string | undefined;
  let paymentId: string;
  let actorId: string;

  beforeAll(async () => {
    const target = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
      throw new Error('This fixture requires the existing local smart_school_system development database');
    }
    prisma = new PrismaClient();
    const settings = await prisma.schoolSettings.findFirst({ where: { financeMode: 'BillingOnly' } });
    if (!settings) throw new Error('A seeded BillingOnly school is required');
    schoolId = settings.schoolId;
    const student = await prisma.students.findFirst({ where: { schoolId, isDeleted: false } });
    const actor = await prisma.users.findFirst({ where: { schoolId, isDeleted: false, roles: { name: 'Admin' } } });
    if (!student || !actor) throw new Error('A seeded student and admin are required');
    studentId = student.id;
    actorId = actor.id;
    const invoice = await prisma.feeInvoices.create({ data: {
      schoolId, studentId, invoiceNumber: marker, title: marker, currency: settings.currency,
      totalAmount: 100, paidAmount: 100, balanceAmount: 0, status: 'Paid', isClosed: true,
      issueDate: new Date(), dueDate: new Date(), financialIdentitySnapshot: { grossAmount: '100.00' },
    } });
    invoiceId = invoice.id;
    const payment = await prisma.feePayments.create({ data: {
      schoolId, studentId, invoiceId: invoice.id, receiptNumber: marker, paymentDate: new Date(),
      amount: 100, currency: settings.currency, method: 'Cash', idempotencyKey: marker,
    } });
    paymentId = payment.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      if (invoiceId) await prisma.feeInvoices.deleteMany({ where: { id: invoiceId, schoolId, invoiceNumber: marker } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('commits one reversal for simultaneous retries and preserves the original result', async () => {
    const logger = { setContext: jest.fn(), warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    const ledger = new LedgerService(prisma as unknown as PrismaService);
    const service = new (FeesFinanceService as any)(prisma, logger, ledger);
    const actor = { id: actorId, roles: ['Admin'], schoolId };
    const request = { amount: 30, reason: 'local retry test', idempotencyKey: marker };
    const results = await Promise.all([service.reversePayment(paymentId, request, actor, schoolId), service.reversePayment(paymentId, request, actor, schoolId)]);
    expect(results[0]).toEqual(results[1]);
    expect(results[0].totalReversedAmount).toBe(30);
    expect(await prisma.feePaymentReversals.count({ where: { schoolId, paymentId } })).toBe(1);
    await expect(service.reversePayment(paymentId, { ...request, amount: 31 }, actor, schoolId)).rejects.toThrow('Reversal key was reused with different details');
    const races = await Promise.allSettled(['a', 'b'].map((suffix) => service.reversePayment(paymentId, {
      amount: 50, reason: 'another reversal', idempotencyKey: `${marker}-${suffix}`,
    }, actor, schoolId)));
    expect(races.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(races.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const replay = await service.reversePayment(paymentId, request, actor, schoolId);
    expect(replay).toEqual(results[0]);
    const invoice = await prisma.feeInvoices.findUniqueOrThrow({ where: { id: invoiceId } });
    expect(Number(invoice.paidAmount)).toBe(20);
    expect(Number(invoice.balanceAmount)).toBe(80);
  });
});
