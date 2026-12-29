import { config as loadEnv } from 'dotenv';
import {
  FinanceOperatingMode,
  LedgerAccountType,
  LedgerNormalBalance,
  PaymentMethod,
  PrismaClient,
} from '@prisma/client';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';

loadEnv({ path: '.env', override: true });
const enabled = process.env.RUN_WALLET_CONCURRENCY_PROOF === 'true';
const describeProof = enabled ? describe : describe.skip;

describeProof('Wallet PostgreSQL concurrency proof', () => {
  let setupClient: PrismaClient;
  let clientA: PrismaClient;
  let clientB: PrismaClient;
  let schoolId: string;
  let rollbackSchoolId: string;

  const newClient = () =>
    new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
      log: ['error'],
    });

  const serviceFor = (client: PrismaClient) => new WalletService(client, new LedgerService(client));

  const createWallet = async (client: PrismaClient, balance: number) => {
    const wallet = await client.studentWallets.create({
      data: { schoolId, balance, isFrozen: false },
    });
    return wallet.id;
  };

  const walletTransactions = (walletId: string) =>
    setupClient.walletTransactions.findMany({ where: { walletId } });

  const walletLedger = (walletId: string) =>
    setupClient.ledgerJournal.findMany({
      where: { schoolId, sourceType: 'WalletTransaction', postings: { some: { walletId } } },
      include: { postings: true },
    });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const parsed = new URL(process.env.DATABASE_URL || '');
    if (
      parsed.hostname !== 'localhost' ||
      parsed.port !== '5432' ||
      parsed.pathname !== '/smart_school_system' ||
      process.env.NODE_ENV !== 'development'
    ) {
      throw new Error(
        'Wallet concurrency proof requires localhost smart_school_system development DB',
      );
    }

    setupClient = newClient();
    clientA = newClient();
    clientB = newClient();
    await Promise.all([setupClient.$connect(), clientA.$connect(), clientB.$connect()]);

    const school = await setupClient.schools.create({
      data: { name: `Wallet Concurrency Proof ${Date.now()}`, currency: 'EGP' },
    });
    schoolId = school.id;
    await setupClient.schoolSettings.create({
      data: { schoolId, currency: 'EGP', financeMode: FinanceOperatingMode.FullAccounting },
    });
    await setupClient.financialPeriods.create({ data: {
      schoolId, name: 'Wallet proof period', startDate: new Date('2000-01-01'), endDate: new Date('2100-12-31'), status: 'OPEN',
    } });
    await setupClient.ledgerAccount.createMany({
      data: [
        {
          schoolId,
          code: '1100',
          name: 'Proof Cash',
          type: LedgerAccountType.ASSET,
          normalBalance: LedgerNormalBalance.DEBIT,
        },
        {
          schoolId,
          code: '1200',
          name: 'Proof Bank',
          type: LedgerAccountType.ASSET,
          normalBalance: LedgerNormalBalance.DEBIT,
        },
        {
          schoolId,
          code: '1300',
          name: 'Proof Gateway',
          type: LedgerAccountType.CLEARING,
          normalBalance: LedgerNormalBalance.DEBIT,
        },
        {
          schoolId,
          code: '2100',
          name: 'Proof Wallet Liability',
          type: LedgerAccountType.LIABILITY,
          normalBalance: LedgerNormalBalance.CREDIT,
        },
        {
          schoolId,
          code: '5200',
          name: 'Proof Wallet Clearing',
          type: LedgerAccountType.CLEARING,
          normalBalance: LedgerNormalBalance.DEBIT,
        },
      ],
    });

    const rollbackSchool = await setupClient.schools.create({
      data: { name: `Wallet Rollback Proof ${Date.now()}`, currency: 'EGP' },
    });
    rollbackSchoolId = rollbackSchool.id;
    await setupClient.schoolSettings.create({
      data: {
        schoolId: rollbackSchoolId,
        currency: 'EGP',
        financeMode: FinanceOperatingMode.FullAccounting,
      },
    });
  });

  afterAll(async () => {
    if (schoolId) {
      await setupClient.ledgerPosting.deleteMany({ where: { schoolId } });
      await setupClient.ledgerJournal.deleteMany({ where: { schoolId } });
      await setupClient.schools.delete({ where: { id: schoolId } });
    }
    if (rollbackSchoolId) {
      await setupClient.ledgerPosting.deleteMany({ where: { schoolId: rollbackSchoolId } });
      await setupClient.ledgerJournal.deleteMany({ where: { schoolId: rollbackSchoolId } });
      await setupClient.schools.delete({ where: { id: rollbackSchoolId } });
    }
    await Promise.all([setupClient.$disconnect(), clientA.$disconnect(), clientB.$disconnect()]);
  });

  it('allows exactly one concurrent deduction and preserves ledger integrity', async () => {
    const walletId = await createWallet(setupClient, 100);
    const serviceA = serviceFor(clientA);
    const serviceB = serviceFor(clientB);

    const results = await Promise.allSettled([
      serviceA.deduct(schoolId, walletId, { amount: 80, idempotencyKey: `deduct-a-${Date.now()}` }),
      serviceB.deduct(schoolId, walletId, { amount: 80, idempotencyKey: `deduct-b-${Date.now()}` }),
    ]);
    const succeeded = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    const wallet = await setupClient.studentWallets.findUnique({ where: { id: walletId } });
    const transactions = await walletTransactions(walletId);
    const journals = await walletLedger(walletId);

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(wallet?.balance.toString()).toBe('20');
    expect(transactions).toHaveLength(1);
    expect(journals).toHaveLength(1);
    expect(journals[0].postings).toHaveLength(2);
    expect(transactions[0].ledgerJournalId).toBe(journals[0].id);
  });

  it('preserves both concurrent top-ups without a lost update', async () => {
    const walletId = await createWallet(setupClient, 0);
    const serviceA = serviceFor(clientA);
    const serviceB = serviceFor(clientB);

    const results = await Promise.allSettled([
      serviceA.topUp(schoolId, walletId, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: `topup-a-${Date.now()}`,
      }),
      serviceB.topUp(schoolId, walletId, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: `topup-b-${Date.now()}`,
      }),
    ]);
    const wallet = await setupClient.studentWallets.findUnique({ where: { id: walletId } });
    const transactions = await walletTransactions(walletId);
    const journals = await walletLedger(walletId);

    console.log('CONCURRENT_TOP_UP_EVIDENCE', {
      results: results.map((result) => result.status),
      balance: wallet?.balance.toString(),
      transactions: transactions.length,
      journals: journals.length,
    });
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    expect(wallet?.balance.toString()).toBe('200');
    expect(transactions).toHaveLength(2);
    expect(journals).toHaveLength(2);
    expect(transactions.every((transaction) => transaction.ledgerJournalId)).toBe(true);
  });

  it('keeps mixed concurrent operations equal to committed operations', async () => {
    const walletId = await createWallet(setupClient, 100);
    const serviceA = serviceFor(clientA);
    const serviceB = serviceFor(clientB);

    const results = await Promise.allSettled([
      serviceA.deduct(schoolId, walletId, { amount: 80, idempotencyKey: `mixed-d-${Date.now()}` }),
      serviceB.topUp(schoolId, walletId, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: `mixed-t-${Date.now()}`,
      }),
    ]);
    const committed = results.filter((result) => result.status === 'fulfilled').length;
    const wallet = await setupClient.studentWallets.findUnique({ where: { id: walletId } });
    const transactions = await walletTransactions(walletId);
    const expected = 100 + (committed === 2 ? 100 - 80 : 0);

    expect(committed).toBe(2);
    expect(wallet?.balance.toString()).toBe(String(expected));
    expect(transactions).toHaveLength(2);
  });

  it('rolls back wallet state when FullAccounting ledger readiness fails', async () => {
    const wallet = await setupClient.studentWallets.create({
      data: { schoolId: rollbackSchoolId, balance: 100, isFrozen: false },
    });
    const service = serviceFor(clientA);

    await expect(
      service.topUp(rollbackSchoolId, wallet.id, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: `rollback-${Date.now()}`,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    const walletAfter = await setupClient.studentWallets.findUnique({ where: { id: wallet.id } });
    expect(walletAfter?.balance.toString()).toBe('100');
    expect(await setupClient.walletTransactions.count({ where: { walletId: wallet.id } })).toBe(0);
    expect(await setupClient.ledgerJournal.count({ where: { schoolId: rollbackSchoolId } })).toBe(
      0,
    );
    expect(await setupClient.ledgerPosting.count({ where: { schoolId: rollbackSchoolId } })).toBe(
      0,
    );
  });

  it('keeps duplicate idempotent requests at one committed operation', async () => {
    const walletId = await createWallet(setupClient, 0);
    const service = serviceFor(clientA);
    const key = `same-request-${Date.now()}`;

    const first = await service.topUp(schoolId, walletId, {
      amount: 100,
      paymentMethod: PaymentMethod.Cash,
      idempotencyKey: key,
    });
    const second = await service.topUp(schoolId, walletId, {
      amount: 100,
      paymentMethod: PaymentMethod.Cash,
      idempotencyKey: key,
    });

    expect(second.id).toBe(first.id);
    expect(await setupClient.walletTransactions.count({ where: { walletId } })).toBe(1);
    expect(await setupClient.ledgerJournal.count({ where: { schoolId, sourceId: first.id } })).toBe(
      1,
    );
  });

  it('keeps concurrent duplicate idempotent requests at one committed operation', async () => {
    const walletId = await createWallet(setupClient, 0);
    const key = `same-concurrent-request-${Date.now()}`;

    const results = await Promise.all([
      serviceFor(clientA).topUp(schoolId, walletId, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: key,
      }),
      serviceFor(clientB).topUp(schoolId, walletId, {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: key,
      }),
    ]);

    expect(results[0].id).toBe(results[1].id);
    const wallet = await setupClient.studentWallets.findUnique({ where: { id: walletId } });
    expect(wallet?.balance.toString()).toBe('100');
    expect(await setupClient.walletTransactions.count({ where: { walletId } })).toBe(1);
    expect(
      await setupClient.ledgerJournal.count({ where: { schoolId, sourceId: results[0].id } }),
    ).toBe(1);
  });

  it('rejects cross-tenant wallet access without creating financial records', async () => {
    const tenantB = await setupClient.schools.create({
      data: { name: `Wallet Tenant B ${Date.now()}`, currency: 'EGP' },
    });
    try {
      const walletB = await setupClient.studentWallets.create({
        data: { schoolId: tenantB.id, balance: 0, isFrozen: false },
      });
      const service = serviceFor(clientA);

      await expect(
        service.topUp(schoolId, walletB.id, {
          amount: 100,
          paymentMethod: PaymentMethod.Cash,
          idempotencyKey: `tenant-cross-${Date.now()}`,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(await setupClient.walletTransactions.count({ where: { walletId: walletB.id } })).toBe(
        0,
      );
      expect(await setupClient.ledgerJournal.count({ where: { schoolId: tenantB.id } })).toBe(0);
    } finally {
      await setupClient.ledgerPosting.deleteMany({ where: { schoolId: tenantB.id } });
      await setupClient.ledgerJournal.deleteMany({ where: { schoolId: tenantB.id } });
      await setupClient.schools.delete({ where: { id: tenantB.id } });
    }
  });
});
