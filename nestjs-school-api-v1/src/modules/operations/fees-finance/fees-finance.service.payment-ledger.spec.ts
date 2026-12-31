import { Prisma } from '@prisma/client';
import { LedgerService } from '../ledger/ledger.service';
import { FeesFinanceService } from './fees-finance.service';

describe('FeesFinanceService payment ledger write-through', () => {
  const createLoggerMock = () => ({
    setContext: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    log: jest.fn(),
  });

  const createAccount = (code: string) => ({
    id: `account-${code}`,
    schoolId: 'school-1',
    code,
    name: code,
    nameAr: null,
    type: ({ '1400': 'RECEIVABLE', '3100': 'REVENUE', '4100': 'EXPENSE', '1300': 'CLEARING' } as Record<string, string>)[code] ?? 'ASSET',
    normalBalance: code === '1400' ? 'DEBIT' : 'DEBIT',
    parentAccountId: null,
    isActive: true,
  });

  const createTxMock = (accounts = [createAccount('1100'), createAccount('1400')]) => {
    const journalStore: any[] = [];

    const txMock: any = {
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      ledgerAccount: {
        findMany: jest.fn(async ({ where }: any) =>
          accounts.filter(
            (account) =>
              account.schoolId === where.schoolId &&
              where.code.in.includes(account.code) &&
              (where.isActive === undefined || account.isActive === where.isActive),
          ),
        ),
        create: jest.fn(async ({ data }: any) => {
          const created = { id: `account-${data.code}`, isActive: true, ...data };
          accounts.push(created);
          return created;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          if (where?.schoolId && where?.code) {
            return (
              accounts.find(
                (account) => account.schoolId === where.schoolId && account.code === where.code,
              ) ?? null
            );
          }

          if (where?.id) {
            return (
              accounts.find(
                (account) => account.schoolId === where.schoolId && account.id === where.id,
              ) ?? null
            );
          }

          return null;
        }),
      },
      feeStructures: {
        findFirst: jest.fn(async () => ({ classId: 'class-1' })),
      },
      ledgerJournal: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (where?.id) {
            return (
              journalStore.find(
                (journal) => journal.id === where.id && journal.schoolId === where.schoolId,
              ) ?? null
            );
          }
          if (where?.sourceType) {
            return (
              journalStore.find(
                (journal) =>
                  journal.schoolId === where.schoolId &&
                  journal.sourceType === where.sourceType &&
                  (journal.sourceId ?? null) === (where.sourceId ?? null) &&
                  journal.sourceEventType === where.sourceEventType,
              ) ?? null
            );
          }

          return null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = {
            id: `journal-${journalStore.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            _count: { postings: data?.postings?.length ?? 2 },
          };
          journalStore.push(created);
          return created;
        }),
        updateMany: jest.fn(),
        findMany: jest.fn(),
      },
      ledgerPosting: {
        createMany: jest.fn(async ({ data }: any) => ({ count: data.length })),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (callback: any) => callback(txMock)),
    };

    return txMock;
  };

  const createService = () => {
    const prismaMock: any = {};
    const loggerMock = createLoggerMock();
    const ledgerService = new LedgerService(prismaMock);
    const service = new FeesFinanceService(prismaMock, loggerMock as any, ledgerService);
    return { service, loggerMock };
  };

  it('creates a cash payment journal as debit cash and credit receivables', async () => {
    const { service } = createService();
    const txMock = createTxMock([createAccount('1100'), createAccount('1400')]);

    await (service as any).tryCreatePaymentLedgerJournal(txMock, {
      payment: {
        id: 'payment-1',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 500,
        method: 'Cash',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        receiptNumber: 'RCPT-001',
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'RECEIVED',
    });

    expect(txMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
    expect(txMock.ledgerPosting.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            accountId: 'account-1100',
            direction: 'DEBIT',
            amount: new Prisma.Decimal(500),
            studentId: 'student-1',
            invoiceId: 'invoice-1',
            paymentId: 'payment-1',
            termId: 'term-1',
            classId: 'class-1',
          }),
          expect.objectContaining({
            accountId: 'account-1400',
            direction: 'CREDIT',
            amount: new Prisma.Decimal(500),
            studentId: 'student-1',
            invoiceId: 'invoice-1',
            paymentId: 'payment-1',
            termId: 'term-1',
            classId: 'class-1',
          }),
        ]),
      }),
    );
  });

  it('creates an online payment journal as debit gateway clearing and credit receivables', async () => {
    const { service } = createService();
    const txMock = createTxMock([createAccount('1300'), createAccount('1400')]);

    await (service as any).tryCreatePaymentLedgerJournal(txMock, {
      payment: {
        id: 'payment-2',
        invoiceId: 'invoice-2',
        studentId: 'student-2',
        amount: new Prisma.Decimal(850),
        method: 'Online',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        receiptNumber: 'RCPT-002',
      },
      invoice: {
        id: 'invoice-2',
        termId: null,
        structureId: null,
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'CONFIRMED',
    });

    expect(txMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
    expect(txMock.ledgerPosting.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            accountId: 'account-1300',
            direction: 'DEBIT',
            amount: new Prisma.Decimal(850),
          }),
          expect.objectContaining({
            accountId: 'account-1400',
            direction: 'CREDIT',
            amount: new Prisma.Decimal(850),
          }),
        ]),
      }),
    );
  });

  it('auto-creates missing default accounts and posts instead of silently skipping', async () => {
    const { service } = createService();
    const txMock = createTxMock([createAccount('1400')]);

    await (service as any).tryCreatePaymentLedgerJournal(txMock, {
      payment: {
        id: 'payment-3',
        invoiceId: 'invoice-3',
        studentId: 'student-3',
        amount: 300,
        method: 'Cash',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        receiptNumber: 'RCPT-003',
      },
      invoice: {
        id: 'invoice-3',
        termId: null,
        structureId: null,
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'RECEIVED',
    });

    expect(txMock.ledgerAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ code: '1100' }) }),
    );
    expect(txMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
  });

  it('does not duplicate payment journals for the same payment event', async () => {
    const { service } = createService();
    const txMock = createTxMock([createAccount('1100'), createAccount('1400')]);

    await (service as any).tryCreatePaymentLedgerJournal(txMock, {
      payment: {
        id: 'payment-4',
        invoiceId: 'invoice-4',
        studentId: 'student-4',
        amount: 600,
        method: 'Cash',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        receiptNumber: 'RCPT-004',
      },
      invoice: {
        id: 'invoice-4',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'RECEIVED',
    });

    await (service as any).tryCreatePaymentLedgerJournal(txMock, {
      payment: {
        id: 'payment-4',
        invoiceId: 'invoice-4',
        studentId: 'student-4',
        amount: 600,
        method: 'Cash',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        receiptNumber: 'RCPT-004',
      },
      invoice: {
        id: 'invoice-4',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'RECEIVED',
    });

    expect(txMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
  });
});
