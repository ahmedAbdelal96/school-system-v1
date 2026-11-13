import { FeesFinanceService } from './fees-finance.service';
import { LedgerService } from '../ledger/ledger.service';

describe('FeesFinanceService adjustment and reversal ledger write-through', () => {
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
    type: code === '1400' ? 'RECEIVABLE' : 'ASSET',
    normalBalance: code === '1400' ? 'DEBIT' : 'DEBIT',
    parentAccountId: null,
    isActive: true,
  });

  const createTxMock = (accounts = [createAccount('1400'), createAccount('3100')]) => {
    const journalStore: any[] = [];
    const txMock: any = {
      ledgerAccount: {
        findMany: jest.fn(async ({ where }: any) =>
          accounts.filter(
            (account) =>
              account.schoolId === where.schoolId &&
              where.code.in.includes(account.code) &&
              account.isActive === true,
          ),
        ),
        findFirst: jest.fn(async ({ where }: any) => {
          if (where?.schoolId && where?.code) {
            return (
              accounts.find(
                (account) => account.schoolId === where.schoolId && account.code === where.code,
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

          if (where?.id) {
            return (
              journalStore.find(
                (journal) => journal.id === where.id && journal.schoolId === where.schoolId,
              ) ?? null
            );
          }

          return null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = {
            id: `journal-${journalStore.length + 1}`,
            ...data,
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
      feeInvoices: {
        findFirst: jest.fn(async () => ({ id: 'invoice-1', invoiceNumber: 'INV-001', structureId: 'structure-1', termId: 'term-1' })),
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
    return { service, ledgerService, loggerMock };
  };

  it('creates a credit adjustment ledger journal', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('4100'), createAccount('1400')]);
    const journalSpy = jest.spyOn(ledgerService, 'createJournal').mockResolvedValue({ id: 'j1' } as any);

    await (service as any).tryCreateAdjustmentLedgerJournal(txMock, {
      adjustment: {
        id: 'adj-1',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 50,
        type: 'Credit',
        reason: 'Waiver',
        effectiveDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(journalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceType: 'FeeAdjustment',
        sourceId: 'adj-1',
        sourceEventType: 'CREATED',
        lines: expect.arrayContaining([
          expect.objectContaining({ accountCode: '4100', direction: 'DEBIT' }),
          expect.objectContaining({ accountCode: '1400', direction: 'CREDIT' }),
        ]),
      }),
      txMock,
    );
  });

  it('creates a debit adjustment ledger journal', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1400'), createAccount('3100')]);
    const journalSpy = jest.spyOn(ledgerService, 'createJournal').mockResolvedValue({ id: 'j1' } as any);

    await (service as any).tryCreateAdjustmentLedgerJournal(txMock, {
      adjustment: {
        id: 'adj-2',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 75,
        type: 'Debit',
        reason: 'Extra charge',
        effectiveDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(journalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.objectContaining({ accountCode: '1400', direction: 'DEBIT' }),
          expect.objectContaining({ accountCode: '3100', direction: 'CREDIT' }),
        ]),
      }),
      txMock,
    );
  });

  it('skips adjustment journal creation when required accounts are missing', async () => {
    const { service, ledgerService, loggerMock } = createService();
    const txMock = createTxMock([createAccount('1400')]);
    const journalSpy = jest.spyOn(ledgerService, 'createJournal');

    await (service as any).tryCreateAdjustmentLedgerJournal(txMock, {
      adjustment: {
        id: 'adj-3',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 50,
        type: 'Credit',
        reason: 'Waiver',
        effectiveDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(journalSpy).not.toHaveBeenCalled();
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  it('reverses the original payment ledger when it exists', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1100'), createAccount('1400')]);
    txMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.sourceType === 'FeePayment' && where?.sourceId === 'payment-1') {
        return {
          id: 'original-payment-journal',
          schoolId: 'school-1',
          reversalOfJournalId: null,
        };
      }

      return null;
    });
    const reverseSpy = jest.spyOn(ledgerService, 'reverseJournal').mockResolvedValue({ id: 'jr-1' } as any);

    await (service as any).tryCreatePaymentReversalLedgerJournal(txMock, {
      payment: {
        id: 'payment-1',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 100,
        method: 'Cash',
        receiptNumber: 'RCPT-001',
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      reversal: {
        id: 'rev-1',
        amount: 100,
        reason: 'Refund',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(reverseSpy).toHaveBeenCalledWith(
      'original-payment-journal',
      'Refund',
      'user-1',
      txMock,
      expect.objectContaining({
        sourceType: 'FeePaymentReversal',
        sourceId: 'rev-1',
        sourceEventType: 'CREATED',
      }),
    );
  });

  it('falls back to an explicit payment reversal journal when the original journal is missing', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1100'), createAccount('1400')]);
    const createSpy = jest.spyOn(ledgerService, 'createJournal').mockResolvedValue({ id: 'jr-1' } as any);

    await (service as any).tryCreatePaymentReversalLedgerJournal(txMock, {
      payment: {
        id: 'payment-2',
        invoiceId: 'invoice-1',
        studentId: 'student-1',
        amount: 100,
        method: 'Cash',
        receiptNumber: 'RCPT-002',
      },
      invoice: {
        id: 'invoice-1',
        termId: 'term-1',
        structureId: 'structure-1',
      },
      reversal: {
        id: 'rev-2',
        amount: 100,
        reason: 'Refund',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceType: 'FeePaymentReversal',
        sourceId: 'rev-2',
        sourceEventType: 'CREATED',
        lines: expect.arrayContaining([
          expect.objectContaining({ accountCode: '1400', direction: 'DEBIT' }),
          expect.objectContaining({ accountCode: '1100', direction: 'CREDIT' }),
        ]),
      }),
      txMock,
    );
  });

  it('reverses invoice cancellation and restore journals correctly', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock();
    txMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.sourceType === 'FeeInvoice' && where?.sourceEventType === 'CREATED') {
        return {
          id: 'invoice-created-journal',
          schoolId: 'school-1',
          reversalOfJournalId: 'invoice-cancel-journal',
        };
      }

      if (where?.id === 'invoice-cancel-journal') {
        return {
          id: 'invoice-cancel-journal',
          schoolId: 'school-1',
          reversalOfJournalId: null,
        };
      }

      return null;
    });
    const reverseSpy = jest.spyOn(ledgerService, 'reverseJournal').mockResolvedValue({ id: 'jr-1' } as any);

    await (service as any).tryReverseInvoiceLedgerJournal(txMock, {
      invoice: { id: 'invoice-1', invoiceNumber: 'INV-001' },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'CANCELLED',
      reason: 'Cancelled',
    });
    await (service as any).tryReverseInvoiceLedgerJournal(txMock, {
      invoice: { id: 'invoice-1', invoiceNumber: 'INV-001' },
      user: { id: 'user-1' },
      schoolId: 'school-1',
      sourceEventType: 'REOPENED',
      reason: 'Reopened',
    });

    expect(reverseSpy).toHaveBeenNthCalledWith(
      1,
      'invoice-created-journal',
      'Cancelled',
      'user-1',
      txMock,
      expect.objectContaining({
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CANCELLED',
      }),
    );
    expect(reverseSpy).toHaveBeenNthCalledWith(
      2,
      'invoice-cancel-journal',
      'Reopened',
      'user-1',
      txMock,
      expect.objectContaining({
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'REOPENED',
      }),
    );
  });
});
