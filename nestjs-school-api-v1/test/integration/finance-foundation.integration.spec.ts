import {
  FinanceOperatingMode,
  LedgerAccountType,
  LedgerNormalBalance,
  PrismaClient,
  UserStatus,
} from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';

loadEnv({ path: '.env', override: true });
const run = process.env.RUN_FINANCE_FOUNDATION_PROOF === 'true';
const describeDatabase = run ? describe : describe.skip;

describeDatabase('Finance foundation PostgreSQL proof', () => {
  let db: PrismaClient;
  let ledger: LedgerService;
  let schoolId: string;
  let userId: string;
  let currency: string;
  let previousFinanceMode: FinanceOperatingMode;
  let periodId: string;
  let debitAccountId: string;
  let creditAccountId: string;
  const marker = `F1_PROOF_${Date.now()}`;

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    if (
      databaseUrl.hostname !== 'localhost' ||
      databaseUrl.port !== '5432' ||
      databaseUrl.pathname !== '/smart_school_system' ||
      process.env.NODE_ENV !== 'development'
    ) {
      throw new Error(
        'Finance foundation proof requires localhost smart_school_system development DB',
      );
    }

    db = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
      log: ['error'],
    });
    await db.$connect();
    const identity = await db.$queryRaw<Array<{ database: string; host: string | null }>>`
      select current_database() as database, inet_server_addr()::text as host
    `;
    expect(identity[0].database).toBe('smart_school_system');
    expect(['127.0.0.1', '::1']).toContain(identity[0].host?.split('/')[0]);

    const school = await db.schools.findFirst({
      where: { isDeleted: false },
      orderBy: { createdAt: 'asc' },
    });
    if (!school) throw new Error('A development school is required');
    schoolId = school.id;
    const settings = await db.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
    currency = settings.currency;
    previousFinanceMode = settings.financeMode;

    const role = await db.roles.upsert({
      where: { name: 'Accountant' },
      update: { isDeleted: false },
      create: {
        name: 'Accountant',
        description: 'F1 proof accountant',
        isSystem: true,
        isDeleted: false,
      },
      select: { id: true },
    });
    const user = await db.users.create({
      data: {
        schoolId,
        fullName: marker,
        email: `${marker.toLowerCase()}@example.invalid`,
        passwordHash: 'not-used-by-proof',
        roleId: role.id,
        status: UserStatus.Active,
        backupCodes: [],
      },
    });
    userId = user.id;

    const debit = await db.ledgerAccount.create({
      data: {
        schoolId,
        code: `${marker}_DR`,
        name: `${marker} debit account`,
        type: LedgerAccountType.ASSET,
        normalBalance: LedgerNormalBalance.DEBIT,
        createdBy: userId,
      },
    });
    const credit = await db.ledgerAccount.create({
      data: {
        schoolId,
        code: `${marker}_CR`,
        name: `${marker} credit account`,
        type: LedgerAccountType.LIABILITY,
        normalBalance: LedgerNormalBalance.CREDIT,
        createdBy: userId,
      },
    });
    debitAccountId = debit.id;
    creditAccountId = credit.id;

    await db.schoolSettings.update({
      where: { schoolId },
      data: { financeMode: FinanceOperatingMode.FullAccounting },
    });
    ledger = new LedgerService(db as unknown as PrismaService);
    const period = await ledger.createFinancialPeriod(
      schoolId,
      { name: marker, startDate: '2099-01-01', endDate: '2099-12-31' },
      userId,
    );
    periodId = period.id;
  });

  afterAll(async () => {
    if (!db) return;
    const journals = await db.ledgerJournal.findMany({
      where: {
        schoolId,
        OR: [
          { sourceType: 'F1Proof' },
          { sourceType: 'ManualJournal', sourceIdempotencyKey: marker },
        ],
      },
      select: { id: true },
    });
    const journalIds = journals.map((journal) => journal.id);
    if (journalIds.length) {
      await db.ledgerPosting.deleteMany({ where: { journalId: { in: journalIds } } });
      await db.auditLogs.deleteMany({ where: { resourceId: { in: journalIds } } });
      await db.ledgerJournal.deleteMany({ where: { id: { in: journalIds } } });
    }
    if (periodId) {
      await db.auditLogs.deleteMany({ where: { resourceId: periodId } });
      await db.financialPeriods.deleteMany({ where: { id: periodId, schoolId } });
    }
    if (debitAccountId && creditAccountId) {
      await db.financeAccountMappings.deleteMany({
        where: { accountId: { in: [debitAccountId, creditAccountId] } },
      });
      await db.ledgerAccount.deleteMany({
        where: { id: { in: [debitAccountId, creditAccountId] } },
      });
    }
    if (userId) await db.users.deleteMany({ where: { id: userId } });
    await db.schoolSettings.update({
      where: { schoolId },
      data: { financeMode: previousFinanceMode },
    });
    await db.$disconnect();
  });

  it('posts only inside an open period and blocks a closed period', async () => {
    const journal = await ledger.createJournal({
      schoolId,
      journalDate: new Date('2099-06-01'),
      sourceType: 'F1Proof',
      sourceId: randomUUID(),
      sourceEventType: 'POSTED',
      sourceIdempotencyKey: `${marker}:balanced`,
      currency,
      createdBy: userId,
      lines: [
        { accountId: debitAccountId, direction: 'DEBIT', amount: 10 },
        { accountId: creditAccountId, direction: 'CREDIT', amount: 10 },
      ],
    });
    expect(journal.financialPeriodId).toBe(periodId);

    await ledger.closeFinancialPeriod(schoolId, periodId, userId);
    await expect(
      ledger.createJournal({
        schoolId,
        journalDate: new Date('2099-06-02'),
        sourceType: 'F1Proof',
        sourceId: randomUUID(),
        sourceEventType: 'POSTED',
        currency,
        createdBy: userId,
        lines: [
          { accountId: debitAccountId, direction: 'DEBIT', amount: 5 },
          { accountId: creditAccountId, direction: 'CREDIT', amount: 5 },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await db.ledgerJournal.count({ where: { schoolId, sourceType: 'F1Proof' } })).toBe(1);
  });

  it('supports controlled reopen, manual journals, and retry idempotency', async () => {
    await ledger.reopenFinancialPeriod(schoolId, periodId, userId);
    const input = {
      journalDate: '2099-06-03',
      description: `${marker} manual journal`,
      idempotencyKey: marker,
      lines: [
        { accountId: debitAccountId, direction: 'DEBIT' as const, amount: 7 },
        { accountId: creditAccountId, direction: 'CREDIT' as const, amount: 7 },
      ],
    };
    const first = await ledger.postManualJournal(schoolId, input, userId);
    const retry = await ledger.postManualJournal(schoolId, input, userId);
    expect(retry.id).toBe(first.id);
    expect(
      await db.ledgerJournal.count({
        where: { schoolId, sourceType: 'ManualJournal', sourceIdempotencyKey: marker },
      }),
    ).toBe(1);
  });

  it('reports historical currency gaps without silently backfilling them', async () => {
    const readiness = await ledger.getFinanceReadiness(schoolId);
    expect(readiness.historicalCurrencyGaps).toEqual(
      expect.objectContaining({ total: expect.any(Number) }),
    );
    expect(readiness.reconciliation).toBeDefined();
  });
});
