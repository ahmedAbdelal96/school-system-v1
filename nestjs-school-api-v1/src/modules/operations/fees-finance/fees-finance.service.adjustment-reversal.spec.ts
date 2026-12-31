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
    type: ({ '1400': 'RECEIVABLE', '3100': 'REVENUE', '4100': 'EXPENSE', '1300': 'CLEARING' } as Record<string, string>)[code] ?? 'ASSET',
    normalBalance: code === '1400' ? 'DEBIT' : 'DEBIT',
    parentAccountId: null,
    isActive: true,
  });

  const createTxMock = (accounts = [createAccount('1400'), createAccount('3100')]) => {
    const journalStore: any[] = [];
    const txMock: any = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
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

  it('posts a manually created adjustment to the ledger in the same transaction', async () => {
    const adjustment = { id: 'adj-1', invoiceId: 'invoice-1', studentId: 'student-1', type: 'Credit', amount: 10, reason: 'Correction' };
    const invoice = { id: 'invoice-1', studentId: 'student-1', balanceAmount: 100, currency: 'EGP' };
    const tx = {
      $queryRaw: jest.fn(),
      feeInvoices: { findFirst: jest.fn().mockResolvedValue(invoice) },
      feeInstallments: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'inst-1', amount: 100, paidAmount: 0, balance: 100, dueDate: new Date('2026-01-01'), sequenceNo: 1 },
        ]),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn(),
      },
      feeAdjustments: { create: jest.fn().mockResolvedValue(adjustment) },
    };
    const prisma: any = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    const service = new FeesFinanceService(prisma, createLoggerMock() as any, new LedgerService(prisma));
    jest.spyOn(service as any, 'assertDateNotClosed').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'ensureInvoiceWritable').mockReturnValue(undefined);
    const writeJournal = jest.spyOn(service as any, 'tryCreateAdjustmentLedgerJournal').mockResolvedValue(undefined);
    const recompute = jest.spyOn(service, 'recomputeInvoiceState').mockResolvedValue({ balanceAmount: 90 } as any);
    const user = { id: 'admin', schoolId: 'school-1', roles: ['Admin'] };
    await service.createAdjustment({ invoiceId: 'invoice-1', studentId: 'student-1', type: 'Credit', amount: 10, reason: 'Correction' } as any, user, 'school-1');
    expect(writeJournal).toHaveBeenCalledWith(tx, { adjustment, invoice, user, schoolId: 'school-1' });
    expect(writeJournal.mock.invocationCallOrder[0]).toBeLessThan(recompute.mock.invocationCallOrder[0]);
  });

  it.each([true, false])('uses immutable gross when recomputing a discounted invoice (installments=%s)', async (withInstallments) => {
    const { service } = createService();
    const tx = {
      feeInvoices: {
        findFirst: jest.fn().mockResolvedValue({ id: 'inv', totalAmount: 900, financialIdentitySnapshot: { grossAmount: '1000.00' }, dueDate: new Date('2026-12-31'), isVoided: false }),
        update: jest.fn(),
      },
      feeInstallments: { findMany: jest.fn().mockResolvedValue(withInstallments ? [{ amount: 900 }] : []) },
      feePayments: { findMany: jest.fn().mockResolvedValue([{ amount: 200, reversedAmount: 0 }]) },
      feeAdjustments: { findMany: jest.fn().mockResolvedValue([{ type: 'Credit', amount: 100 }]) },
    };
    await service.recomputeInvoiceState(tx, 'inv', 'school-1');
    const written = tx.feeInvoices.update.mock.calls[0][0].data;
    expect(written.totalAmount.toString()).toBe('900');
    expect(written.paidAmount.toString()).toBe('200');
    expect(written.balanceAmount.toString()).toBe('700');
  });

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

  it('auto-creates missing default accounts and posts instead of silently skipping', async () => {
    const { service, ledgerService } = createService();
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

    expect(txMock.ledgerAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ code: '4100' }) }),
    );
    expect(journalSpy).toHaveBeenCalledTimes(1);
  });

  it('posts the exact partial reversal against the original payment journal', async () => {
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
    const reverseSpy = jest.spyOn(ledgerService, 'createPaymentReversalJournal').mockResolvedValue({ id: 'jr-1' } as any);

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
        amount: 30,
        reason: 'Refund',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(reverseSpy).toHaveBeenCalledWith(expect.objectContaining({
      schoolId: 'school-1', paymentId: 'payment-1', originalJournalId: 'original-payment-journal',
      reversalId: 'rev-1', amount: 30, reason: 'Refund', createdBy: 'user-1',
    }), txMock);
  });

  it('fails loudly in Arabic instead of silently skipping a reversal with no original journal', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1100'), createAccount('1400')]);
    const createSpy = jest.spyOn(ledgerService, 'createJournal').mockResolvedValue({ id: 'jr-1' } as any);

    await expect((service as any).tryCreatePaymentReversalLedgerJournal(txMock, {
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
    })).rejects.toThrow('قيد الدفعة الأصلي غير موجود');

    expect(createSpy).not.toHaveBeenCalled();
  });

  it('reverses invoice cancellation and restore journals correctly', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock();
    txMock.feeAdjustments = { findMany: jest.fn().mockResolvedValue([]) };
    txMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.sourceType === 'FeeInvoice' && where?.sourceEventType === 'CREATED') {
        return {
          id: 'invoice-created-journal',
          schoolId: 'school-1',
          status: 'POSTED',
          reversalOfJournalId: 'invoice-cancel-journal',
        };
      }

      if (where?.id === 'invoice-cancel-journal') {
        return {
          id: 'invoice-cancel-journal',
          schoolId: 'school-1',
          status: 'POSTED',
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
    txMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => where?.sourceType === 'FeeInvoice'
      ? { id: 'invoice-created-journal', status: 'REVERSED', reversalOfJournalId: 'invoice-cancel-journal' }
      : where?.id === 'invoice-cancel-journal' ? { id: 'invoice-cancel-journal', status: 'POSTED', reversalOfJournalId: null } : null);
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
        sourceType: 'FeeInvoiceLifecycle',
        sourceId: 'invoice-created-journal',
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
        sourceType: 'FeeInvoiceLifecycle',
        sourceId: 'invoice-cancel-journal',
        sourceEventType: 'REOPENED',
      }),
    );
  });
});
