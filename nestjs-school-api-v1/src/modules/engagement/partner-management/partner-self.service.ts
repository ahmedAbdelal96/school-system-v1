import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PartnerOfferStatus,
  PartnerObligationStatus,
  PartnerRedemptionStatus,
  PartnerSettlementStatus,
  PartnerStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { PartnerManagementService } from './partner-management.service';
import { PartnerSelfListQueryDto, PartnerSelfRedemptionDto } from './dto/partner-management.dto';

type PageMeta = { page: number; limit: number; total: number; totalPages: number };

@Injectable()
export class PartnerSelfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly partnerManagement: PartnerManagementService,
  ) {}

  async resolveOwnPartner(user: AuthUserContext, schoolId: string) {
    if (!user.schoolId || user.schoolId !== schoolId)
      throw new ForbiddenException('Partner school scope mismatch');
    const partners = await this.prisma.partners.findMany({
      where: { userId: user.sub, schoolId, status: PartnerStatus.ACTIVE },
      select: {
        id: true,
        schoolId: true,
        userId: true,
        businessName: true,
        displayName: true,
        businessType: true,
        status: true,
        logoUrl: true,
        contactEmail: true,
        contactPhone: true,
        address: true,
        website: true,
      },
    });
    if (!partners.length)
      throw new ForbiddenException('No active Partner account is linked to this user');
    if (partners.length > 1) throw new ConflictException('Partner account ownership is ambiguous');
    return partners[0];
  }

  async profile(user: AuthUserContext, schoolId: string) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const [school, offerCount, activeOfferCount] = await Promise.all([
      this.prisma.schools.findUnique({
        where: { id: schoolId },
        select: { id: true, name: true, nameAr: true, logo: true, currency: true },
      }),
      this.prisma.partnerOffers.count({ where: { schoolId, partnerId: partner.id } }),
      this.prisma.partnerOffers.count({
        where: {
          schoolId,
          partnerId: partner.id,
          status: PartnerOfferStatus.ACTIVE,
          validFrom: { lte: new Date() },
          validUntil: { gte: new Date() },
        },
      }),
    ]);
    return {
      data: {
        partner: {
          id: partner.id,
          businessName: partner.businessName,
          displayName: partner.displayName ?? partner.businessName,
          businessType: partner.businessType,
          status: partner.status,
          logoUrl: partner.logoUrl,
          contactEmail: partner.contactEmail,
          contactPhone: partner.contactPhone,
          address: partner.address,
          website: partner.website,
        },
        school,
        stats: { offerCount, activeOfferCount },
      },
    };
  }

  async dashboard(user: AuthUserContext, schoolId: string) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const [
      activeOffers,
      redemptionsToday,
      redemptionsPeriod,
      openObligations,
      paidSettlements,
      activity,
    ] = await Promise.all([
      this.prisma.partnerOffers.count({
        where: {
          schoolId,
          partnerId: partner.id,
          status: PartnerOfferStatus.ACTIVE,
          validFrom: { lte: now },
          validUntil: { gte: now },
        },
      }),
      this.prisma.offerRedemptions.count({
        where: {
          schoolId,
          partnerId: partner.id,
          status: PartnerRedemptionStatus.CONFIRMED,
          redeemedAt: { gte: dayStart, lte: now },
        },
      }),
      this.prisma.offerRedemptions.count({
        where: {
          schoolId,
          partnerId: partner.id,
          status: PartnerRedemptionStatus.CONFIRMED,
          redeemedAt: { gte: new Date(now.getTime() - 30 * 86_400_000), lte: now },
        },
      }),
      this.prisma.partnerFinancialObligations.aggregate({
        where: { schoolId, partnerId: partner.id, status: PartnerObligationStatus.OPEN },
        _sum: { amount: true },
      }),
      this.prisma.partnerSettlements.aggregate({
        where: { schoolId, partnerId: partner.id, status: PartnerSettlementStatus.PAID },
        _sum: { totalAmount: true },
      }),
      this.prisma.partnerHistory.findMany({
        where: { schoolId, partnerId: partner.id },
        select: {
          id: true,
          eventType: true,
          summary: true,
          summaryAr: true,
          relatedEntityType: true,
          relatedEntityId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);
    return {
      data: {
        activeOffers,
        redemptionsToday,
        redemptionsLast30Days: redemptionsPeriod,
        pendingSettlementAmount: openObligations._sum.amount?.toString() ?? '0',
        clearedSettlementAmount: paidSettlements._sum.totalAmount?.toString() ?? '0',
        activity,
      },
    };
  }

  async offers(user: AuthUserContext, schoolId: string, query: PartnerSelfListQueryDto) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.PartnerOffersWhereInput = {
      schoolId,
      partnerId: partner.id,
      ...(query.offerStatus ? { status: query.offerStatus } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.partnerOffers.count({ where }),
      this.prisma.partnerOffers.findMany({
        where,
        select: {
          id: true,
          title: true,
          titleAr: true,
          description: true,
          benefitModel: true,
          benefitValue: true,
          financialDirection: true,
          validFrom: true,
          validUntil: true,
          maxRedemptions: true,
          currentRedemptions: true,
          termsConditions: true,
          status: true,
          isActive: true,
          version: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data: rows, meta: this.meta(page, limit, total) };
  }

  async offer(user: AuthUserContext, schoolId: string, offerId: string) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const offer = await this.prisma.partnerOffers.findFirst({
      where: { id: offerId, schoolId, partnerId: partner.id },
      select: {
        id: true,
        title: true,
        titleAr: true,
        description: true,
        benefitModel: true,
        benefitValue: true,
        financialDirection: true,
        validFrom: true,
        validUntil: true,
        maxRedemptions: true,
        currentRedemptions: true,
        termsConditions: true,
        status: true,
        isActive: true,
        version: true,
      },
    });
    if (!offer) throw new NotFoundException('Partner offer not found');
    return { data: offer };
  }

  async redemptions(user: AuthUserContext, schoolId: string, query: PartnerSelfListQueryDto) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.OfferRedemptionsWhereInput = {
      schoolId,
      partnerId: partner.id,
      ...(query.offerId ? { offerId: query.offerId } : {}),
      ...(query.dateFrom || query.dateTo
        ? { redeemedAt: this.dateFilter(query.dateFrom, query.dateTo) }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.offerRedemptions.count({ where }),
      this.prisma.offerRedemptions.findMany({
        where,
        select: {
          id: true,
          offerId: true,
          studentId: true,
          audience: true,
          subjectId: true,
          status: true,
          channel: true,
          offerVersion: true,
          benefitSnapshot: true,
          currency: true,
          redeemedAt: true,
          reversedAt: true,
          notes: true,
          offer: { select: { id: true, title: true, titleAr: true } },
        },
        orderBy: { redeemedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data: rows, meta: this.meta(page, limit, total) };
  }

  async validateRedemption(user: AuthUserContext, schoolId: string, dto: PartnerSelfRedemptionDto) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const result = await this.partnerManagement.validateRedemption(
      dto.offerId,
      dto,
      schoolId,
      user,
      partner.id,
    );
    return { data: result };
  }

  async redeem(user: AuthUserContext, schoolId: string, dto: PartnerSelfRedemptionDto) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const result = await this.partnerManagement.redeem(
      dto.offerId,
      dto,
      schoolId,
      user,
      partner.id,
    );
    return { data: result };
  }

  async settlements(user: AuthUserContext, schoolId: string, query: PartnerSelfListQueryDto) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.PartnerSettlementsWhereInput = {
      schoolId,
      partnerId: partner.id,
      ...(query.settlementStatus ? { status: query.settlementStatus } : {}),
      ...(query.dateFrom || query.dateTo
        ? { periodEnd: this.dateFilter(query.dateFrom, query.dateTo) }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.partnerSettlements.count({ where }),
      this.prisma.partnerSettlements.findMany({
        where,
        select: {
          id: true,
          periodStart: true,
          periodEnd: true,
          direction: true,
          status: true,
          currency: true,
          totalAmount: true,
          paymentReference: true,
          failureReason: true,
          approvedAt: true,
          paidAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data: rows, meta: this.meta(page, limit, total) };
  }

  async settlement(user: AuthUserContext, schoolId: string, settlementId: string) {
    const partner = await this.resolveOwnPartner(user, schoolId);
    const row = await this.prisma.partnerSettlements.findFirst({
      where: { id: settlementId, schoolId, partnerId: partner.id },
      select: {
        id: true,
        periodStart: true,
        periodEnd: true,
        direction: true,
        status: true,
        currency: true,
        totalAmount: true,
        paymentReference: true,
        failureReason: true,
        approvedAt: true,
        paidAt: true,
        createdAt: true,
        lines: { select: { id: true, amount: true, currency: true } },
      },
    });
    if (!row) throw new NotFoundException('Settlement not found');
    return { data: row };
  }

  private dateFilter(from?: string, to?: string) {
    return {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
    };
  }

  private meta(page: number, limit: number, total: number): PageMeta {
    return { page, limit, total, totalPages: Math.ceil(total / limit) };
  }
}
