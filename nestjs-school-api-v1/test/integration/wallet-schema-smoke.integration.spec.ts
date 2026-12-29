import { config as loadEnv } from 'dotenv';
import {
  LedgerAccountType,
  LedgerNormalBalance,
  PaymentMethod,
  PrismaClient,
} from '@prisma/client';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { WalletService } from '../../src/modules/operations/wallet/wallet.service';

loadEnv({ path: '.env', override: true });
const enabled = process.env.RUN_WALLET_SCHEMA_SMOKE === 'true';
const describeSmoke = enabled ? describe : describe.skip;

describeSmoke('Wallet schema reconciliation PostgreSQL smoke test', () => {
  let prisma: PrismaClient;
  let schoolId: string;
  let walletId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const url = process.env.DATABASE_URL || '';
    const parsed = new URL(url);
    if (
      parsed.hostname !== 'localhost' ||
      parsed.port !== '5432' ||
      parsed.pathname !== '/smart_school_system'
    ) {
      throw new Error('Wallet schema smoke requires localhost smart_school_system only');
    }

    prisma = new PrismaClient({ datasources: { db: { url } }, log: ['error'] });
    await prisma.$connect();

    const school = await prisma.schools.create({
      data: { name: `Wallet Schema Smoke ${Date.now()}`, currency: 'EGP' },
    });
    schoolId = school.id;

    await prisma.schoolSettings.create({
      data: { schoolId, currency: 'EGP' },
    });

    const wallet = await prisma.studentWallets.create({
      data: { schoolId, balance: 0, isFrozen: false },
    });
    walletId = wallet.id;

    await prisma.ledgerAccount.createMany({
      data: [
        {
          schoolId,
          code: '1100',
          name: 'Smoke Cash',
          type: LedgerAccountType.ASSET,
          normalBalance: LedgerNormalBalance.DEBIT,
        },
        {
          schoolId,
          code: '2100',
          name: 'Smoke Wallet Liability',
          type: LedgerAccountType.LIABILITY,
          normalBalance: LedgerNormalBalance.CREDIT,
        },
      ],
    });
  });

  afterAll(async () => {
    if (schoolId) {
      await prisma.ledgerPosting.deleteMany({ where: { schoolId } });
      await prisma.ledgerJournal.deleteMany({ where: { schoolId } });
      await prisma.schools.delete({ where: { id: schoolId } });
    }
    await prisma?.$disconnect();
  });

  it('creates a wallet transaction and linked ledger journal using the reconciled schema', async () => {
    const walletService = new WalletService(prisma, new LedgerService(prisma));

    const transaction = await walletService.topUp(
      schoolId,
      walletId,
      {
        amount: 100,
        paymentMethod: PaymentMethod.Cash,
        idempotencyKey: `wallet-schema-smoke-${Date.now()}`,
        note: 'Schema reconciliation smoke test',
      },
      undefined,
    );

    const storedTransaction = await prisma.walletTransactions.findUnique({
      where: { id: transaction.id },
    });
    const journal = await prisma.ledgerJournal.findFirst({
      where: { schoolId, sourceId: transaction.id },
      include: { postings: true },
    });
    const walletAfter = await prisma.studentWallets.findUnique({ where: { id: walletId } });

    expect(storedTransaction?.idempotencyKey).toBe(transaction.idempotencyKey);
    expect(storedTransaction?.ledgerJournalId).toBe(journal?.id);
    expect(journal?.postings).toHaveLength(2);
    expect(walletAfter?.balance.toString()).toBe('100');
  });
});
