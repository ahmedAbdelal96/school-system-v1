import {
  PartnerAudience,
  PartnerBenefitModel,
  PartnerFinancialDirection,
  PartnerOfferStatus,
  PartnerRedemptionChannel,
  PartnerStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { PartnerManagementService } from '../../src/modules/engagement/partner-management/partner-management.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

loadEnv({ path: '.env', override: true });
const run = process.env.RUN_PARTNER_CONCURRENCY_PROOF === 'true';
const describeDatabase = run ? describe : describe.skip;

describeDatabase('Partner Management PostgreSQL concurrency proof', () => {
  let first: PrismaClient;
  let second: PrismaClient;
  let schoolId: string;
  let actorId: string;
  let studentId: string;
  let partnerId: string;
  let foreignPartnerId: string;
  let foreignOfferId: string;
  const offerIds: string[] = [];
  const redemptionIds: string[] = [];
  const settlementIds: string[] = [];
  const startedAt = new Date();

  const user = (): AuthUserContext => ({
    sub: actorId,
    schoolId,
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: [],
    tokenVersion: 1,
  });

  const service = (client: PrismaClient) =>
    new PartnerManagementService(
      client as unknown as PrismaService,
      {} as never,
      {} as never,
      new LedgerService(client as unknown as PrismaService),
    );

  const newClient = () =>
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
      databaseUrl.pathname !== '/smart_school_system' ||
      process.env.NODE_ENV !== 'development'
    )
      throw new Error(
        'Partner concurrency proof requires localhost smart_school_system development DB',
      );
    first = newClient();
    second = newClient();
    await first.$connect();
    await second.$connect();
    const identity = await first.$queryRaw<Array<{ database: string; host: string | null }>>`
      select current_database() as database, inet_server_addr()::text as host
    `;
    expect(identity[0].database).toBe('smart_school_system');
    expect(['127.0.0.1', '::1']).toContain(identity[0].host?.split('/')[0]);

    const school = await first.schools.findFirst({
      where: { isDeleted: false },
      select: { id: true },
    });
    if (!school) throw new Error('No development school is available for the isolated proof');
    schoolId = school.id;
    const actor = await first.users.findFirst({
      where: { schoolId, isDeleted: false },
      select: { id: true },
    });
    const student = await first.students.findFirst({
      where: { schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!actor || !student) throw new Error('Development school lacks an actor or student fixture');
    actorId = actor.id;
    studentId = student.id;
    const partner = await first.partners.create({
      data: {
        schoolId,
        businessName: `Concurrency Partner ${Date.now()}`,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        createdBy: actorId,
      },
    });
    partnerId = partner.id;
    const foreignSchool = await first.schools.findFirst({
      where: { id: { not: schoolId }, isDeleted: false },
      select: { id: true },
    });
    if (!foreignSchool) throw new Error('A second development school is required for tenant proof');
    const foreignPartner = await first.partners.create({
      data: {
        schoolId: foreignSchool.id,
        businessName: `Foreign Concurrency Partner ${Date.now()}`,
        businessType: 'TEST',
        status: PartnerStatus.ACTIVE,
        createdBy: actorId,
      },
    });
    foreignPartnerId = foreignPartner.id;
    const foreignOffer = await first.partnerOffers.create({
      data: {
        schoolId: foreignSchool.id,
        partnerId: foreignPartner.id,
        title: `Foreign concurrency offer ${Date.now()}`,
        description: 'Tenant isolation proof',
        benefitModel: PartnerBenefitModel.NON_MONETARY,
        financialDirection: PartnerFinancialDirection.NONE,
        validFrom: new Date(Date.now() - 60_000),
        validUntil: new Date(Date.now() + 86_400_000),
        status: PartnerOfferStatus.ACTIVE,
        isActive: true,
      },
    });
    foreignOfferId = foreignOffer.id;
  });

  afterAll(async () => {
    if (!first) return;
    if (!partnerId) {
      await first.$disconnect();
      await second?.$disconnect();
      return;
    }
    await first.partnerSettlementLines.deleteMany({ where: { settlement: { partnerId } } });
    await first.partnerSettlements.deleteMany({ where: { partnerId } });
    await first.partnerFinancialObligations.deleteMany({ where: { partnerId } });
    await first.offerRedemptions.deleteMany({ where: { partnerId } });
    await first.partnerHistory.deleteMany({ where: { partnerId } });
    await first.outboxEvents.deleteMany({
      where: { schoolId, aggregateType: 'Partner', createdAt: { gte: startedAt } },
    });
    await first.partnerOffers.deleteMany({ where: { id: { in: offerIds } } });
    await first.partners.deleteMany({ where: { id: partnerId } });
    await first.partnerOffers.deleteMany({ where: { id: foreignOfferId } });
    await first.partners.deleteMany({ where: { id: foreignPartnerId } });
    await first.$disconnect();
    await second.$disconnect();
  });

  async function createOffer(
    maxRedemptions: number | null,
    direction = PartnerFinancialDirection.NONE,
  ) {
    const offer = await first.partnerOffers.create({
      data: {
        schoolId,
        partnerId,
        title: `Concurrency offer ${Date.now()}-${offerIds.length}`,
        description: 'Isolated PostgreSQL concurrency proof',
        benefitModel: PartnerBenefitModel.NON_MONETARY,
        financialDirection: direction,
        validFrom: new Date(Date.now() - 60_000),
        validUntil: new Date(Date.now() + 86_400_000),
        maxRedemptions,
        status: PartnerOfferStatus.ACTIVE,
        isActive: true,
      },
    });
    offerIds.push(offer.id);
    return offer;
  }

  function redemptionDto(idempotencyKey: string) {
    return {
      audience: PartnerAudience.STUDENT,
      subjectId: studentId,
      idempotencyKey,
      channel: PartnerRedemptionChannel.MANUAL,
    };
  }

  it('allows exactly one final-seat redemption over two independent connections', async () => {
    const offer = await createOffer(1);
    const results = await Promise.allSettled([
      service(first).redeem(offer.id, redemptionDto(`last-seat-a-${Date.now()}`), schoolId, user()),
      service(second).redeem(
        offer.id,
        redemptionDto(`last-seat-b-${Date.now()}`),
        schoolId,
        user(),
      ),
    ]);
    const successes = results.filter((item) => item.status === 'fulfilled');
    expect(successes).toHaveLength(1);
    const confirmed = await first.offerRedemptions.count({
      where: { offerId: offer.id, status: 'CONFIRMED' },
    });
    expect(confirmed).toBe(1);
    expect(await first.partnerFinancialObligations.count({ where: { offerId: offer.id } })).toBe(0);
    expect(
      await first.partnerHistory.count({ where: { partnerId, eventType: 'REDEMPTION_CONFIRMED' } }),
    ).toBe(1);
    expect(
      await first.outboxEvents.count({
        where: { schoolId, aggregateType: 'Partner', eventType: 'partner.redemption.confirmed' },
      }),
    ).toBe(1);
  });

  it('deduplicates same-key requests and rejects a changed payload', async () => {
    const offer = await createOffer(5);
    const key = `same-key-${Date.now()}`;
    const [left, right] = await Promise.all([
      service(first).redeem(offer.id, redemptionDto(key), schoolId, user()),
      service(second).redeem(offer.id, redemptionDto(key), schoolId, user()),
    ]);
    expect(left.id).toBe(right.id);
    redemptionIds.push(left.id);
    await expect(
      service(second).redeem(
        offer.id,
        { ...redemptionDto(key), subjectId: actorId },
        schoolId,
        user(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await first.offerRedemptions.count({ where: { id: left.id } })).toBe(1);
    expect(
      await first.partnerHistory.count({ where: { partnerId, eventType: 'REDEMPTION_CONFIRMED' } }),
    ).toBe(2);
  });

  it('allows two different keys, serializes reversal, and creates one settlement', async () => {
    const offer = await createOffer(5, PartnerFinancialDirection.SCHOOL_TO_PARTNER);
    const [left, right] = await Promise.all([
      service(first).redeem(offer.id, redemptionDto(`different-a-${Date.now()}`), schoolId, user()),
      service(second).redeem(
        offer.id,
        redemptionDto(`different-b-${Date.now()}`),
        schoolId,
        user(),
      ),
    ]);
    redemptionIds.push(left.id, right.id);
    expect(new Set([left.id, right.id]).size).toBe(2);
    expect(await first.partnerFinancialObligations.count({ where: { offerId: offer.id } })).toBe(2);
    expect(
      await first.partnerHistory.count({ where: { partnerId, eventType: 'REDEMPTION_CONFIRMED' } }),
    ).toBe(4);

    const reversalResults = await Promise.allSettled([
      service(first).reverseRedemption(left.id, { reason: 'Concurrency proof' }, schoolId, user()),
      service(second).reverseRedemption(left.id, { reason: 'Concurrency proof' }, schoolId, user()),
    ]);
    expect(reversalResults.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(await first.offerRedemptions.count({ where: { id: left.id, status: 'REVERSED' } })).toBe(
      1,
    );

    const settings = await first.schoolSettings.findUniqueOrThrow({
      where: { schoolId },
      select: { currency: true },
    });
    const obligation = await first.partnerFinancialObligations.findFirstOrThrow({
      where: { redemptionId: right.id },
    });
    await first.partnerFinancialObligations.update({
      where: { id: obligation.id },
      data: { status: 'OPEN', currency: settings.currency },
    });
    const calculation = {
      partnerId,
      direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
      periodStart: new Date(Date.now() - 86_400_000).toISOString(),
      periodEnd: new Date(Date.now() + 86_400_000).toISOString(),
    };
    const settlements = await Promise.allSettled([
      service(first).calculateSettlement(calculation, schoolId, user()),
      service(second).calculateSettlement(calculation, schoolId, user()),
    ]);
    expect(settlements.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    const createdSettlement = settlements.find((item) => item.status === 'fulfilled');
    if (createdSettlement?.status === 'fulfilled') settlementIds.push(createdSettlement.value.id);
    expect(
      await first.partnerSettlements.count({
        where: { partnerId, direction: 'SCHOOL_TO_PARTNER' },
      }),
    ).toBe(1);
  });

  it('keeps payment fail-closed under concurrent retries', async () => {
    const settlement = await first.partnerSettlements.findFirstOrThrow({
      where: { id: { in: settlementIds } },
    });
    await first.partnerSettlements.update({
      where: { id: settlement.id },
      data: { status: 'APPROVED' },
    });
    const before = await first.ledgerJournal.count({ where: { schoolId } });
    const attempts = await Promise.allSettled([
      service(first).paySettlement(settlement.id, { paymentReference: 'TEST' }, schoolId, user()),
      service(second).paySettlement(settlement.id, { paymentReference: 'TEST' }, schoolId, user()),
    ]);
    expect(attempts.every((item) => item.status === 'rejected')).toBe(true);
    expect(
      await first.partnerSettlements.findUniqueOrThrow({ where: { id: settlement.id } }),
    ).toMatchObject({ status: 'APPROVED' });
    expect(await first.ledgerJournal.count({ where: { schoolId } })).toBe(before);
  });

  it('rejects concurrent cross-school reads without disclosure or mutation', async () => {
    const results = await Promise.allSettled([
      service(first).getPartner(foreignPartnerId, schoolId),
      service(second).getOffer(foreignOfferId, schoolId),
    ]);
    expect(results.every((item) => item.status === 'rejected')).toBe(true);
    expect(await first.partners.count({ where: { id: foreignPartnerId } })).toBe(1);
    expect(await first.partnerOffers.count({ where: { id: foreignOfferId } })).toBe(1);
  });

  it('proves PostgreSQL rollback leaves no partial redemption or settlement', async () => {
    const offer = await createOffer(5);
    const idempotencyKey = `rollback-${Date.now()}`;
    await expect(
      first.$transaction(async (tx) => {
        await tx.offerRedemptions.create({
          data: {
            schoolId,
            offerId: offer.id,
            partnerId,
            studentId,
            audience: PartnerAudience.STUDENT,
            subjectId: studentId,
            actorUserId: actorId,
            status: 'CONFIRMED',
            channel: PartnerRedemptionChannel.MANUAL,
            benefitSnapshot: { rollback: true },
            idempotencyKey,
            requestHash: 'rollback-hash',
          },
        });
        throw new Error('forced redemption rollback');
      }),
    ).rejects.toThrow('forced redemption rollback');
    expect(await first.offerRedemptions.count({ where: { schoolId, idempotencyKey } })).toBe(0);

    const settings = await first.schoolSettings.findUniqueOrThrow({
      where: { schoolId },
      select: { currency: true },
    });
    const obligation = await first.partnerFinancialObligations.create({
      data: {
        schoolId,
        partnerId,
        direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
        status: 'OPEN',
        amount: new Prisma.Decimal(10),
        currency: settings.currency,
        calculationSnapshot: { rollback: true },
        createdBy: actorId,
      },
    });
    const periodStart = new Date(Date.now() + 10 * 86_400_000);
    const periodEnd = new Date(Date.now() + 11 * 86_400_000);
    await expect(
      first.$transaction(async (tx) => {
        await tx.partnerSettlements.create({
          data: {
            schoolId,
            partnerId,
            periodStart,
            periodEnd,
            direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
            status: 'CALCULATED',
            currency: settings.currency,
            totalAmount: 10,
            createdBy: actorId,
            lines: {
              create: {
                obligation: { connect: { id: obligation.id } },
                amount: 10,
                currency: settings.currency,
                snapshot: { rollback: true },
              },
            },
          },
        });
        throw new Error('forced settlement rollback');
      }),
    ).rejects.toThrow('forced settlement rollback');
    expect(
      await first.partnerSettlements.count({ where: { partnerId, periodStart, periodEnd } }),
    ).toBe(0);
    expect(
      await first.partnerSettlementLines.count({ where: { obligationId: obligation.id } }),
    ).toBe(0);
    expect(
      await first.partnerFinancialObligations.findUniqueOrThrow({ where: { id: obligation.id } }),
    ).toMatchObject({ status: 'OPEN' });
  });
});
