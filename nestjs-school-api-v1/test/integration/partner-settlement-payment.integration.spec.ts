import {
  LedgerAccountType,
  LedgerNormalBalance,
  PartnerFinancialDirection,
  PartnerSettlementStatus,
  PartnerStatus,
  PersonaType,
  PrismaClient,
  RoleType,
  UserStatus,
} from '@prisma/client';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { PartnerManagementService } from '../../src/modules/engagement/partner-management/partner-management.service';
import { PartnerSelfService } from '../../src/modules/engagement/partner-management/partner-self.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

loadEnv({ path: '.env', override: true });
const run = process.env.RUN_PARTNER_SETTLEMENT_PAYMENT_PROOF === 'true';
const describeDatabase = run ? describe : describe.skip;

describeDatabase('Partner settlement payment PostgreSQL proof', () => {
  let first: PrismaClient;
  let second: PrismaClient;
  let schoolA: string;
  let schoolB: string;
  let schoolCurrency: string;
  let financeUserId: string;
  let partnerUserId: string;
  let partnerId: string;
  let foreignPartnerId: string;
  let payableCode: string;
  let paymentCode: string;
  let invalidAccountCode: string;
  const settlementIds: string[] = [];
  const obligationIds: string[] = [];
  const userIds: string[] = [];
  const partnerIds: string[] = [];
  const accountIds: string[] = [];
  const mappingIds: string[] = [];
  let previousMapping: {
    partnerSettlementPayableAccountCode: string | null;
    partnerSettlementPaymentAccountCode: string | null;
  };

  const client = () =>
    new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
      log: ['error'],
    });

  const management = (db: PrismaClient) =>
    new PartnerManagementService(
      db as unknown as PrismaService,
      {} as never,
      {} as never,
      new LedgerService(db as unknown as PrismaService),
    );

  const selfService = (db: PrismaClient) =>
    new PartnerSelfService(db as unknown as PrismaService, management(db));

  const financeContext = (id = financeUserId, schoolId = schoolA): AuthUserContext => ({
    sub: id,
    schoolId,
    roles: [RoleType.Accountant],
    personas: [PersonaType.Staff],
    activePersona: PersonaType.Staff,
    permissions: ['partners:settlements:pay'],
    tokenVersion: 0,
  });

  const partnerContext = (): AuthUserContext => ({
    sub: partnerUserId,
    schoolId: schoolA,
    roles: [RoleType.Partner],
    personas: [PersonaType.Partner],
    activePersona: PersonaType.Partner,
    permissions: ['partners:self:settlements:view'],
    tokenVersion: 0,
  });

  const createSettlement = async (
    db: PrismaClient,
    data: {
      schoolId: string;
      partnerId: string;
      status: PartnerSettlementStatus;
      currency: string;
      amount?: number;
    },
  ) => {
    const row = await db.partnerSettlements.create({
      data: {
        schoolId: data.schoolId,
        partnerId: data.partnerId,
        periodStart: new Date(`2026-02-${String(settlementIds.length + 1).padStart(2, '0')}`),
        periodEnd: new Date(`2026-02-${String(settlementIds.length + 1).padStart(2, '0')}`),
        direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
        status: data.status,
        currency: data.currency,
        totalAmount: data.amount ?? 125.5,
        createdBy: financeUserId,
      },
    });
    settlementIds.push(row.id);
    return row;
  };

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
        'Partner settlement proof requires localhost smart_school_system development DB',
      );
    }

    first = client();
    second = client();
    await first.$connect();
    await second.$connect();
    const identity = await first.$queryRaw<Array<{ database: string; host: string | null }>>`
      select current_database() as database, inet_server_addr()::text as host
    `;
    expect(identity[0].database).toBe('smart_school_system');
    expect(['127.0.0.1', '::1']).toContain(identity[0].host?.split('/')[0]);

    const schools = await first.schools.findMany({
      where: { isDeleted: false },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: 2,
    });
    if (schools.length < 2) throw new Error('Two development schools are required');
    schoolA = schools[0].id;
    schoolB = schools[1].id;

    const schoolSettings = await first.schoolSettings.findUnique({ where: { schoolId: schoolA } });
    if (!schoolSettings) throw new Error('School settings are required for settlement proof');
    schoolCurrency = schoolSettings.currency;
    previousMapping = {
      partnerSettlementPayableAccountCode: schoolSettings.partnerSettlementPayableAccountCode,
      partnerSettlementPaymentAccountCode: schoolSettings.partnerSettlementPaymentAccountCode,
    };

    const partnerRole = await first.roles.upsert({
      where: { name: RoleType.Partner },
      update: { isDeleted: false },
      create: {
        name: RoleType.Partner,
        description: 'M5 Partner proof role',
        isSystem: true,
        isDeleted: false,
      },
      select: { id: true },
    });
    const accountantRole = await first.roles.upsert({
      where: { name: RoleType.Accountant },
      update: { isDeleted: false },
      create: {
        name: RoleType.Accountant,
        description: 'M5 Accountant proof role',
        isSystem: true,
        isDeleted: false,
      },
      select: { id: true },
    });
    const marker = `M5_PARTNER_SETTLEMENT_TEST_${Date.now()}`;
    const createUser = async (
      schoolId: string,
      roleId: string,
      persona: PersonaType,
      label: string,
    ) => {
      const user = await first.users.create({
        data: {
          schoolId,
          fullName: `${marker} ${label}`,
          email: `${marker.toLowerCase()}-${label.toLowerCase()}@example.invalid`,
          passwordHash: 'not-used-by-this-proof',
          roleId,
          status: UserStatus.Active,
          backupCodes: [],
          userPersonas: { create: { schoolId, type: persona, isPrimary: true } },
        },
      });
      userIds.push(user.id);
      return user.id;
    };
    partnerUserId = await createUser(schoolA, partnerRole.id, PersonaType.Partner, 'partner');
    financeUserId = await createUser(schoolA, accountantRole.id, PersonaType.Staff, 'finance');

    const partner = await first.partners.create({
      data: {
        schoolId: schoolA,
        userId: partnerUserId,
        businessName: `${marker} Partner`,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        createdBy: financeUserId,
      },
    });
    partnerId = partner.id;
    partnerIds.push(partner.id);

    const foreignPartner = await first.partners.create({
      data: {
        schoolId: schoolB,
        businessName: `${marker} Foreign Partner`,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        createdBy: financeUserId,
      },
    });
    foreignPartnerId = foreignPartner.id;
    partnerIds.push(foreignPartner.id);

    payableCode = `${marker}_PAYABLE`;
    paymentCode = `${marker}_BANK`;
    invalidAccountCode = `${marker}_INVALID`;
    const payable = await first.ledgerAccount.create({
      data: {
        schoolId: schoolA,
        code: payableCode,
        name: `${marker} Partner Payable`,
        type: LedgerAccountType.LIABILITY,
        normalBalance: LedgerNormalBalance.CREDIT,
        createdBy: financeUserId,
      },
    });
    const payment = await first.ledgerAccount.create({
      data: {
        schoolId: schoolA,
        code: paymentCode,
        name: `${marker} Bank`,
        type: LedgerAccountType.ASSET,
        normalBalance: LedgerNormalBalance.DEBIT,
        createdBy: financeUserId,
      },
    });
    const invalid = await first.ledgerAccount.create({
      data: {
        schoolId: schoolA,
        code: invalidAccountCode,
        name: `${marker} Invalid Mapping`,
        type: LedgerAccountType.REVENUE,
        normalBalance: LedgerNormalBalance.CREDIT,
        createdBy: financeUserId,
      },
    });
    accountIds.push(payable.id, payment.id, invalid.id);
    await first.schoolSettings.update({
      where: { schoolId: schoolA },
      data: {
        partnerSettlementPayableAccountCode: payableCode,
        partnerSettlementPaymentAccountCode: paymentCode,
      },
    });

    const obligation = await first.partnerFinancialObligations.create({
      data: {
        schoolId: schoolA,
        partnerId,
        direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
        status: 'SETTLED',
        amount: 125.5,
        currency: schoolCurrency,
        calculationSnapshot: { marker, source: 'M5' },
        createdBy: financeUserId,
      },
    });
    obligationIds.push(obligation.id);
    const positive = await first.partnerSettlements.create({
      data: {
        schoolId: schoolA,
        partnerId,
        periodStart: new Date('2026-01-01'),
        periodEnd: new Date('2026-01-31'),
        direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
        status: PartnerSettlementStatus.APPROVED,
        currency: schoolCurrency,
        totalAmount: 125.5,
        createdBy: financeUserId,
        lines: {
          create: {
            obligationId: obligation.id,
            amount: 125.5,
            currency: schoolCurrency,
            snapshot: { marker, source: 'M5' },
          },
        },
      },
    });
    settlementIds.push(positive.id);
  });

  afterAll(async () => {
    if (!first) return;
    const journals = settlementIds.length
      ? await first.ledgerJournal.findMany({
          where: { sourceType: 'PartnerSettlement', sourceId: { in: settlementIds } },
          select: { id: true },
        })
      : [];
    const journalIds = journals.map((journal) => journal.id);
    if (journalIds.length)
      await first.ledgerPosting.deleteMany({ where: { journalId: { in: journalIds } } });
    if (journalIds.length)
      await first.ledgerJournal.deleteMany({ where: { id: { in: journalIds } } });
    if (settlementIds.length) {
      await first.auditLogs.deleteMany({ where: { resourceId: { in: settlementIds } } });
      await first.outboxEvents.deleteMany({ where: { aggregateId: { in: settlementIds } } });
      await first.partnerSettlementLines.deleteMany({
        where: { settlementId: { in: settlementIds } },
      });
      await first.partnerSettlements.deleteMany({ where: { id: { in: settlementIds } } });
    }
    if (obligationIds.length)
      await first.partnerFinancialObligations.deleteMany({ where: { id: { in: obligationIds } } });
    if (partnerIds.length)
      await first.partnerHistory.deleteMany({ where: { partnerId: { in: partnerIds } } });
    if (mappingIds.length)
      await first.financeAccountMappings.deleteMany({ where: { id: { in: mappingIds } } });
    if (accountIds.length)
      await first.ledgerAccount.deleteMany({ where: { id: { in: accountIds } } });
    await first.schoolSettings.update({ where: { schoolId: schoolA }, data: previousMapping });
    if (partnerIds.length) await first.partners.deleteMany({ where: { id: { in: partnerIds } } });
    if (userIds.length) {
      await first.userPermissions.deleteMany({ where: { userId: { in: userIds } } });
      await first.userPersonas.deleteMany({ where: { userId: { in: userIds } } });
      await first.users.deleteMany({ where: { id: { in: userIds } } });
    }
    await first.$disconnect();
    await second.$disconnect();
  });

  it('posts a balanced payable journal atomically and updates Partner self-service state', async () => {
    const positiveId = settlementIds[0];
    const result = await management(first).paySettlement(
      positiveId,
      { paymentReference: `M5-POSITIVE-${positiveId}` },
      schoolA,
      financeContext(),
    );

    expect(result.status).toBe(PartnerSettlementStatus.PAID);
    expect(result.ledgerJournalId).toBeTruthy();
    const journal = await first.ledgerJournal.findFirstOrThrow({
      where: { id: result.ledgerJournalId },
      include: { postings: true },
    });
    expect(journal.schoolId).toBe(schoolA);
    expect(journal.currency).toBe(schoolCurrency);
    expect(journal.sourceType).toBe('PartnerSettlement');
    expect(journal.sourceId).toBe(positiveId);
    expect(journal.totalDebit.toString()).toBe(journal.totalCredit.toString());
    expect(journal.postings).toHaveLength(2);
    expect(journal.postings.map((line) => line.direction).sort()).toEqual(['CREDIT', 'DEBIT']);
    expect(journal.postings.every((line) => line.currency === schoolCurrency)).toBe(true);
    expect(
      journal.postings.some(
        (line) => line.accountId === accountIds[0] && line.direction === 'DEBIT',
      ),
    ).toBe(true);
    expect(
      journal.postings.some(
        (line) => line.accountId === accountIds[1] && line.direction === 'CREDIT',
      ),
    ).toBe(true);
    expect(
      await first.auditLogs.count({ where: { resourceId: positiveId } }),
    ).toBeGreaterThanOrEqual(1);
    expect(
      await first.outboxEvents.count({
        where: { aggregateId: positiveId, eventType: 'partner.settlement.paid' },
      }),
    ).toBe(1);

    const self = await selfService(first).settlements(partnerContext(), schoolA, {
      page: 1,
      limit: 20,
    });
    expect(self.data.find((row) => row.id === positiveId)?.status).toBe(
      PartnerSettlementStatus.PAID,
    );
  });

  it('is idempotent for the same payment reference and rejects a different retry', async () => {
    const positiveId = settlementIds[0];
    const reference = `M5-POSITIVE-${positiveId}`;
    const retry = await management(first).paySettlement(
      positiveId,
      { paymentReference: reference },
      schoolA,
      financeContext(),
    );
    expect(retry.ledgerJournalId).toBeTruthy();
    await expect(
      management(first).paySettlement(
        positiveId,
        { paymentReference: 'M5-DIFFERENT-REFERENCE' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      await first.ledgerJournal.count({
        where: { sourceType: 'PartnerSettlement', sourceId: positiveId },
      }),
    ).toBe(1);
  });

  it('fails closed for missing, invalid, cancelled, and mismatched currency/account configuration', async () => {
    const missing = await createSettlement(first, {
      schoolId: schoolA,
      partnerId,
      status: PartnerSettlementStatus.APPROVED,
      currency: schoolCurrency,
    });
    await first.schoolSettings.update({
      where: { schoolId: schoolA },
      data: {
        partnerSettlementPayableAccountCode: null,
        partnerSettlementPaymentAccountCode: null,
      },
    });
    await expect(
      management(first).paySettlement(
        missing.id,
        { paymentReference: 'M5-MISSING' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toMatchObject({ response: { code: 'PARTNER_SETTLEMENT_LEDGER_NOT_CONFIGURED' } });
    await first.schoolSettings.update({
      where: { schoolId: schoolA },
      data: {
        partnerSettlementPayableAccountCode: payableCode,
        partnerSettlementPaymentAccountCode: invalidAccountCode,
      },
    });
    const invalid = await createSettlement(first, {
      schoolId: schoolA,
      partnerId,
      status: PartnerSettlementStatus.APPROVED,
      currency: schoolCurrency,
    });
    await expect(
      management(first).paySettlement(
        invalid.id,
        { paymentReference: 'M5-INVALID' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toMatchObject({ response: { code: 'PARTNER_SETTLEMENT_LEDGER_NOT_CONFIGURED' } });

    await first.schoolSettings.update({
      where: { schoolId: schoolA },
      data: {
        partnerSettlementPayableAccountCode: payableCode,
        partnerSettlementPaymentAccountCode: paymentCode,
      },
    });
    const cancelled = await createSettlement(first, {
      schoolId: schoolA,
      partnerId,
      status: PartnerSettlementStatus.CANCELLED,
      currency: schoolCurrency,
    });
    await expect(
      management(first).paySettlement(
        cancelled.id,
        { paymentReference: 'M5-CANCELLED' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    const mismatchedCurrency = await createSettlement(first, {
      schoolId: schoolA,
      partnerId,
      status: PartnerSettlementStatus.APPROVED,
      currency: schoolCurrency === 'USD' ? 'EGP' : 'USD',
    });
    await expect(
      management(first).paySettlement(
        mismatchedCurrency.id,
        { paymentReference: 'M5-CURRENCY' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    const statuses = await first.partnerSettlements.findMany({
      where: { id: { in: [missing.id, invalid.id, cancelled.id, mismatchedCurrency.id] } },
      select: { id: true, status: true },
    });
    expect(statuses.every((row) => row.status !== PartnerSettlementStatus.PAID)).toBe(true);
    expect(
      await first.ledgerJournal.count({
        where: {
          sourceType: 'PartnerSettlement',
          sourceId: { in: [missing.id, invalid.id, cancelled.id, mismatchedCurrency.id] },
        },
      }),
    ).toBe(0);
  });

  it('rejects a foreign-school settlement without mutation', async () => {
    const schoolBSettings = await first.schoolSettings.findUniqueOrThrow({
      where: { schoolId: schoolB },
    });
    const foreign = await createSettlement(first, {
      schoolId: schoolB,
      partnerId: foreignPartnerId,
      status: PartnerSettlementStatus.APPROVED,
      currency: schoolBSettings.currency,
    });
    await expect(
      management(first).paySettlement(
        foreign.id,
        { paymentReference: 'M5-FOREIGN' },
        schoolA,
        financeContext(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const unchanged = await first.partnerSettlements.findUniqueOrThrow({
      where: { id: foreign.id },
    });
    expect(unchanged.status).toBe(PartnerSettlementStatus.APPROVED);
  });

  it('serializes two payment requests into one paid settlement and one journal', async () => {
    const race = await createSettlement(first, {
      schoolId: schoolA,
      partnerId,
      status: PartnerSettlementStatus.APPROVED,
      currency: schoolCurrency,
    });
    const results = await Promise.allSettled([
      management(first).paySettlement(
        race.id,
        { paymentReference: 'M5-RACE-A' },
        schoolA,
        financeContext(),
      ),
      management(second).paySettlement(
        race.id,
        { paymentReference: 'M5-RACE-B' },
        schoolA,
        financeContext(),
      ),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const final = await first.partnerSettlements.findUniqueOrThrow({ where: { id: race.id } });
    expect(final.status).toBe(PartnerSettlementStatus.PAID);
    expect(
      await first.ledgerJournal.count({
        where: { sourceType: 'PartnerSettlement', sourceId: race.id },
      }),
    ).toBe(1);
  });

  it('posts and reverses a partner-to-school settlement through distinct mappings', async () => {
    const receivable = await first.ledgerAccount.create({
      data: {
        schoolId: schoolA,
        code: `P2SR_${Date.now()}`,
        name: 'M5 partner receivable',
        type: LedgerAccountType.RECEIVABLE,
        normalBalance: LedgerNormalBalance.DEBIT,
        createdBy: financeUserId,
      },
    });
    const receipt = await first.ledgerAccount.create({
      data: {
        schoolId: schoolA,
        code: `P2SP_${Date.now()}`,
        name: 'M5 settlement receipt',
        type: LedgerAccountType.ASSET,
        normalBalance: LedgerNormalBalance.DEBIT,
        createdBy: financeUserId,
      },
    });
    accountIds.push(receivable.id, receipt.id);
    const receivableMapping = await first.financeAccountMappings.create({
      data: { schoolId: schoolA, mappingKey: 'PARTNER_RECEIVABLE', accountId: receivable.id },
    });
    const receiptMapping = await first.financeAccountMappings.create({
      data: { schoolId: schoolA, mappingKey: 'PARTNER_SETTLEMENT_RECEIPT', accountId: receipt.id },
    });
    mappingIds.push(receivableMapping.id, receiptMapping.id);

    const obligation = await first.partnerFinancialObligations.create({
      data: {
        schoolId: schoolA,
        partnerId,
        direction: PartnerFinancialDirection.PARTNER_TO_SCHOOL,
        status: 'SETTLED',
        amount: 50,
        currency: schoolCurrency,
        calculationSnapshot: { source: 'M5-P2S' },
        createdBy: financeUserId,
      },
    });
    obligationIds.push(obligation.id);
    const settlement = await first.partnerSettlements.create({
      data: {
        schoolId: schoolA,
        partnerId,
        periodStart: new Date('2026-03-01'),
        periodEnd: new Date('2026-03-31'),
        direction: PartnerFinancialDirection.PARTNER_TO_SCHOOL,
        status: PartnerSettlementStatus.APPROVED,
        currency: schoolCurrency,
        totalAmount: 50,
        createdBy: financeUserId,
        lines: {
          create: {
            obligationId: obligation.id,
            amount: 50,
            currency: schoolCurrency,
            snapshot: { source: 'M5-P2S' },
          },
        },
      },
    });
    settlementIds.push(settlement.id);

    const paid = await management(first).paySettlement(
      settlement.id,
      { paymentReference: `M5-P2S-${settlement.id}` },
      schoolA,
      financeContext(),
    );
    const paidJournal = await first.ledgerJournal.findFirstOrThrow({
      where: { id: paid.ledgerJournalId },
      include: { postings: true },
    });
    expect(paidJournal.postings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ accountId: receipt.id, direction: 'DEBIT' }),
        expect.objectContaining({ accountId: receivable.id, direction: 'CREDIT' }),
      ]),
    );

    const reversed = await management(first).reverseSettlement(
      settlement.id,
      { reason: 'M5 P2S verification reversal' },
      schoolA,
      financeContext(),
    );
    expect(reversed.settlement.status).toBe(PartnerSettlementStatus.REVERSED);
    expect(
      await first.ledgerJournal.count({
        where: {
          sourceType: 'PartnerSettlement',
          sourceId: settlement.id,
          sourceEventType: 'REVERSED',
        },
      }),
    ).toBe(1);
    expect(
      await first.partnerFinancialObligations.findUniqueOrThrow({ where: { id: obligation.id } }),
    ).toMatchObject({ status: 'OPEN' });
  });
});
