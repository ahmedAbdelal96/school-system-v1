import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LedgerService } from './ledger.service';

describe('LedgerService journal writer', () => {
  const createPrismaMock = () => {
    const prismaMock: any = {
      feeInvoices: {
        findMany: jest.fn(),
      },
      feePayments: {
        findMany: jest.fn(),
      },
      feeAdjustments: {
        findMany: jest.fn(),
      },
      feePaymentReversals: {
        findMany: jest.fn(),
      },
      feeStructures: {
        findFirst: jest.fn(),
      },
      financeAccountMappings: { findMany: jest.fn().mockResolvedValue([]) },
      ledgerAccount: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      ledgerJournal: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      ledgerPosting: {
        findMany: jest.fn(),
        createMany: jest.fn(),
      },
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      $transaction: jest.fn(async (callback: any) => callback(prismaMock)),
    };

    return prismaMock;
  };

  const createService = () => {
    const prismaMock = createPrismaMock();
    const service = new LedgerService(prismaMock);
    return { service, prismaMock };
  };

  it('builds a student receivable statement without cancelling both sides of a journal and includes opening balance', async () => {
    const { service, prismaMock } = createService();
    const entry = (id: string, direction: string, amount: string) => ({
      id, journalId: `journal-${id}`, direction, amount, currency: 'EGP',
      accountId: 'receivable', account: { code: '1400', name: 'Student receivables' },
      journal: { journalNo: id, journalDate: new Date('2026-02-10'), status: 'POSTED', sourceType: 'FeePayment' },
      createdAt: new Date('2026-02-10'),
    });
    prismaMock.ledgerJournal.findMany.mockResolvedValue([{ id: 'journal-payment' }, { id: 'journal-charge' }]);
    prismaMock.ledgerPosting.findMany
      .mockResolvedValueOnce([entry('payment', 'CREDIT', '20.10'), entry('charge', 'DEBIT', '5.03')])
      .mockResolvedValueOnce([{ direction: 'DEBIT', amount: '100.10' }]);

    const statement = await service.getStudentStatement('school-1', 'student-1', { dateFrom: '2026-02-01' });
    expect(statement.summary).toEqual({ openingBalance: 100.1, debitTotal: 5.03, creditTotal: 20.1, closingBalance: 85.03 });
    expect(statement.entries.map((row) => row.runningBalance)).toEqual([80, 85.03]);
    expect(prismaMock.ledgerPosting.findMany.mock.calls[0][0].where).toEqual(expect.objectContaining({
      schoolId: 'school-1', studentId: 'student-1', account: { schoolId: 'school-1', OR: [
        { type: 'RECEIVABLE' },
        { accountingMappings: { some: { schoolId: 'school-1', mappingKey: 'STUDENT_RECEIVABLE', isActive: true } } },
      ] },
    }));
    expect(prismaMock.ledgerPosting.findMany.mock.calls[1][0].where.journal.journalDate).toEqual({ lt: new Date('2026-02-01') });
  });

  it('creates a balanced journal successfully', async () => {
    const { service, prismaMock } = createService();

    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.journalNo?.startsWith) return null;
      if (where?.sourceType === 'FEE' && where?.sourceEventType === 'PAYMENT') return null;
      if (where?.id === 'journal-1') {
        return {
          id: 'journal-1',
          schoolId: 'school-1',
          journalNo: 'JRN-20260428-000001',
          journalDate: new Date('2026-04-28T00:00:00.000Z'),
          sourceType: 'FEE',
          sourceId: 'source-1',
          sourceEventType: 'PAYMENT',
          description: 'Payment received',
          status: 'POSTED',
          currency: 'EGP',
          totalDebit: '100.00',
          totalCredit: '100.00',
          sourceIdempotencyKey: 'idem-1',
          requestHash: 'hash-1',
          reversalOfJournalId: null,
          auditMeta: null,
          createdBy: 'user-1',
          createdAt: new Date('2026-04-28T00:00:00.000Z'),
          updatedAt: new Date('2026-04-28T00:00:00.000Z'),
          _count: { postings: 2 },
        };
      }

      return null;
    });

    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where.code === '1100' || where.id === 'acc-1') {
        return {
          id: 'acc-1',
          schoolId: 'school-1',
          code: '1100',
          name: 'Cash on Hand',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      if (where.code === '1200' || where.id === 'acc-2') {
        return {
          id: 'acc-2',
          schoolId: 'school-1',
          code: '1200',
          name: 'Cash in Bank',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      return null;
    });

    prismaMock.ledgerJournal.create.mockResolvedValue({
      id: 'journal-1',
    });

    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });

    const journal = await service.createJournal({
      schoolId: 'school-1',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FEE',
      sourceId: 'source-1',
      sourceEventType: 'PAYMENT',
      description: 'Payment received',
      currency: 'EGP',
      sourceIdempotencyKey: 'idem-1',
      requestHash: 'hash-1',
      createdBy: 'user-1',
      lines: [
        { accountCode: '1100', direction: 'DEBIT', amount: 100 },
        { accountCode: '1200', direction: 'CREDIT', amount: 100 },
      ],
    });

    expect(journal.id).toBe('journal-1');
    expect(prismaMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.ledgerPosting.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({ lineNo: 1, direction: 'DEBIT', amount: new Prisma.Decimal(100), accountId: 'acc-1' }),
          expect.objectContaining({ lineNo: 2, direction: 'CREDIT', amount: new Prisma.Decimal(100), accountId: 'acc-2' }),
        ],
      }),
    );
  });

  it('retries journal creation when a journal number collides under concurrent writes', async () => {
    const { service, prismaMock } = createService();

    const journalById = (id: string) => ({
      id,
      schoolId: 'school-1',
      journalNo: id === 'journal-1' ? 'JRN-20260428-000001' : 'JRN-20260428-000002',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FEE',
      sourceId: id === 'journal-1' ? 'source-1' : 'source-2',
      sourceEventType: 'PAYMENT',
      description: 'Payment received',
      status: 'POSTED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: id === 'journal-1' ? 'idem-1' : 'idem-2',
      requestHash: null,
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 2 },
    });

    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.sourceType === 'FEE' && where?.sourceEventType === 'PAYMENT') {
        return null;
      }

      if (where?.id === 'journal-1') {
        return journalById('journal-1');
      }

      if (where?.id === 'journal-2') {
        return journalById('journal-2');
      }

      if (where?.journalNo?.startsWith) {
        return null;
      }

      return null;
    });

    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where.code === '1100' || where.id === 'acc-1') {
        return {
          id: 'acc-1',
          schoolId: 'school-1',
          code: '1100',
          name: 'Cash on Hand',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      if (where.code === '1200' || where.id === 'acc-2') {
        return {
          id: 'acc-2',
          schoolId: 'school-1',
          code: '1200',
          name: 'Cash in Bank',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      return null;
    });

    prismaMock.ledgerJournal.create
      .mockResolvedValueOnce({ id: 'journal-1' })
      .mockRejectedValueOnce(new Error('journal number collision'))
      .mockResolvedValueOnce({ id: 'journal-2' });
    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });
    const isConflictSpy = jest.spyOn(service as any, 'isJournalNumberConflict').mockReturnValue(true);

    const results = await Promise.all([
      service.createJournal({
        schoolId: 'school-1',
        journalDate: new Date('2026-04-28T00:00:00.000Z'),
        sourceType: 'FEE',
        sourceId: 'source-1',
        sourceEventType: 'PAYMENT',
        lines: [
          { accountCode: '1100', direction: 'DEBIT', amount: 100 },
          { accountCode: '1200', direction: 'CREDIT', amount: 100 },
        ],
      }),
      service.createJournal({
        schoolId: 'school-1',
        journalDate: new Date('2026-04-28T00:00:00.000Z'),
        sourceType: 'FEE',
        sourceId: 'source-2',
        sourceEventType: 'PAYMENT',
        lines: [
          { accountCode: '1100', direction: 'DEBIT', amount: 100 },
          { accountCode: '1200', direction: 'CREDIT', amount: 100 },
        ],
      }),
    ]);

    expect(results).toHaveLength(2);
    expect(prismaMock.ledgerJournal.create).toHaveBeenCalledTimes(3);
    isConflictSpy.mockRestore();
  });

  it('rejects an unbalanced journal', async () => {
    const { service, prismaMock } = createService();

    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where.code === '1100') {
        return {
          id: 'acc-1',
          schoolId: 'school-1',
          code: '1100',
          name: 'Cash on Hand',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      if (where.code === '1200') {
        return {
          id: 'acc-2',
          schoolId: 'school-1',
          code: '1200',
          name: 'Cash in Bank',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      return null;
    });

    await expect(
      service.createJournal({
        schoolId: 'school-1',
        journalDate: new Date('2026-04-28T00:00:00.000Z'),
        sourceType: 'FEE',
        sourceEventType: 'PAYMENT',
        lines: [
          { accountCode: '1100', direction: 'DEBIT', amount: 100 },
          { accountCode: '1200', direction: 'CREDIT', amount: 50 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.ledgerJournal.create).not.toHaveBeenCalled();
  });

  it('rejects inactive account lines', async () => {
    const { service, prismaMock } = createService();

    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findFirst.mockResolvedValue({
      id: 'acc-1',
      schoolId: 'school-1',
      code: '1100',
      name: 'Cash on Hand',
      nameAr: null,
      type: 'ASSET',
      normalBalance: 'DEBIT',
      parentAccountId: null,
      isActive: false,
    });

    await expect(
      service.createJournal({
        schoolId: 'school-1',
        journalDate: new Date('2026-04-28T00:00:00.000Z'),
        sourceType: 'FEE',
        sourceEventType: 'PAYMENT',
        lines: [
          { accountCode: '1100', direction: 'DEBIT', amount: 100 },
          { accountCode: '1100', direction: 'CREDIT', amount: 100 },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns an existing journal for a duplicate source event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.sourceType === 'FEE' && where?.sourceEventType === 'PAYMENT') {
        return {
          id: 'existing-journal',
          schoolId: 'school-1',
          journalNo: 'JRN-20260428-000002',
          journalDate: new Date('2026-04-28T00:00:00.000Z'),
          sourceType: 'FEE',
          sourceId: 'source-1',
          sourceEventType: 'PAYMENT',
          description: 'Existing journal',
          status: 'POSTED',
          currency: 'EGP',
          totalDebit: '100.00',
          totalCredit: '100.00',
          sourceIdempotencyKey: 'idem-1',
          requestHash: null,
          reversalOfJournalId: null,
          auditMeta: null,
          createdBy: 'user-1',
          createdAt: new Date('2026-04-28T00:00:00.000Z'),
          updatedAt: new Date('2026-04-28T00:00:00.000Z'),
          _count: { postings: 2 },
        };
      }

      return null;
    });

    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => ({
      id: where.code === '1100' ? 'acc-1' : 'acc-2',
      schoolId: 'school-1',
      code: where.code,
      name: 'Account',
      nameAr: null,
      type: 'ASSET',
      normalBalance: 'DEBIT',
      parentAccountId: null,
      isActive: true,
    }));
    prismaMock.ledgerPosting.findMany.mockResolvedValue([
      { accountId: 'acc-1', direction: 'DEBIT', amount: '100.00', studentId: null, invoiceId: null, walletId: null, cafeteriaOrderId: null },
      { accountId: 'acc-2', direction: 'CREDIT', amount: '100.00', studentId: null, invoiceId: null, walletId: null, cafeteriaOrderId: null },
    ]);

    const journal = await service.createJournal({
      schoolId: 'school-1',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FEE',
      sourceId: 'source-1',
      sourceEventType: 'PAYMENT',
      currency: 'EGP',
      lines: [
        { accountCode: '1100', direction: 'DEBIT', amount: 100 },
        { accountCode: '1200', direction: 'CREDIT', amount: 100 },
      ],
    });

    expect(journal.id).toBe('existing-journal');
    expect(prismaMock.ledgerJournal.create).not.toHaveBeenCalled();
    expect(prismaMock.ledgerPosting.createMany).not.toHaveBeenCalled();
  });

  it('creates a reversal journal with opposite lines', async () => {
    const { service, prismaMock } = createService();

    const originalJournal = {
      id: 'orig-journal',
      schoolId: 'school-1',
      journalNo: 'JRN-20260428-000010',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FEE',
      sourceId: 'source-1',
      sourceEventType: 'PAYMENT',
      description: 'Original payment',
      status: 'POSTED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: 'idem-1',
      requestHash: 'hash-1',
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 2 },
      postings: [
        {
          id: 'p1',
          schoolId: 'school-1',
          journalId: 'orig-journal',
          lineNo: 1,
          accountId: 'acc-1',
          direction: 'DEBIT',
          amount: '100.00',
          currency: 'EGP',
          studentId: 'student-1',
          invoiceId: 'invoice-1',
          paymentId: 'payment-1',
          adjustmentId: null,
          reversalId: null,
          walletId: null,
          cafeteriaOrderId: null,
          termId: null,
          classId: null,
          memo: 'tuition',
          dimensionMeta: null,
          createdAt: new Date('2026-04-28T00:00:00.000Z'),
          account: {
            id: 'acc-1',
            schoolId: 'school-1',
            code: '1100',
            name: 'Cash on Hand',
            nameAr: null,
            type: 'ASSET',
            normalBalance: 'DEBIT',
            parentAccountId: null,
            isActive: true,
          },
        },
        {
          id: 'p2',
          schoolId: 'school-1',
          journalId: 'orig-journal',
          lineNo: 2,
          accountId: 'acc-2',
          direction: 'CREDIT',
          amount: '100.00',
          currency: 'EGP',
          studentId: 'student-1',
          invoiceId: 'invoice-1',
          paymentId: 'payment-1',
          adjustmentId: null,
          reversalId: null,
          walletId: null,
          cafeteriaOrderId: null,
          termId: null,
          classId: null,
          memo: 'tuition',
          dimensionMeta: null,
          createdAt: new Date('2026-04-28T00:00:00.000Z'),
          account: {
            id: 'acc-2',
            schoolId: 'school-1',
            code: '1200',
            name: 'Cash in Bank',
            nameAr: null,
            type: 'ASSET',
            normalBalance: 'DEBIT',
            parentAccountId: null,
            isActive: true,
          },
        },
      ],
    };

    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.id === 'orig-journal') {
        return originalJournal;
      }

      if (where?.sourceType === 'FEE' && where?.sourceEventType === 'REVERSAL') {
        return null;
      }

      if (where?.journalNo?.startsWith) {
        return null;
      }

      if (where?.id === 'reversal-journal') {
        return {
          id: 'reversal-journal',
          schoolId: 'school-1',
          journalNo: 'JRN-20260428-000011',
          journalDate: new Date('2026-04-28T00:00:00.000Z'),
          sourceType: 'FEE',
          sourceId: 'orig-journal',
          sourceEventType: 'REVERSAL',
          description: 'Duplicate reversal',
          status: 'POSTED',
          currency: 'EGP',
          totalDebit: '100.00',
          totalCredit: '100.00',
          sourceIdempotencyKey: null,
          requestHash: null,
          reversalOfJournalId: 'orig-journal',
          auditMeta: null,
          createdBy: 'user-2',
          createdAt: new Date('2026-04-28T00:00:00.000Z'),
          updatedAt: new Date('2026-04-28T00:00:00.000Z'),
          _count: { postings: 2 },
        };
      }

      return null;
    });

    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where.id === 'acc-1' || where.code === '1100') {
        return {
          id: 'acc-1',
          schoolId: 'school-1',
          code: '1100',
          name: 'Cash on Hand',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      if (where.id === 'acc-2' || where.code === '1200') {
        return {
          id: 'acc-2',
          schoolId: 'school-1',
          code: '1200',
          name: 'Cash in Bank',
          nameAr: null,
          type: 'ASSET',
          normalBalance: 'DEBIT',
          parentAccountId: null,
          isActive: true,
        };
      }

      return null;
    });

    prismaMock.ledgerJournal.create.mockResolvedValue({ id: 'reversal-journal' });
    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });
    prismaMock.ledgerJournal.updateMany.mockResolvedValue({ count: 1 });

    const reversal = await service.reverseJournal('orig-journal', 'refund requested', 'user-2');

    expect(reversal.id).toBe('reversal-journal');
    expect(prismaMock.ledgerJournal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sourceType: 'FEE',
          sourceId: 'orig-journal',
          sourceEventType: 'REVERSAL',
          reversalOfJournalId: 'orig-journal',
        }),
      }),
    );

    expect(prismaMock.ledgerPosting.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({ direction: 'CREDIT', amount: new Prisma.Decimal(100) }),
          expect.objectContaining({ direction: 'DEBIT', amount: new Prisma.Decimal(100) }),
        ],
      }),
    );

    expect(prismaMock.ledgerJournal.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'orig-journal',
          status: 'POSTED',
        }),
        data: expect.objectContaining({
          status: 'REVERSED',
          reversalOfJournalId: 'reversal-journal',
        }),
      }),
    );
  });

  it('throws when reversing an already reversed journal without a reversal link', async () => {
    const { service, prismaMock } = createService();

    prismaMock.ledgerJournal.findFirst.mockResolvedValue({
      id: 'orig-journal',
      schoolId: 'school-1',
      journalNo: 'JRN-20260428-000010',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FEE',
      sourceId: 'source-1',
      sourceEventType: 'PAYMENT',
      description: 'Original payment',
      status: 'REVERSED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: null,
      requestHash: null,
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 0 },
    });

    await expect(service.reverseJournal('orig-journal', 'refund requested', 'user-2')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('returns reconciliation summary with missing and duplicate journal counts', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices = {
      findMany: jest.fn().mockResolvedValue([
        { id: 'invoice-1', totalAmount: '100.00', issueDate: new Date('2026-04-28T00:00:00.000Z') },
        { id: 'invoice-2', totalAmount: '200.00', issueDate: new Date('2026-04-28T00:00:00.000Z') },
      ]),
    };
    prismaMock.feePayments = {
      findMany: jest.fn().mockResolvedValue([
        { id: 'payment-1', amount: '50.00', paymentDate: new Date('2026-04-28T00:00:00.000Z') },
      ]),
    };
    prismaMock.feeAdjustments = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'adjustment-1',
          amount: '10.00',
          effectiveDate: new Date('2026-04-28T00:00:00.000Z'),
          type: 'Credit',
        },
      ]),
    };
    prismaMock.feePaymentReversals = {
      findMany: jest.fn().mockResolvedValue([
        { id: 'reversal-1', amount: '5.00', createdAt: new Date('2026-04-28T00:00:00.000Z') },
      ]),
    };
    prismaMock.ledgerJournal = {
      ...prismaMock.ledgerJournal,
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'j-invoice-1',
          sourceType: 'FeeInvoice',
          sourceId: 'invoice-1',
          sourceEventType: 'CREATED',
          totalDebit: '100.00',
        },
        {
          id: 'j-payment-1',
          sourceType: 'FeePayment',
          sourceId: 'payment-1',
          sourceEventType: 'RECEIVED',
          totalDebit: '50.00',
        },
        {
          id: 'j-payment-dup',
          sourceType: 'FeePayment',
          sourceId: 'payment-1',
          sourceEventType: 'RECEIVED',
          totalDebit: '50.00',
        },
        {
          id: 'j-adjustment-1',
          sourceType: 'FeeAdjustment',
          sourceId: 'adjustment-1',
          sourceEventType: 'CREATED',
          totalDebit: '10.00',
        },
      ]),
    };

    const summary = await service.getReconciliationSummary('school-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
    } as any);

    expect(summary.missingLedgerJournalsCount).toBe(2);
    expect(summary.duplicateConflictingJournalCount).toBe(1);
    expect(summary.invoices.missingJournalCount).toBe(1);
    expect(summary.payments.duplicateJournalCount).toBe(1);
    expect(summary.adjustments.ledgerTotal).toBe(10);
    expect(summary.reversals.missingJournalCount).toBe(1);
  });

  it('returns dry-run details for missing invoice journals', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        totalAmount: '90.00',
        financialIdentitySnapshot: { grossAmount: '100.00' },
        adjustments: [{ type: 'Credit', amount: '10.00' }],
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true },
      { code: '3100', isActive: true },
    ]);

    const dryRun = await service.getBackfillDryRun('school-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      includeDetails: true,
    } as any);

    expect(dryRun.invoices.wouldCreateCount).toBe(1);
    expect(dryRun.invoices.alreadyJournaledCount).toBe(0);
    expect(dryRun.invoices.missingAccountCount).toBe(0);
    expect(dryRun.invoices.estimatedDebitTotal).toBe(100);
    expect(dryRun.invoices.details?.[0]).toEqual(
      expect.objectContaining({
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
        status: 'WOULD_CREATE',
      }),
    );
  });

  it('backfills the original invoice charge before separate adjustments', async () => {
    const { service } = createService();
    const journal = jest.spyOn(service, 'createJournal').mockResolvedValue({ id: 'journal' } as any);
    const tx = {
      ledgerAccount: { findMany: jest.fn().mockResolvedValue([{ code: '1400' }, { code: '3100' }]) },
      financeAccountMappings: { findMany: jest.fn().mockResolvedValue([]) },
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ financeMode: 'BillingOnly' }) },
    };
    await (service as any).createBackfillInvoiceJournal(tx, {
      schoolId: 'school-1', invoice: {
        id: 'invoice-1', invoiceNumber: 'INV-1', studentId: 'student-1', issueDate: new Date('2026-01-01'),
        totalAmount: '90', financialIdentitySnapshot: { grossAmount: '100' }, adjustments: [{ type: 'Credit', amount: '10' }],
      },
    });
    expect(journal.mock.calls[0][0].lines.map((line) => line.amount)).toEqual([100, 100]);
  });

  it('uses the school account mappings when backfilling an invoice', async () => {
    const { service } = createService();
    const journal = jest.spyOn(service, 'createJournal').mockResolvedValue({ id: 'journal' } as any);
    const tx = {
      ledgerAccount: { findMany: jest.fn().mockResolvedValue([{ code: 'AR-CUSTOM' }, { code: 'REV-CUSTOM' }]) },
      financeAccountMappings: { findMany: jest.fn().mockResolvedValue([
        { mappingKey: 'STUDENT_RECEIVABLE', account: { code: 'AR-CUSTOM', isActive: true, schoolId: 'school-1' } },
        { mappingKey: 'TUITION_REVENUE', account: { code: 'REV-CUSTOM', isActive: true, schoolId: 'school-1' } },
      ]) },
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ financeMode: 'BillingOnly' }) },
    };
    await (service as any).createBackfillInvoiceJournal(tx, { schoolId: 'school-1', invoice: {
      id: 'invoice-1', invoiceNumber: 'INV-1', studentId: 'student-1', issueDate: new Date('2026-01-01'), totalAmount: '100',
    } });
    expect(journal.mock.calls[0][0].lines.map((line) => line.accountCode)).toEqual(['AR-CUSTOM', 'REV-CUSTOM']);
  });

  it('marks already journaled records in the dry-run', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([
      {
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
      },
    ]);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true },
      { code: '3100', isActive: true },
    ]);

    const dryRun = await service.getBackfillDryRun(
      'school-1',
      { includeDetails: true } as any,
    );

    expect(dryRun.invoices.alreadyJournaledCount).toBe(1);
    expect(dryRun.invoices.wouldCreateCount).toBe(0);
    expect(dryRun.invoices.skippedCount).toBe(0);
  });

  it('detects missing accounts during payment dry-run', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([]);
    prismaMock.feePayments.findMany.mockResolvedValue([
      {
        id: 'payment-1',
        amount: '50.00',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        invoiceId: 'invoice-1',
        method: 'Cash',
        receivedByUserId: 'user-1',
        auditMeta: { action: 'PAYMENT_POSTED' },
        invoice: { termId: 'term-1', structureId: 'structure-1' },
      },
    ]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true },
    ]);

    const dryRun = await service.getBackfillDryRun(
      'school-1',
      { includeDetails: true } as any,
    );

    expect(dryRun.payments.missingAccountCount).toBe(1);
    expect(dryRun.payments.skippedCount).toBe(1);
    expect(dryRun.payments.details?.[0]).toEqual(
      expect.objectContaining({
        status: 'SKIPPED_MISSING_ACCOUNT',
      }),
    );
  });

  it('detects unsupported payment methods in payment dry-run', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([]);
    prismaMock.feePayments.findMany.mockResolvedValue([
      {
        id: 'payment-1',
        amount: '50.00',
        paymentDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        invoiceId: 'invoice-1',
        method: 'Cheque',
        receivedByUserId: 'user-1',
        auditMeta: { action: 'PAYMENT_POSTED' },
        invoice: { termId: 'term-1', structureId: 'structure-1' },
      },
    ]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1100', isActive: true },
      { code: '1200', isActive: true },
      { code: '1300', isActive: true },
      { code: '1400', isActive: true },
    ]);

    const dryRun = await service.getBackfillDryRun(
      'school-1',
      { includeDetails: true } as any,
    );

    expect(dryRun.payments.unsupportedMethodCount).toBe(1);
    expect(dryRun.payments.skippedCount).toBe(1);
    expect(dryRun.payments.details?.[0]).toEqual(
      expect.objectContaining({
        status: 'SKIPPED_UNSUPPORTED_METHOD',
      }),
    );
  });

  it('creates missing invoice journals during backfill apply', async () => {
    const { service, prismaMock } = createService();
    const createdJournal = {
      id: 'journal-1',
      schoolId: 'school-1',
      journalNo: 'JRN-20260428-000001',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FeeInvoice',
      sourceId: 'invoice-1',
      sourceEventType: 'CREATED',
      description: 'Fee invoice created: INV-001',
      status: 'POSTED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: 'ledger:fee-invoice-created:invoice-1',
      requestHash: null,
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 2 },
    };

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
      { code: '3100', isActive: true, id: 'acc-3100' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      if (where?.code === '3100' || where?.id === 'acc-3100') {
        return {
          id: 'acc-3100',
          schoolId: 'school-1',
          code: '3100',
          name: 'Tuition Revenue',
          type: 'REVENUE',
          normalBalance: 'CREDIT',
          isActive: true,
        };
      }

      return null;
    });
    prismaMock.feeStructures.findFirst.mockResolvedValue({ classId: 'class-1' });
    prismaMock.ledgerJournal.create.mockResolvedValue({ id: 'journal-1' });
    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.id === 'journal-1') {
        return createdJournal;
      }

      return null;
    });
    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
    } as any);

    expect(result.processedCount).toBe(1);
    expect(result.createdCount).toBe(1);
    expect(result.skippedCount).toBe(0);
    expect(result.failedCount).toBe(0);
    expect(result.results[0]).toEqual(
      expect.objectContaining({
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
        status: 'CREATED',
        journalId: 'journal-1',
      }),
    );
    expect(prismaMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
  });

  it('skips already journaled records during backfill apply', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([
      {
        id: 'existing-journal',
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
      },
    ]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
      { code: '3100', isActive: true, id: 'acc-3100' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      if (where?.code === '3100' || where?.id === 'acc-3100') {
        return {
          id: 'acc-3100',
          schoolId: 'school-1',
          code: '3100',
          name: 'Tuition Revenue',
          type: 'REVENUE',
          normalBalance: 'CREDIT',
          isActive: true,
        };
      }

      return null;
    });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
    } as any);

    expect(result.processedCount).toBe(1);
    expect(result.createdCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(result.results[0]).toEqual(
      expect.objectContaining({
        status: 'SKIPPED_ALREADY_JOURNALED',
      }),
    );
    expect(prismaMock.ledgerJournal.create).not.toHaveBeenCalled();
  });

  it('skips missing ledger accounts during backfill apply', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      return null;
    });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
    } as any);

    expect(result.processedCount).toBe(1);
    expect(result.createdCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(result.results[0]).toEqual(
      expect.objectContaining({
        status: 'SKIPPED_MISSING_ACCOUNT',
      }),
    );
    expect(prismaMock.ledgerJournal.create).not.toHaveBeenCalled();
  });

  it('continues after one failed record during backfill apply', async () => {
    const { service, prismaMock } = createService();
    const createdJournal = {
      id: 'journal-1',
      schoolId: 'school-1',
      journalNo: 'JRN-20260428-000001',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FeeInvoice',
      sourceId: 'invoice-1',
      sourceEventType: 'CREATED',
      description: 'Fee invoice created: INV-001',
      status: 'POSTED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: 'ledger:fee-invoice-created:invoice-1',
      requestHash: null,
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 2 },
    };

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
      {
        id: 'invoice-2',
        invoiceNumber: 'INV-002',
        totalAmount: '120.00',
        issueDate: new Date('2026-04-29T00:00:00.000Z'),
        studentId: 'student-2',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
      { code: '3100', isActive: true, id: 'acc-3100' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      if (where?.code === '3100' || where?.id === 'acc-3100') {
        return {
          id: 'acc-3100',
          schoolId: 'school-1',
          code: '3100',
          name: 'Tuition Revenue',
          type: 'REVENUE',
          normalBalance: 'CREDIT',
          isActive: true,
        };
      }

      return null;
    });
    prismaMock.feeStructures.findFirst.mockResolvedValue({ classId: 'class-1' });
    prismaMock.ledgerJournal.create
      .mockResolvedValueOnce({ id: 'journal-1' })
      .mockRejectedValueOnce(new Error('boom'));
    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.id === 'journal-1') {
        return createdJournal;
      }

      return null;
    });
    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
    } as any);

    expect(result.processedCount).toBe(2);
    expect(result.createdCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceId: 'invoice-1', status: 'CREATED' }),
        expect.objectContaining({ sourceId: 'invoice-2', status: 'FAILED' }),
      ]),
    );
  });

  it('respects maxRecords during backfill apply', async () => {
    const { service, prismaMock } = createService();
    const createdJournal = {
      id: 'journal-1',
      schoolId: 'school-1',
      journalNo: 'JRN-20260428-000001',
      journalDate: new Date('2026-04-28T00:00:00.000Z'),
      sourceType: 'FeeInvoice',
      sourceId: 'invoice-1',
      sourceEventType: 'CREATED',
      description: 'Fee invoice created: INV-001',
      status: 'POSTED',
      currency: 'EGP',
      totalDebit: '100.00',
      totalCredit: '100.00',
      sourceIdempotencyKey: 'ledger:fee-invoice-created:invoice-1',
      requestHash: null,
      reversalOfJournalId: null,
      auditMeta: null,
      createdBy: 'user-1',
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      _count: { postings: 2 },
    };

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
      {
        id: 'invoice-2',
        invoiceNumber: 'INV-002',
        totalAmount: '120.00',
        issueDate: new Date('2026-04-29T00:00:00.000Z'),
        studentId: 'student-2',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
      { code: '3100', isActive: true, id: 'acc-3100' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      if (where?.code === '3100' || where?.id === 'acc-3100') {
        return {
          id: 'acc-3100',
          schoolId: 'school-1',
          code: '3100',
          name: 'Tuition Revenue',
          type: 'REVENUE',
          normalBalance: 'CREDIT',
          isActive: true,
        };
      }

      return null;
    });
    prismaMock.feeStructures.findFirst.mockResolvedValue({ classId: 'class-1' });
    prismaMock.ledgerJournal.create.mockResolvedValue({ id: 'journal-1' });
    prismaMock.ledgerJournal.findFirst.mockImplementation(({ where }: any) => {
      if (where?.id === 'journal-1') {
        return createdJournal;
      }

      return null;
    });
    prismaMock.ledgerPosting.createMany.mockResolvedValue({ count: 2 });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
      maxRecords: 1,
    } as any);

    expect(result.processedCount).toBe(1);
    expect(result.results).toHaveLength(1);
    expect(prismaMock.ledgerJournal.create).toHaveBeenCalledTimes(1);
  });

  it('does not write when all records are skipped during backfill apply', async () => {
    const { service, prismaMock } = createService();

    prismaMock.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        totalAmount: '100.00',
        issueDate: new Date('2026-04-28T00:00:00.000Z'),
        studentId: 'student-1',
        termId: 'term-1',
        structureId: 'structure-1',
        isVoided: false,
      },
    ]);
    prismaMock.feePayments.findMany.mockResolvedValue([]);
    prismaMock.feeAdjustments.findMany.mockResolvedValue([]);
    prismaMock.feePaymentReversals.findMany.mockResolvedValue([]);
    prismaMock.ledgerJournal.findMany.mockResolvedValue([
      {
        id: 'existing-journal',
        sourceType: 'FeeInvoice',
        sourceId: 'invoice-1',
        sourceEventType: 'CREATED',
      },
    ]);
    prismaMock.ledgerJournal.findFirst.mockResolvedValue(null);
    prismaMock.ledgerAccount.findMany.mockResolvedValue([
      { code: '1400', isActive: true, id: 'acc-1400' },
      { code: '3100', isActive: true, id: 'acc-3100' },
    ]);
    prismaMock.ledgerAccount.findFirst.mockImplementation(({ where }: any) => {
      if (where?.code === '1400' || where?.id === 'acc-1400') {
        return {
          id: 'acc-1400',
          schoolId: 'school-1',
          code: '1400',
          name: 'Student Receivables',
          type: 'RECEIVABLE',
          normalBalance: 'DEBIT',
          isActive: true,
        };
      }

      if (where?.code === '3100' || where?.id === 'acc-3100') {
        return {
          id: 'acc-3100',
          schoolId: 'school-1',
          code: '3100',
          name: 'Tuition Revenue',
          type: 'REVENUE',
          normalBalance: 'CREDIT',
          isActive: true,
        };
      }

      return null;
    });

    const result = await service.applyBackfill('school-1', 'user-1', {
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30',
      dryRunFirst: false,
      sourceTypes: ['FeeInvoice'],
    } as any);

    expect(result.createdCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(prismaMock.ledgerJournal.create).not.toHaveBeenCalled();
    expect(prismaMock.ledgerPosting.createMany).not.toHaveBeenCalled();
  });
});
