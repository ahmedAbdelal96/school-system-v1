import { LedgerService } from '../ledger/ledger.service';
import { FeesFinanceService } from './fees-finance.service';

describe('FeesFinanceService invoice ledger write-through', () => {
  const createLoggerMock = () => ({
    setContext: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    log: jest.fn(),
  });

  const createAccount = (code: string, overrides: Record<string, unknown> = {}) => ({
    id: `account-${code}`,
    schoolId: 'school-1',
    code,
    name: code === '1400' ? 'Student Receivables' : 'Tuition Revenue',
    nameAr: null,
    type: code === '1400' ? 'RECEIVABLE' : 'REVENUE',
    normalBalance: code === '1400' ? 'DEBIT' : 'CREDIT',
    parentAccountId: null,
    isActive: true,
    ...overrides,
  });

  const createTxMock = (accounts = [createAccount('1400'), createAccount('3100')]) => {
    const journalStore: any[] = [];
    const accountStore = new Map(accounts.map((account) => [account.code, account]));

    const txMock: any = {
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      ledgerAccount: {
        findMany: jest.fn(async ({ where }: any) => {
          const requestedCodes = where?.code?.in ?? [];
          return accounts.filter(
            (account) =>
              account.schoolId === where.schoolId &&
              requestedCodes.includes(account.code) &&
              (where.isActive === undefined || account.isActive === where.isActive),
          );
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = { id: `account-${data.code}`, isActive: true, ...data };
          accounts.push(created);
          return created;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          if (where?.id) {
            return (
              accounts.find(
                (account) => account.id === where.id && account.schoolId === where.schoolId,
              ) ?? null
            );
          }

          if (where?.schoolId && where?.code) {
            return (
              accountStore.get(where.code) ??
              accounts.find(
                (account) => account.schoolId === where.schoolId && account.code === where.code,
              ) ??
              null
            );
          }

          return null;
        }),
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

          if (where?.journalNo?.startsWith) {
            const prefix = where.journalNo.startsWith;
            return (
              journalStore
                .filter(
                  (journal) =>
                    journal.schoolId === where.schoolId && journal.journalNo.startsWith(prefix),
                )
                .sort((a, b) => b.journalNo.localeCompare(a.journalNo))[0] ?? null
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

    return { service, loggerMock, ledgerService, prismaMock };
  };

  it('includes the stable student code when matching an invoice search', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students = {
      findMany: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
    };

    await expect(service.findStudentIdsForInvoiceSearch('school-1', 'ST-000123')).resolves.toEqual(['student-1']);
    expect(prismaMock.students.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        schoolId: 'school-1',
        OR: expect.arrayContaining([{ studentCode: { contains: 'ST-000123', mode: 'insensitive' } }]),
      }),
    }));
  });

  it('writes a balanced invoice journal when required accounts exist', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock();
    jest.spyOn(ledgerService, 'createJournal').mockResolvedValue({ id: 'journal-1' } as any);

    await (service as any).tryCreateInvoiceLedgerJournal(txMock, {
      invoice: {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        studentId: 'student-1',
        termId: 'term-1',
        totalAmount: 1250,
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      structure: {
        classId: 'class-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(ledgerService.createJournal).toHaveBeenCalledTimes(1);
    expect(ledgerService.createJournal).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-1',
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
        sourceIdempotencyKey: 'ledger:fee-invoice-created:invoice-1',
        createdBy: 'user-1',
        lines: expect.arrayContaining([
          expect.objectContaining({
            accountCode: '1400',
            direction: 'DEBIT',
            amount: 1250,
            studentId: 'student-1',
            invoiceId: 'invoice-1',
            termId: 'term-1',
            classId: 'class-1',
          }),
          expect.objectContaining({
            accountCode: '3100',
            direction: 'CREDIT',
            amount: 1250,
            studentId: 'student-1',
            invoiceId: 'invoice-1',
            termId: 'term-1',
            classId: 'class-1',
          }),
        ]),
      }),
      txMock,
    );
  });

  it('auto-creates missing default accounts and posts instead of silently skipping', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1400')]);
    const createJournalSpy = jest.spyOn(ledgerService, 'createJournal');

    await (service as any).tryCreateInvoiceLedgerJournal(txMock, {
      invoice: {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        studentId: 'student-1',
        termId: null,
        totalAmount: 1250,
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      structure: {
        classId: null,
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(txMock.ledgerAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ code: '3100' }) }),
    );
    expect(createJournalSpy).toHaveBeenCalledTimes(1);
  });

  it('blocks invoice creation in FullAccounting mode when accounts are missing', async () => {
    const { service, ledgerService } = createService();
    const txMock = createTxMock([createAccount('1400')]);
    const createJournalSpy = jest.spyOn(ledgerService, 'createJournal');
    txMock.schoolSettings = {
      findUnique: jest.fn().mockResolvedValue({ financeMode: 'FullAccounting' }),
    };

    await expect(
      (service as any).tryCreateInvoiceLedgerJournal(txMock, {
        invoice: {
          id: 'invoice-1',
          invoiceNumber: 'INV-001',
          studentId: 'student-1',
          termId: null,
          totalAmount: 1250,
          issueDate: new Date('2026-04-28T00:00:00.000Z'),
        },
        structure: { classId: null },
        user: { id: 'user-1' },
        schoolId: 'school-1',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'FINANCE_ACCOUNT_MAPPING_MISSING' }),
    });

    expect(createJournalSpy).not.toHaveBeenCalled();
  });

  it('does not duplicate the invoice journal when invoked twice for the same invoice', async () => {
    const { service } = createService();
    const txMock = createTxMock();

    await (service as any).tryCreateInvoiceLedgerJournal(txMock, {
      invoice: {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        studentId: 'student-1',
        termId: 'term-1',
        totalAmount: 1250,
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      structure: {
        classId: 'class-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    await (service as any).tryCreateInvoiceLedgerJournal(txMock, {
      invoice: {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        studentId: 'student-1',
        termId: 'term-1',
        totalAmount: 1250,
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
      },
      structure: {
        classId: 'class-1',
      },
      user: { id: 'user-1' },
      schoolId: 'school-1',
    });

    expect(txMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
  });

  it('filters a student ledger by academic year when the context is provided', async () => {
    const { service, prismaMock } = createService();
    prismaMock.feeInvoices = {
      findMany: jest.fn().mockResolvedValue([]),
    };
    prismaMock.$queryRaw = jest.fn().mockResolvedValue([
      { total: 0, overdue_total: 0, overdue_obligations: 0, overdue_invoices: 0, overdue_students: 0, due_today_total: 0, obligations_total: 0 },
    ]);
    prismaMock.schoolSettings = { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo', currency: 'EGP' }) };
    prismaMock.feeStudentCredits = { findMany: jest.fn().mockResolvedValue([]) };


    await service.getStudentLedger(
      'student-1',
      { academicYearId: 'year-1', page: 1, limit: 20 },
      { roles: ['Admin'], schoolId: 'school-1' },
      'school-1',
    );

    expect(prismaMock.feeInvoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schoolId: 'school-1',
          studentId: 'student-1',
          isVoided: false,
          academicYearId: 'year-1',
        },
      }),
    );
  });

  it('orders cross-invoice events before calculating balances and includes refunds exactly once', async () => {
    const { service, prismaMock } = createService();
    prismaMock.feeInvoices = { findMany: jest.fn().mockResolvedValue([
      { id: 'a', invoiceNumber: 'A', title: 'A', issueDate: new Date('2026-01-01'), totalAmount: '90.10',
        financialIdentitySnapshot: { grossAmount: '100.10' },
        adjustments: [{ id: 'discount', type: 'Credit', amount: '10', effectiveDate: new Date('2026-01-02'), reason: 'discount' }],
        payments: [{ id: 'payment', amount: '20.10', paymentDate: new Date('2026-01-05'), receiptNumber: 'receipt',
          reversals: [{ id: 'refund', amount: '5', createdAt: new Date('2026-01-08'), reason: 'refund' }] }] },
      { id: 'b', invoiceNumber: 'B', title: 'B', issueDate: new Date('2026-01-03'), totalAmount: '50',
        adjustments: [], payments: [] },
    ]) };
    prismaMock.$queryRaw = jest.fn().mockResolvedValue([
      { total: 0, overdue_total: 0, overdue_obligations: 0, overdue_invoices: 0, overdue_students: 0, due_today_total: 0, obligations_total: 0 },
    ]);
    prismaMock.schoolSettings = { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo', currency: 'EGP' }) };
    prismaMock.feeStudentCredits = { findMany: jest.fn().mockResolvedValue([]) };
    const user = { roles: ['Admin'], schoolId: 'school-1' };
    const result = await service.getStudentLedger('student-1', { page: 1, limit: 20 }, user, 'school-1');
    expect(result).toMatchObject({ balance: 125, totalInvoiced: 140.1, totalPaid: 15.1, total: 5 });
    expect(result.data.map((entry) => [entry.id, entry.balanceAfter])).toEqual([
      ['rev-refund', 125], ['pay-payment', 120], ['inv-b', 140.1], ['adj-discount', 90.1], ['inv-a', 100.1],
    ]);
    const period = await service.getStudentLedger('student-1', { dateFrom: '2026-01-04', page: 2, limit: 1 }, user, 'school-1');
    expect(period.balance).toBe(125);
    expect(period.data.map((entry) => [entry.id, entry.balanceAfter])).toEqual([['pay-payment', 120]]);
  });
});
