import {
  PartnerAudience,
  PartnerBenefitModel,
  PartnerFinancialDirection,
  PartnerOfferStatus,
  PartnerRedemptionChannel,
  PartnerSettlementStatus,
  PartnerStatus,
  PrismaClient,
  RoleType,
  UserStatus,
} from '@prisma/client';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { randomUUID } from 'crypto';
import { PartnerManagementService } from '../../src/modules/engagement/partner-management/partner-management.service';
import { PartnerSelfService } from '../../src/modules/engagement/partner-management/partner-self.service';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';
import { AuthUserContext } from '../../src/modules/platform/auth/interface/auth-user-context.interface';

loadEnv({ path: '.env', override: true });
const run = process.env.RUN_PARTNER_SELF_SERVICE_PROOF === 'true';
const describeDatabase = run ? describe : describe.skip;

describeDatabase('Partner self-service PostgreSQL ownership proof', () => {
  let first: PrismaClient;
  let second: PrismaClient;
  let schoolA: string;
  let schoolB: string;
  let studentId: string;
  let partnerA: string;
  let partnerB: string;
  let partnerC: string;
  let offerA: string;
  let offerB: string;
  let offerC: string;
  let settlementA: string;
  const userIds: string[] = [];
  const partnerIds: string[] = [];
  const offerIds: string[] = [];
  const user = (id: string, schoolId: string): AuthUserContext => ({
    sub: id,
    schoolId,
    roles: [RoleType.Partner],
    personas: ['Partner'],
    activePersona: 'Partner',
    permissions: [
      'partners:self:view',
      'partners:self:dashboard:view',
      'partners:self:offers:view',
      'partners:self:redemptions:view',
      'partners:self:redemptions:validate',
      'partners:self:settlements:view',
    ],
    tokenVersion: 0,
  });

  const management = (client: PrismaClient) =>
    new PartnerManagementService(
      client as unknown as PrismaService,
      {} as never,
      {} as never,
      new LedgerService(client as unknown as PrismaService),
    );
  const self = (client: PrismaClient) =>
    new PartnerSelfService(client as unknown as PrismaService, management(client));
  const client = () =>
    new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } }, log: ['error'] });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    if (
      databaseUrl.hostname !== 'localhost' ||
      databaseUrl.port !== '5432' ||
      databaseUrl.pathname !== '/smart_school_system' ||
      process.env.NODE_ENV !== 'development'
    )
      throw new Error('Partner self proof requires localhost smart_school_system development DB');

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
    const student = await first.students.findFirst({
      where: { schoolId: schoolA, isDeleted: false },
      select: { id: true },
    });
    if (!student) throw new Error('A development student is required');
    studentId = student.id;

    const permissionNames = [
      'partners:self:view',
      'partners:self:dashboard:view',
      'partners:self:offers:view',
      'partners:self:redemptions:view',
      'partners:self:redemptions:validate',
      'partners:self:settlements:view',
    ];
    const role = await first.roles.upsert({
      where: { name: RoleType.Partner },
      update: { isDeleted: false },
      create: {
        name: RoleType.Partner,
        description: 'Partner account',
        isSystem: true,
        isDeleted: false,
      },
      select: { id: true },
    });
    const permissions = await Promise.all(
      permissionNames.map((name) =>
        first.permissions.upsert({
          where: { name },
          update: {},
          create: {
            name,
            nameAr: name,
            description: `Partner self-service capability: ${name}`,
          },
          select: { id: true },
        }),
      ),
    );
    const marker = `M4_PARTNER_SELF_TEST_${Date.now()}`;
    const createUser = async (schoolId: string, suffix: string) => {
      const created = await first.users.create({
        data: {
          schoolId,
          fullName: `${marker} ${suffix}`,
          email: `${marker.toLowerCase()}-${suffix.toLowerCase()}@example.invalid`,
          passwordHash: 'not-used-by-this-proof',
          roleId: role.id,
          status: UserStatus.Active,
          backupCodes: [],
          userPersonas: { create: { schoolId, type: 'Partner', isPrimary: true } },
        },
      });
      userIds.push(created.id);
      await first.userPermissions.createMany({
        data: permissions.map((permission) => ({
          userId: created.id,
          permissionId: permission.id,
          granted: true,
        })),
        skipDuplicates: true,
      });
      return created.id;
    };
    const userA = await createUser(schoolA, 'A');
    const userB = await createUser(schoolA, 'B');
    const userC = await createUser(schoolB, 'C');
    const createPartner = async (schoolId: string, userId: string, label: string) => {
      const row = await first.partners.create({
        data: {
          schoolId,
          userId,
          businessName: `${marker} ${label}`,
          businessType: 'TEST',
          status: PartnerStatus.ACTIVE,
          createdBy: userId,
        },
      });
      partnerIds.push(row.id);
      return row.id;
    };
    partnerA = await createPartner(schoolA, userA, 'A');
    partnerB = await createPartner(schoolA, userB, 'B');
    partnerC = await createPartner(schoolB, userC, 'C');
    const createOffer = async (
      schoolId: string,
      partnerId: string,
      label: string,
      maxRedemptions?: number,
    ) => {
      const row = await first.partnerOffers.create({
        data: {
          schoolId,
          partnerId,
          title: `${marker} offer ${label}`,
          description: 'isolated partner self-service proof',
          benefitModel: PartnerBenefitModel.NON_MONETARY,
          financialDirection: PartnerFinancialDirection.NONE,
          validFrom: new Date(Date.now() - 60_000),
          validUntil: new Date(Date.now() + 86_400_000),
          maxRedemptions,
          status: PartnerOfferStatus.ACTIVE,
          isActive: true,
        },
      });
      offerIds.push(row.id);
      return row.id;
    };
    offerA = await createOffer(schoolA, partnerA, 'A');
    offerB = await createOffer(schoolA, partnerB, 'B');
    offerC = await createOffer(schoolB, partnerC, 'C');
    const school = await first.schools.findUniqueOrThrow({
      where: { id: schoolA },
      select: { currency: true },
    });
    const settlement = await first.partnerSettlements.create({
      data: {
        schoolId: schoolA,
        partnerId: partnerA,
        periodStart: new Date('2026-01-01'),
        periodEnd: new Date('2026-01-31'),
        direction: PartnerFinancialDirection.SCHOOL_TO_PARTNER,
        status: PartnerSettlementStatus.CALCULATED,
        currency: school.currency,
        totalAmount: 10,
        createdBy: userA,
      },
    });
    settlementA = settlement.id;
  });

  afterAll(async () => {
    if (!first) return;
    await first.partnerSettlementLines.deleteMany({
      where: { settlement: { partnerId: { in: partnerIds } } },
    });
    await first.partnerSettlements.deleteMany({ where: { partnerId: { in: partnerIds } } });
    await first.partnerFinancialObligations.deleteMany({
      where: { partnerId: { in: partnerIds } },
    });
    await first.offerRedemptions.deleteMany({ where: { partnerId: { in: partnerIds } } });
    await first.partnerHistory.deleteMany({ where: { partnerId: { in: partnerIds } } });
    await first.outboxEvents.deleteMany({
      where: { aggregateType: 'Partner', aggregateId: { in: partnerIds } },
    });
    await first.partnerOffers.deleteMany({ where: { id: { in: offerIds } } });
    await first.partners.deleteMany({ where: { id: { in: partnerIds } } });
    await first.userPermissions.deleteMany({ where: { userId: { in: userIds } } });
    await first.userPersonas.deleteMany({ where: { userId: { in: userIds } } });
    await first.users.deleteMany({ where: { id: { in: userIds } } });
    await first.$disconnect();
    await second.$disconnect();
  });

  it('isolates profile, offers, and settlements by linked Partner and school', async () => {
    const a = user(userIds[0], schoolA);
    const profile = await self(first).profile(a, schoolA);
    expect(profile.data.partner.id).toBe(partnerA);
    expect(
      (await self(first).offers(a, schoolA, { page: 1, limit: 20 })).data.map((x) => x.id),
    ).toEqual([offerA]);
    expect(
      (await self(first).settlements(a, schoolA, { page: 1, limit: 20 })).data.map((x) => x.id),
    ).toEqual([settlementA]);
    await expect(self(first).offer(a, schoolA, offerB)).rejects.toBeInstanceOf(NotFoundException);
    await expect(self(first).offer(a, schoolA, offerC)).rejects.toBeInstanceOf(NotFoundException);
    await expect(self(first).settlement(a, schoolA, randomUUID())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns redemption records without student profile data and binds validation to own offer', async () => {
    const a = user(userIds[0], schoolA);
    const dto = {
      offerId: offerA,
      audience: PartnerAudience.STUDENT,
      subjectId: studentId,
      idempotencyKey: `${randomUUID()}-m4`,
      channel: PartnerRedemptionChannel.MOBILE,
    };
    await expect(self(first).validateRedemption(a, schoolA, { ...dto })).resolves.toMatchObject({
      data: { valid: true },
    });
    await expect(
      self(first).validateRedemption(a, schoolA, { ...dto, offerId: offerB }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const rows = await self(first).redemptions(a, schoolA, { page: 1, limit: 20 });
    expect(rows.data.every((row) => !('student' in row))).toBe(true);
  });

  it('serializes a last-use redemption race with idempotent rollback safety', async () => {
    const raceOffer = await first.partnerOffers.create({
      data: {
        schoolId: schoolA,
        partnerId: partnerA,
        title: `M4 race ${Date.now()}`,
        description: 'last-use race',
        benefitModel: PartnerBenefitModel.NON_MONETARY,
        financialDirection: PartnerFinancialDirection.NONE,
        validFrom: new Date(Date.now() - 60_000),
        validUntil: new Date(Date.now() + 86_400_000),
        maxRedemptions: 1,
        status: PartnerOfferStatus.ACTIVE,
        isActive: true,
      },
    });
    offerIds.push(raceOffer.id);
    const base = {
      offerId: raceOffer.id,
      audience: PartnerAudience.STUDENT,
      subjectId: studentId,
      channel: PartnerRedemptionChannel.MOBILE,
    };
    const results = await Promise.allSettled([
      self(first).redeem(user(userIds[0], schoolA), schoolA, {
        ...base,
        idempotencyKey: `${randomUUID()}-a`,
      }),
      self(second).redeem(user(userIds[0], schoolA), schoolA, {
        ...base,
        idempotencyKey: `${randomUUID()}-b`,
      }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(
      results
        .filter((result) => result.status === 'rejected')
        .every((result) => result.reason instanceof ConflictException),
    ).toBe(true);
    expect(
      await first.offerRedemptions.count({ where: { offerId: raceOffer.id, status: 'CONFIRMED' } }),
    ).toBe(1);
    expect(
      await first.offerRedemptions.count({ where: { offerId: raceOffer.id, studentId } }),
    ).toBe(1);
  });
});
