import { ConflictException, NotFoundException } from '@nestjs/common';
import { PaymentMethod, TransactionType } from '@prisma/client';
import { WalletService } from './wallet.service';

describe('WalletService', () => {
  const makePrismaMock = () => {
    const prismaMock: any = {
      students: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      idempotencyKeys: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
      studentWallets: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      walletTransactions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'wallet-1', schoolId: 'school-1', balance: 100 }]),
      ledgerAccount: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (callback: any) => callback(prismaMock)),
    };

    return prismaMock;
  };

  const createService = () => {
    const prismaMock = makePrismaMock();
    const ledgerMock = {
      createJournal: jest.fn(),
      reverseJournal: jest.fn(),
      resolveMappedCode: jest.fn(async (_db: unknown, _school: string, _key: string, fallback: string) => fallback),
      ensureBlueprintAccounts: jest.fn(async () => undefined),
    } as any;
    const service = new WalletService(prismaMock, ledgerMock);
    return { service, prismaMock, ledgerMock };
  };

  const makeWallet = (overrides: Record<string, unknown> = {}) => ({
    id: 'wallet-1',
    schoolId: 'school-1',
    studentId: 'student-1',
    balance: 0,
    isFrozen: false,
    frozenAt: null,
    frozenReason: null,
    createdAt: new Date('2026-04-28T00:00:00.000Z'),
    updatedAt: new Date('2026-04-28T00:00:00.000Z'),
    ...overrides,
  });

  const makeTransaction = (overrides: Record<string, unknown> = {}) => ({
    id: 'tx-1',
    schoolId: 'school-1',
    walletId: 'wallet-1',
    amount: 100,
    transactionType: TransactionType.Credit,
    paymentMethod: PaymentMethod.Cash,
    idempotencyKey: 'idem-1',
    referenceType: 'MANUAL_TOP_UP',
    referenceId: null,
    reversalOfTransactionId: null,
    ledgerJournalId: null,
    note: 'top up',
    balanceBefore: 0,
    balanceAfter: 100,
    createdBy: 'user-1',
    currency: 'EGP',
    createdAt: new Date('2026-04-28T00:00:00.000Z'),
    updatedAt: new Date('2026-04-28T00:00:00.000Z'),
    ...overrides,
  });

  it('scopes student search to the current school and bounds results', async () => {
    const { service, prismaMock } = createService();
    prismaMock.students.findMany.mockResolvedValue([{ id: 'student-1', studentCode: 'ST-1', users: { fullName: 'Student', nameAr: 'طالب' } }]);
    await expect(service.searchStudents('school-1', 'طالب')).resolves.toEqual([{ id: 'student-1', code: 'ST-1', name: 'طالب' }]);
    expect(prismaMock.students.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', isDeleted: false }), take: 20 }));
    await expect(service.searchStudents('school-1', 'a')).resolves.toEqual([]);
    expect(prismaMock.students.findMany).toHaveBeenCalledTimes(1);
  });

  it('persists pending operations under the school and accountant identity', async () => {
    const { service, prismaMock } = createService();
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet());
    await service.registerOperation('school-1', 'cashier-1', { kind: 'top-up', walletId: 'wallet-1', key: 'key-1', amount: 25 });
    expect(prismaMock.idempotencyKeys.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ scope: 'wallet:operations:school-1:cashier-1', status: 'Processing', resourceId: 'wallet-1' }) }));
  });

  it('rejects amounts with fractions smaller than the currency minor unit', async () => {
    const { service, prismaMock } = createService();
    await expect(service.topUp('school-1', 'wallet-1', { amount: 1.005 })).rejects.toThrow('at most two decimal places');
    expect(prismaMock.studentWallets.update).not.toHaveBeenCalled();
  });

  it('cannot execute an operation outside the accountant scope', async () => {
    const { service, prismaMock } = createService();
    prismaMock.idempotencyKeys.findUnique.mockResolvedValue(null);
    await expect(service.executeOperation('school-2', 'cashier-2', 'key-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaMock.idempotencyKeys.findUnique).toHaveBeenCalledWith({ where: { scope_idempotencyKey: { scope: 'wallet:operations:school-2:cashier-2', idempotencyKey: 'key-1' } } });
  });

  it('creates a wallet for a student', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.studentWallets.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.create.mockResolvedValue(makeWallet());

    const wallet = await service.createWalletForStudent('school-1', 'student-1', 'user-1');

    expect(wallet.id).toBe('wallet-1');
    expect(wallet.balance).toBe(0);
    expect(prismaMock.studentWallets.create).toHaveBeenCalledTimes(1);
  });

  it('provisions missing wallets for a school without duplicating existing ones', async () => {
    const { service, prismaMock } = createService();

    prismaMock.schools = { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) };
    prismaMock.students.findMany.mockResolvedValue([{ id: 'student-1' }, { id: 'student-2' }]);
    prismaMock.studentWallets.findMany.mockResolvedValue([{ studentId: 'student-1' }]);
    prismaMock.students.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'student-2') {
        return { id: 'student-2', schoolId: 'school-1' };
      }
      if (where?.id === 'student-1') {
        return { id: 'student-1', schoolId: 'school-1' };
      }
      return null;
    });
    prismaMock.studentWallets.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.studentId === 'student-2') {
        return null;
      }
      return { id: 'wallet-1', schoolId: 'school-1', studentId: 'student-1', balance: 0, isFrozen: false };
    });
    prismaMock.studentWallets.create.mockResolvedValue(makeWallet({ id: 'wallet-2', studentId: 'student-2' }));

    const result = await service.provisionMissingWalletsForSchool('school-1', 'user-1');

    expect(result.createdCount).toBe(1);
    expect(result.skippedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(prismaMock.studentWallets.create).toHaveBeenCalledTimes(1);
  });

  it('uses EGP for new wallet transactions', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 50 }));
    prismaMock.$queryRaw.mockResolvedValue([makeWallet({ balance: 50 })]);
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.create.mockResolvedValue(
      makeTransaction({ amount: 50, balanceBefore: 50, balanceAfter: 100, currency: 'EGP' }),
    );
    prismaMock.ledgerAccount.findMany.mockImplementation(async ({ where }: any) =>
      (where?.code?.in ?? []).map((code: string) => ({ code })),
    );
    ledgerMock.createJournal.mockResolvedValue({ id: 'journal-egp' });
    prismaMock.walletTransactions.update.mockResolvedValue(makeTransaction({ ledgerJournalId: 'journal-egp' }));

    await service.topUp(
      'school-1',
      'wallet-1',
      { amount: 50, paymentMethod: PaymentMethod.Cash, idempotencyKey: 'idem-egp' },
      'user-1',
    );

    expect(prismaMock.walletTransactions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'EGP' }),
      }),
    );
  });

  it('returns the existing wallet instead of duplicating it', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet());

    await service.createWalletForStudent('school-1', 'student-1', 'user-1');
    await service.createWalletForStudent('school-1', 'student-1', 'user-1');

    expect(prismaMock.studentWallets.create).toHaveBeenCalledTimes(0);
  });

  it('tops up a wallet and writes a ledger journal', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 50 }));
    prismaMock.$queryRaw.mockResolvedValue([makeWallet({ balance: 50 })]);
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 150 }));
    prismaMock.walletTransactions.create.mockResolvedValue(makeTransaction({ amount: 100, balanceBefore: 50, balanceAfter: 150 }));
    prismaMock.ledgerAccount.findMany.mockImplementation(async ({ where }: any) =>
      (where?.code?.in ?? []).map((code: string) => ({ code })),
    );
    ledgerMock.createJournal.mockResolvedValue({ id: 'journal-1' });
    prismaMock.walletTransactions.update.mockResolvedValue(makeTransaction({ ledgerJournalId: 'journal-1' }));

    const tx = await service.topUp(
      'school-1',
      'wallet-1',
      { amount: 100, paymentMethod: PaymentMethod.Cash, note: 'cash top-up', idempotencyKey: 'idem-topup' },
      'user-1',
    );

    expect(tx.transactionType).toBe(TransactionType.Credit);
    expect(prismaMock.studentWallets.update).toHaveBeenCalled();
    expect(prismaMock.walletTransactions.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.walletTransactions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tx-1', schoolId: 'school-1' },
        data: expect.objectContaining({ ledgerJournalId: 'journal-1' }),
      }),
    );
  });

  it('deduction decreases balance', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 200 }));
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 150 }));
    prismaMock.walletTransactions.create.mockResolvedValue(
      makeTransaction({
        transactionType: TransactionType.Debit,
        amount: 50,
        balanceBefore: 200,
        balanceAfter: 150,
      }),
    );
    prismaMock.ledgerAccount.findMany.mockImplementation(async ({ where }: any) =>
      (where?.code?.in ?? []).map((code: string) => ({ code })),
    );
    ledgerMock.createJournal.mockResolvedValue({ id: 'journal-2' });

    const tx = await service.deduct(
      'school-1',
      'wallet-1',
      { amount: 50, note: 'manual deduction', idempotencyKey: 'idem-deduct' },
      'user-1',
    );

    expect(tx.transactionType).toBe(TransactionType.Debit);
    expect(prismaMock.studentWallets.updateMany).toHaveBeenCalled();
    expect(ledgerMock.createJournal).toHaveBeenCalledTimes(1);
    expect(prismaMock.walletTransactions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tx-1', schoolId: 'school-1' },
        data: expect.objectContaining({ ledgerJournalId: 'journal-2' }),
      }),
    );
  });

  it('blocks deduction when balance is insufficient', async () => {
    const { service, prismaMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 10 }));
    prismaMock.studentWallets.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.deduct('school-1', 'wallet-1', { amount: 50 }, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks deduction when wallet is frozen', async () => {
    const { service, prismaMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 100, isFrozen: true }));
    prismaMock.studentWallets.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.deduct('school-1', 'wallet-1', { amount: 10 }, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects using a credit idempotency key for a deduction', async () => {
    const { service, prismaMock } = createService();
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.findFirst.mockResolvedValue(makeTransaction({ transactionType: TransactionType.Credit }));
    await expect(service.deduct('school-1', 'wallet-1', { amount: 100, idempotencyKey: 'idem-1' })).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.studentWallets.updateMany).not.toHaveBeenCalled();
  });

  it('rejects reusing a credit key with a different amount', async () => {
    const { service, prismaMock } = createService();
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.findFirst.mockResolvedValue(makeTransaction({ amount: 100, transactionType: TransactionType.Credit }));
    await expect(service.topUp('school-1', 'wallet-1', { amount: 50, paymentMethod: PaymentMethod.Cash, idempotencyKey: 'idem-1' })).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.studentWallets.update).not.toHaveBeenCalled();
  });

  it('blocks concurrent deductions from overspending the same wallet', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    let balance = 100;
    prismaMock.studentWallets.findFirst.mockImplementation(async () =>
      makeWallet({ balance, isFrozen: false }),
    );
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.updateMany.mockImplementation(async ({ data }: any) => {
      const decrement = typeof data?.balance?.decrement === 'object' && typeof data.balance.decrement.toNumber === 'function'
        ? data.balance.decrement.toNumber()
        : Number(data?.balance?.decrement ?? 0);

      if (balance < decrement) {
        return { count: 0 };
      }

      balance -= decrement;
      return { count: 1 };
    });
    prismaMock.studentWallets.update.mockImplementation(async ({ data }: any) => makeWallet({ balance: data.balance.toNumber?.() ?? balance }));
    prismaMock.walletTransactions.create.mockImplementation(async ({ data }: any) =>
      makeTransaction({
        id: data.id ?? `tx-${Math.random()}`,
        transactionType: TransactionType.Debit,
        amount: 80,
        balanceBefore: data.balanceBefore,
        balanceAfter: data.balanceAfter,
      }),
    );
    prismaMock.walletTransactions.update.mockImplementation(async ({ data }: any) => makeTransaction({ ledgerJournalId: data.ledgerJournalId }));
    prismaMock.ledgerAccount.findMany.mockImplementation(async ({ where }: any) =>
      (where?.code?.in ?? []).map((code: string) => ({ code })),
    );
    ledgerMock.createJournal.mockResolvedValue({ id: 'journal-concurrent' });

    const results = await Promise.allSettled([
      service.deduct('school-1', 'wallet-1', { amount: 80, idempotencyKey: 'concurrent-1' }, 'user-1'),
      service.deduct('school-1', 'wallet-1', { amount: 80, idempotencyKey: 'concurrent-2' }, 'user-1'),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(ledgerMock.createJournal).toHaveBeenCalledTimes(1);
  });

  it('refunds a previous transaction and reverses ledger activity', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.walletTransactions.findFirst.mockImplementation(({ where }: any) => {
      if (where?.reversalOfTransactionId) {
        return null;
      }

      if (where?.id === 'tx-1') {
        return makeTransaction({
          transactionType: TransactionType.Credit,
          paymentMethod: PaymentMethod.Cash,
          balanceBefore: 0,
          balanceAfter: 100,
          ledgerJournalId: 'journal-original',
        });
      }

      return null;
    });

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 0 }));
    prismaMock.walletTransactions.create.mockResolvedValue(
      makeTransaction({
        id: 'refund-1',
        transactionType: TransactionType.Refund,
        reversalOfTransactionId: 'tx-1',
        amount: 100,
        balanceBefore: 100,
        balanceAfter: 0,
      }),
    );
    ledgerMock.reverseJournal.mockResolvedValue({ id: 'journal-refund' });
    prismaMock.walletTransactions.update.mockResolvedValue(makeTransaction({ ledgerJournalId: 'journal-refund' }));

    const tx = await service.refundTransaction('school-1', 'tx-1', { reason: 'customer request' }, 'user-1');

    expect(tx.transactionType).toBe(TransactionType.Refund);
    expect(ledgerMock.reverseJournal).toHaveBeenCalledTimes(1);
  });

  it('rejects refunding an existing refund', async () => {
    const { service, prismaMock } = createService();
    prismaMock.walletTransactions.findFirst.mockResolvedValue(makeTransaction({ transactionType: TransactionType.Refund }));
    await expect(service.refundTransaction('school-1', 'tx-1', { reason: 'duplicate refund' }, 'user-1')).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('does not reverse online top-ups without gateway refund confirmation', async () => {
    const { service, prismaMock } = createService();
    prismaMock.walletTransactions.findFirst.mockResolvedValue(makeTransaction({ transactionType: TransactionType.Credit, paymentMethod: PaymentMethod.Online }));
    await expect(service.refundTransaction('school-1', 'tx-1', { reason: 'customer request' }, 'user-1')).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('scopes paginated movements and checks reversals outside the current page', async () => {
    const { service, prismaMock } = createService();
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet());
    prismaMock.walletTransactions.count = jest.fn().mockResolvedValue(1);
    prismaMock.walletTransactions.findMany.mockResolvedValueOnce([makeTransaction()]).mockResolvedValueOnce([{ reversalOfTransactionId: 'tx-1' }]);
    const page = await service.listWalletMovements('school-1', 'wallet-1', { page: 1, limit: 20, type: TransactionType.Credit });
    expect(page.items[0].isReversed).toBe(true);
    expect(prismaMock.walletTransactions.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', walletId: 'wallet-1', transactionType: TransactionType.Credit }), take: 20 }));
  });

  it('requires a meaningful refund reason', async () => {
    const { service, prismaMock } = createService();
    await expect(service.refundTransaction('school-1', 'tx-1', { reason: '   ' }, 'user-1')).rejects.toThrow('reason is required');
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects wallet top-up when ledger accounts are missing', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 50 }));
    prismaMock.$queryRaw.mockResolvedValue([makeWallet({ balance: 50 })]);
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.create.mockResolvedValue(makeTransaction({ amount: 50, balanceBefore: 50, balanceAfter: 100 }));
    prismaMock.ledgerAccount.findMany.mockResolvedValue([]);

    await expect(service.topUp(
      'school-1',
      'wallet-1',
      { amount: 50, paymentMethod: PaymentMethod.Cash, idempotencyKey: 'idem-missing-ledger' },
      'user-1',
    )).rejects.toBeInstanceOf(ConflictException);
    expect(ledgerMock.createJournal).not.toHaveBeenCalled();
  });

  it('rolls back the wallet operation when ledger posting fails', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 50 }));
    prismaMock.$queryRaw.mockResolvedValue([makeWallet({ balance: 50 })]);
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.create.mockResolvedValue(
      makeTransaction({ amount: 50, balanceBefore: 50, balanceAfter: 100 }),
    );
    prismaMock.ledgerAccount.findMany.mockImplementation(async ({ where }: any) =>
      (where?.code?.in ?? []).map((code: string) => ({ code })),
    );
    ledgerMock.createJournal.mockRejectedValue(new Error('ledger unavailable'));

    await expect(
      service.topUp(
        'school-1',
        'wallet-1',
        { amount: 50, paymentMethod: PaymentMethod.Cash, idempotencyKey: 'idem-ledger-failure' },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prismaMock.walletTransactions.update).not.toHaveBeenCalled();
  });

  it('rejects missing ledger accounts in FullAccounting mode', async () => {
    const { service, prismaMock, ledgerMock } = createService();

    prismaMock.schoolSettings = {
      findUnique: jest.fn().mockResolvedValue({ financeMode: 'FullAccounting', currency: 'EGP' }),
    };
    prismaMock.studentWallets.findFirst.mockResolvedValue(makeWallet({ balance: 50 }));
    prismaMock.$queryRaw.mockResolvedValue([makeWallet({ balance: 50 })]);
    prismaMock.walletTransactions.findFirst.mockResolvedValue(null);
    prismaMock.studentWallets.update.mockResolvedValue(makeWallet({ balance: 100 }));
    prismaMock.walletTransactions.create.mockResolvedValue(
      makeTransaction({ amount: 50, balanceBefore: 50, balanceAfter: 100 }),
    );
    prismaMock.ledgerAccount.findMany.mockResolvedValue([]);

    await expect(
      service.topUp(
        'school-1',
        'wallet-1',
        { amount: 50, paymentMethod: PaymentMethod.Cash, idempotencyKey: 'idem-full-accounting' },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(ledgerMock.createJournal).not.toHaveBeenCalled();
  });

  it('blocks cross-school student access', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue(null);

    await expect(service.createWalletForStudent('school-1', 'student-x', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
