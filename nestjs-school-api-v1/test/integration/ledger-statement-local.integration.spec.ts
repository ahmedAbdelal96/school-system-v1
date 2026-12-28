import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';

const localTest = process.env.RUN_LOCAL_FINANCE_INTEGRATION === 'true' ? describe : describe.skip;

localTest('Student ledger statement on the existing local database', () => {
  const marker = `stm-${randomUUID()}`;
  const journalIds: string[] = [];
  const accountIds: string[] = [];
  const reversalIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  let prisma: PrismaClient;
  let schoolId: string;
  let studentId: string;
  let receivableId: string;
  let offsetId: string;
  let currency: string;

  beforeAll(async () => {
    const target = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
      throw new Error('This fixture requires the existing local smart_school_system development database');
    }
    prisma = new PrismaClient();
    const student = await prisma.students.findFirst({ where: { isDeleted: false } });
    if (!student?.schoolId) throw new Error('A seeded school and student are required');
    schoolId = student.schoolId;
    studentId = student.id;
    const settings = await prisma.schoolSettings.findUnique({ where: { schoolId }, select: { currency: true } });
    if (!settings?.currency) throw new Error('School currency must be configured');
    currency = settings.currency;
    const receivable = await prisma.ledgerAccount.create({ data: {
      schoolId, code: `${marker}-ar`, name: marker, type: 'RECEIVABLE', normalBalance: 'DEBIT',
    } });
    accountIds.push(receivable.id);
    const revenue = await prisma.ledgerAccount.create({ data: {
      schoolId, code: `${marker}-income`, name: marker, type: 'REVENUE', normalBalance: 'CREDIT',
    } });
    receivableId = receivable.id;
    offsetId = revenue.id;
    accountIds.push(revenue.id);

    for (const [suffix, day, amount, receivableDirection] of [
      ['invoice', '2026-01-15', '100.10', 'DEBIT'],
      ['payment', '2026-02-10', '20.10', 'CREDIT'],
    ] as const) {
      const journal = await prisma.ledgerJournal.create({ data: {
        schoolId, journalNo: `${marker}-${suffix}`, journalDate: new Date(day),
        sourceType: 'LOCAL_TEST', sourceEventType: suffix, currency, totalDebit: amount, totalCredit: amount,
      } });
      journalIds.push(journal.id);
      await prisma.ledgerPosting.createMany({ data: [
        { schoolId, journalId: journal.id, lineNo: 1, accountId: receivable.id, studentId, currency, direction: receivableDirection, amount },
        { schoolId, journalId: journal.id, lineNo: 2, accountId: revenue.id, studentId, currency, direction: receivableDirection === 'DEBIT' ? 'CREDIT' : 'DEBIT', amount },
      ] });
    }
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      await prisma.ledgerJournal.deleteMany({ where: { schoolId, sourceType: 'FeePaymentReversal', sourceId: { in: reversalIds } } });
      if (journalIds.length) await prisma.ledgerJournal.deleteMany({ where: { schoolId, id: { in: journalIds }, sourceType: 'LOCAL_TEST' } });
      await prisma.ledgerJournal.deleteMany({ where: { schoolId, id: { in: journalIds }, sourceType: 'FeePayment' } });
      if (accountIds.length) await prisma.ledgerAccount.deleteMany({ where: { schoolId, id: { in: accountIds }, name: marker } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('shows the receivable side and an accurate opening and closing balance', async () => {
    const service = new LedgerService(prisma as unknown as PrismaService);
    const all = await service.getStudentStatement(schoolId, studentId, { accountId: receivableId });
    expect(all.summary.closingBalance).toBe(80);
    expect(all.entries).toHaveLength(2);
    const period = await service.getStudentStatement(schoolId, studentId, { accountId: receivableId, dateFrom: '2026-02-01' });
    expect(period.summary).toEqual({ openingBalance: 100.1, debitTotal: 0, creditTotal: 20.1, closingBalance: 80 });
    expect(period.entries).toHaveLength(1);
  });

  it('posts repeated partial reversals once and rejects concurrent over-reversal', async () => {
    const paymentId = randomUUID();
    const original = await prisma.ledgerJournal.create({ data: {
      schoolId, journalNo: `${marker}-payment-original`, journalDate: new Date('2026-02-10'),
      sourceType: 'FeePayment', sourceId: paymentId, sourceEventType: 'RECEIVED', currency, totalDebit: 100, totalCredit: 100,
    } });
    journalIds.push(original.id);
    await prisma.ledgerPosting.createMany({ data: [
      { schoolId, journalId: original.id, lineNo: 1, accountId: offsetId, studentId, currency, direction: 'DEBIT', amount: 100 },
      { schoolId, journalId: original.id, lineNo: 2, accountId: receivableId, studentId, currency, direction: 'CREDIT', amount: 100 },
    ] });
    const service = new LedgerService(prisma as unknown as PrismaService);
    const post = (reversalId: string, amount: number) => prisma.$transaction((tx) => service.createPaymentReversalJournal({
      schoolId, paymentId, originalJournalId: original.id, reversalId, amount, reason: 'local test', receiptNumber: marker,
    }, tx));
    const first = await post(reversalIds[0], 30);
    expect((await post(reversalIds[0], 30)).id).toBe(first.id);
    await expect(post(reversalIds[0], 31)).rejects.toThrow('Payment reversal key was reused with different details');
    await post(reversalIds[1], 20);
    const races = await Promise.allSettled([post(reversalIds[2], 40), post(reversalIds[3], 40)]);
    expect(races.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(races.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const reversalJournals = await prisma.ledgerJournal.findMany({ where: { schoolId, sourceType: 'FeePaymentReversal', reversalOfJournalId: original.id } });
    expect(reversalJournals.map((row) => Number(row.totalDebit)).sort((a, b) => a - b)).toEqual([20, 30, 40]);
    expect((await prisma.ledgerJournal.findUniqueOrThrow({ where: { id: original.id } })).status).toBe('POSTED');
  });
});
