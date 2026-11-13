import {
  FinanceOperatingMode,
  LedgerAccountType,
  LedgerNormalBalance,
  PrismaClient,
} from '@prisma/client';
import { config as loadEnv } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';

loadEnv({ path: '.env', override: true });
const run = process.env.RUN_FINANCE_F1_1_PROOF === 'true';
const describeDatabase = run ? describe : describe.skip;

describeDatabase('Finance F1.1 PostgreSQL accounting proof', () => {
  let first: PrismaClient;
  let second: PrismaClient;
  let schoolId: string;
  let previousMode: FinanceOperatingMode;
  let periodId: string;
  const accountIds: string[] = [];
  const mappingIds: string[] = [];
  const marker = `F11_${Date.now()}`;

  const makeClient = () =>
    new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
      log: ['error'],
    });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    if (
      databaseUrl.hostname !== 'localhost' ||
      databaseUrl.port !== '5432' ||
      databaseUrl.pathname !== '/smart_school_system'
    ) {
      throw new Error('F1.1 proof requires the local smart_school_system database');
    }
    first = makeClient();
    second = makeClient();
    await Promise.all([first.$connect(), second.$connect()]);
    const identity = await first.$queryRaw<Array<{ database: string; host: string | null }>>`
      select current_database() as database, inet_server_addr()::text as host
    `;
    expect(identity[0]).toMatchObject({ database: 'smart_school_system' });
    expect(['127.0.0.1', '::1']).toContain(identity[0].host?.split('/')[0]);

    const school = await first.schools.findFirst({
      where: { isDeleted: false },
      orderBy: { createdAt: 'asc' },
    });
    if (!school) throw new Error('A development school is required');
    schoolId = school.id;
    const settings = await first.schoolSettings.findUniqueOrThrow({ where: { schoolId } });
    previousMode = settings.financeMode;
    await first.schoolSettings.update({
      where: { schoolId },
      data: { financeMode: FinanceOperatingMode.FullAccounting },
    });

    const account = async (
      suffix: string,
      type: LedgerAccountType,
      normalBalance: LedgerNormalBalance,
    ) => {
      const row = await first.ledgerAccount.create({
        data: {
          schoolId,
          code: `${marker}_${suffix}`,
          name: `${marker} ${suffix}`,
          type,
          normalBalance,
        },
      });
      accountIds.push(row.id);
      return row;
    };
    const asset = await account('ASSET', LedgerAccountType.ASSET, LedgerNormalBalance.DEBIT);
    const equity = await account('EQUITY', LedgerAccountType.EQUITY, LedgerNormalBalance.CREDIT);
    const revenue = await account('REVENUE', LedgerAccountType.REVENUE, LedgerNormalBalance.CREDIT);
    const expense = await account('EXPENSE', LedgerAccountType.EXPENSE, LedgerNormalBalance.DEBIT);

    const mapping = await first.financeAccountMappings.create({
      data: { schoolId, mappingKey: 'OPENING_BALANCE_EQUITY', accountId: equity.id },
    });
    mappingIds.push(mapping.id);
    const retained = await first.financeAccountMappings.create({
      data: { schoolId, mappingKey: 'RETAINED_EARNINGS', accountId: equity.id },
    });
    mappingIds.push(retained.id);

    const period = await new LedgerService(first as unknown as PrismaService).createFinancialPeriod(
      schoolId,
      { name: marker, startDate: '2098-01-01', endDate: '2098-12-31' },
    );
    periodId = period.id;
    expect(asset.id).toBeTruthy();
    expect(revenue.id).toBeTruthy();
    expect(expense.id).toBeTruthy();
  });

  afterAll(async () => {
    if (!first) return;
    const journals = await first.ledgerJournal.findMany({
      where: { schoolId, OR: [{ sourceType: 'OpeningBalance' }, { sourceType: 'F11Proof' }] },
      select: { id: true },
    });
    const journalIds = journals.map((row) => row.id);
    if (journalIds.length) {
      await first.ledgerPosting.deleteMany({ where: { journalId: { in: journalIds } } });
      await first.ledgerJournal.deleteMany({ where: { id: { in: journalIds } } });
    }
    if (mappingIds.length)
      await first.financeAccountMappings.deleteMany({ where: { id: { in: mappingIds } } });
    if (periodId) await first.financialPeriods.deleteMany({ where: { id: periodId, schoolId } });
    if (accountIds.length)
      await first.ledgerAccount.deleteMany({ where: { id: { in: accountIds } } });
    await first.schoolSettings.update({ where: { schoolId }, data: { financeMode: previousMode } });
    await Promise.all([first.$disconnect(), second.$disconnect()]);
  });

  it('posts one idempotent balanced opening journal under concurrent retries', async () => {
    const input = {
      journalDate: '2098-02-01',
      description: `${marker} opening balance`,
      idempotencyKey: marker,
      lines: [
        { accountId: accountIds[0], direction: 'DEBIT' as const, amount: 100 },
        { accountId: accountIds[1], direction: 'CREDIT' as const, amount: 100 },
      ],
    };
    const [left, right] = await Promise.all([
      new LedgerService(first as unknown as PrismaService).postOpeningBalance(schoolId, input),
      new LedgerService(second as unknown as PrismaService).postOpeningBalance(schoolId, input),
    ]);
    expect(left.id).toBe(right.id);
    expect(left.financialPeriodId).toBe(periodId);
    expect(
      await first.ledgerJournal.count({
        where: { schoolId, sourceType: 'OpeningBalance', sourceIdempotencyKey: marker },
      }),
    ).toBe(1);
  });

  it('proves Trial Balance, P&L, and Balance Sheet are Ledger-backed and balanced', async () => {
    const ledger = new LedgerService(first as unknown as PrismaService);
    await ledger.createJournal({
      schoolId,
      journalDate: new Date('2098-03-01'),
      sourceType: 'F11Proof',
      sourceId: randomUUID(),
      sourceEventType: 'POSTED',
      sourceIdempotencyKey: `${marker}:operations`,
      lines: [
        { accountId: accountIds[0], direction: 'DEBIT', amount: 7 },
        { accountId: accountIds[3], direction: 'DEBIT', amount: 5 },
        { accountId: accountIds[2], direction: 'CREDIT', amount: 12 },
      ],
    });
    const query = { dateFrom: '2098-01-01', dateTo: '2098-12-31' };
    const trialBalance = await ledger.getTrialBalance(schoolId, query);
    const profitAndLoss = await ledger.getProfitAndLoss(schoolId, query);
    const balanceSheet = await ledger.getBalanceSheet(schoolId, query);
    expect(trialBalance.summary.difference).toBe(0);
    expect(profitAndLoss.netProfitLoss).toBe(7);
    expect(profitAndLoss.balancedTrialBalance).toBe(true);
    expect(balanceSheet.balanced).toBe(true);
    expect(balanceSheet.difference).toBe(0);
  });
});
