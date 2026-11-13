import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PartnerAudience,
  PartnerBenefitModel,
  PartnerFinancialDirection,
  PartnerHistoryEventType,
  PartnerObligationStatus,
  PartnerOfferStatus,
  PartnerRedemptionChannel,
  PartnerRedemptionStatus,
  PartnerSettlementStatus,
  PartnerStatus,
  LedgerAccountType,
  LedgerNormalBalance,
  LedgerJournalStatus,
  OutboxStatus,
  PersonaType,
  RoleType,
  Prisma,
} from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuditAction, AuditEntity } from '../../platform/audit-logs/dto';
import { AuditLogsService } from '../../platform/audit-logs/audit-logs.service';
import { OutboxService } from '../notifications/services/outbox.service';
import { LedgerService } from '../../operations/ledger/ledger.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import {
  CreateOfferDto,
  CreatePartnerDto,
  RedemptionDto,
  ReverseRedemptionDto,
  SettlementCalculationDto,
  SettlementPaymentDto,
  SettlementReversalDto,
  TransitionPartnerDto,
  UpdateOfferDto,
  UpdatePartnerDto,
} from './dto/partner-management.dto';

type PartnerTransition = 'SUBMITTED' | 'APPROVED' | 'ACTIVATED' | 'SUSPENDED' | 'CLOSED';

@Injectable()
export class PartnerManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogsService,
    private readonly outbox: OutboxService,
    private readonly ledgerService: LedgerService,
  ) {}

  async listPartners(schoolId: string, search?: string) {
    return this.prisma.partners.findMany({
      where: {
        schoolId,
        ...(search
          ? {
              OR: [
                { businessName: { contains: search, mode: 'insensitive' } },
                { displayName: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { offers: true } } },
    });
  }

  async createPartner(dto: CreatePartnerDto, schoolId: string, user: AuthUserContext) {
    const duplicate = await this.prisma.partners.findFirst({
      where: { schoolId, businessName: { equals: dto.businessName.trim(), mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate)
      throw new ConflictException('A partner with this business identity already exists');
    const partner = await this.prisma.$transaction(async (tx) => {
      const created = await tx.partners.create({
        data: {
          schoolId,
          businessName: dto.businessName.trim(),
          businessType: dto.businessType.trim(),
          legalName: dto.legalName?.trim(),
          displayName: dto.displayName?.trim() ?? dto.businessName.trim(),
          partnerType: dto.businessType.trim(),
          primaryContactName: dto.primaryContactName?.trim(),
          contactEmail: dto.contactEmail?.trim(),
          contactPhone: dto.contactPhone?.trim(),
          description: dto.description?.trim(),
          address: dto.address?.trim(),
          website: dto.website?.trim(),
          status: PartnerStatus.PROSPECT,
          createdBy: user.sub,
          updatedBy: user.sub,
        },
      });
      await this.historyTx(
        tx,
        schoolId,
        created.id,
        PartnerHistoryEventType.CREATED,
        user.sub,
        'Partner created',
        undefined,
        created,
      );
      return created;
    });
    await this.audit.logUserAction(
      user.sub,
      schoolId,
      AuditAction.CREATE,
      AuditEntity.SECURITY,
      partner.id,
      undefined,
      { partnerId: partner.id },
    );
    return this.getPartner(partner.id, schoolId);
  }

  async linkPartnerAccount(
    partnerId: string,
    userId: string,
    schoolId: string,
    actor: AuthUserContext,
  ) {
    const partner = await this.requirePartner(partnerId, schoolId);
    const account = await this.prisma.users.findFirst({
      where: { id: userId, schoolId, isDeleted: false },
      include: { roles: { select: { name: true } } },
    });
    if (!account) throw new NotFoundException('Partner account user not found in this school');
    if (account.roles?.name !== RoleType.Partner)
      throw new BadRequestException('The linked user must have the Partner role');

    const conflictingLink = await this.prisma.partners.findFirst({
      where: { schoolId, userId, id: { not: partnerId }, status: { not: PartnerStatus.CLOSED } },
      select: { id: true },
    });
    if (conflictingLink)
      throw new ConflictException('This Partner user is already linked to another Partner');
    if (partner.userId && partner.userId !== userId)
      throw new ConflictException('This Partner already has a different linked user');

    const linked = await this.prisma.$transaction(async (tx) => {
      await tx.userPersonas.updateMany({
        where: { userId, schoolId, isPrimary: true },
        data: { isPrimary: false },
      });
      await tx.userPersonas.upsert({
        where: { userId_type_schoolId: { userId, type: PersonaType.Partner, schoolId } },
        update: { isPrimary: true },
        create: { userId, schoolId, type: PersonaType.Partner, isPrimary: true },
      });
      const updated = await tx.partners.update({
        where: { id: partnerId },
        data: { userId, updatedBy: actor.sub },
      });
      await this.historyTx(
        tx,
        schoolId,
        partnerId,
        PartnerHistoryEventType.UPDATED,
        actor.sub,
        'Partner self-service account linked',
        partner,
        updated,
      );
      return updated;
    });
    await this.audit.logUserAction(
      actor.sub,
      schoolId,
      AuditAction.UPDATE,
      AuditEntity.SECURITY,
      partnerId,
      undefined,
      { partnerId, linkedUserId: userId, action: 'partner_account_linked' },
    );
    return { id: linked.id, userId: linked.userId, status: linked.status };
  }

  async getPartner(id: string, schoolId: string) {
    const partner = await this.prisma.partners.findFirst({
      where: { id, schoolId },
      include: {
        offers: { orderBy: { createdAt: 'desc' } },
        _count: { select: { offers: true, history: true, documents: true } },
      },
    });
    if (!partner) throw new NotFoundException('Partner not found');
    return partner;
  }

  async updatePartner(id: string, dto: UpdatePartnerDto, schoolId: string, user: AuthUserContext) {
    const current = await this.requirePartner(id, schoolId);
    if (current.status === PartnerStatus.CLOSED || current.status === PartnerStatus.REJECTED)
      throw new ConflictException('This partner is read-only in its current state');
    const duplicate = await this.prisma.partners.findFirst({
      where: {
        schoolId,
        id: { not: id },
        businessName: { equals: dto.businessName.trim(), mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate)
      throw new ConflictException('A partner with this business identity already exists');
    const updated = await this.prisma.partners.update({
      where: { id },
      data: {
        businessName: dto.businessName.trim(),
        businessType: dto.businessType.trim(),
        legalName: dto.legalName?.trim(),
        displayName: dto.displayName?.trim(),
        primaryContactName: dto.primaryContactName?.trim(),
        contactEmail: dto.contactEmail?.trim(),
        contactPhone: dto.contactPhone?.trim(),
        description: dto.description?.trim(),
        address: dto.address?.trim(),
        website: dto.website?.trim(),
        updatedBy: user.sub,
      },
    });
    await this.history(
      id,
      schoolId,
      user,
      PartnerHistoryEventType.UPDATED,
      'Partner onboarding data updated',
      current,
      updated,
    );
    return updated;
  }

  async transitionPartner(
    id: string,
    action: PartnerTransition,
    dto: TransitionPartnerDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const current = await this.requirePartner(id, schoolId);
    const next: Record<PartnerTransition, PartnerStatus> = {
      SUBMITTED: PartnerStatus.PENDING_APPROVAL,
      APPROVED: PartnerStatus.ONBOARDING,
      ACTIVATED: PartnerStatus.ACTIVE,
      SUSPENDED: PartnerStatus.SUSPENDED,
      CLOSED: PartnerStatus.CLOSED,
    };
    const allowed: Record<PartnerTransition, PartnerStatus[]> = {
      SUBMITTED: [PartnerStatus.PROSPECT, PartnerStatus.ONBOARDING],
      APPROVED: [PartnerStatus.PENDING_APPROVAL],
      ACTIVATED: [PartnerStatus.ONBOARDING, PartnerStatus.ACTIVE],
      SUSPENDED: [PartnerStatus.ACTIVE],
      CLOSED: [PartnerStatus.CLOSING, PartnerStatus.SUSPENDED, PartnerStatus.ACTIVE],
    };
    if (!allowed[action].includes(current.status))
      throw new ConflictException(
        `Invalid partner transition from ${current.status} to ${next[action]}`,
      );
    if ((action === 'SUSPENDED' || action === 'CLOSED') && !dto.reason?.trim())
      throw new BadRequestException('A reason is required for this transition');
    const data: Prisma.PartnersUpdateInput = { status: next[action], updatedBy: user.sub };
    if (action === 'SUBMITTED') data.submittedAt = new Date();
    if (action === 'APPROVED') data.approvedAt = new Date();
    if (action === 'ACTIVATED') data.activatedAt = new Date();
    if (action === 'SUSPENDED') {
      data.suspendedAt = new Date();
      data.suspensionReason = dto.reason;
    }
    if (action === 'CLOSED') {
      data.closedAt = new Date();
      data.closureReason = dto.reason;
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.partners.update({ where: { id }, data });
      await this.historyTx(
        tx,
        schoolId,
        id,
        PartnerHistoryEventType[action === 'SUBMITTED' ? 'SUBMITTED' : action],
        user.sub,
        dto.reason ?? `Partner ${action.toLowerCase()}`,
        current,
        result,
      );
      return result;
    });
    await this.outbox.createEvent({
      aggregateType: 'Partner',
      aggregateId: id,
      eventType: `partner.${action.toLowerCase()}`,
      payload: { partnerId: id, status: updated.status },
      schoolId,
    });
    return updated;
  }

  async history(
    id: string,
    schoolId: string,
    user?: AuthUserContext,
    event?: PartnerHistoryEventType,
    summary?: string,
    before?: object,
    after?: object,
  ) {
    if (user && event) {
      await this.requirePartner(id, schoolId);
      await this.prisma.partnerHistory.create({
        data: {
          schoolId,
          partnerId: id,
          actorUserId: user.sub,
          eventType: event,
          summary: summary ?? event,
          beforeState: before as Prisma.InputJsonValue,
          afterState: after as Prisma.InputJsonValue,
        },
      });
      return;
    }
    await this.requirePartner(id, schoolId);
    return this.prisma.partnerHistory.findMany({
      where: { partnerId: id, schoolId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async documents(id: string, schoolId: string) {
    await this.requirePartner(id, schoolId);
    return this.prisma.partnerDocuments.findMany({
      where: { partnerId: id, schoolId },
      include: {
        upload: { select: { id: true, originalName: true, url: true, mimeType: true, size: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  async addDocument(
    id: string,
    body: { uploadId: string; documentType: string },
    schoolId: string,
    user: AuthUserContext,
  ) {
    await this.requirePartner(id, schoolId);
    const upload = await this.prisma.uploads.findFirst({
      where: { id: body.uploadId, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!upload) throw new BadRequestException('Upload does not belong to this school');
    const doc = await this.prisma.partnerDocuments.create({
      data: {
        schoolId,
        partnerId: id,
        uploadId: body.uploadId,
        documentType: body.documentType.trim(),
        createdBy: user.sub,
      },
    });
    await this.prisma.uploads.updateMany({
      where: { id: body.uploadId, schoolId, isDeleted: false },
      data: { relatedEntity: 'partners', relatedEntityId: id, accessLevel: 'Authorized' },
    });
    await this.history(
      id,
      schoolId,
      user,
      PartnerHistoryEventType.DOCUMENT_ADDED,
      'Partner document added',
    );
    return doc;
  }
  async removeDocument(id: string, documentId: string, schoolId: string, user: AuthUserContext) {
    const doc = await this.prisma.partnerDocuments.findFirst({
      where: { id: documentId, partnerId: id, schoolId },
    });
    if (!doc) throw new NotFoundException('Partner document not found');
    await this.prisma.partnerDocuments.delete({ where: { id: documentId } });
    await this.history(
      id,
      schoolId,
      user,
      PartnerHistoryEventType.DOCUMENT_REMOVED,
      'Partner document removed',
    );
    return { success: true };
  }

  async listOffers(partnerId: string, schoolId: string) {
    await this.requirePartner(partnerId, schoolId);
    return this.prisma.partnerOffers.findMany({
      where: { partnerId, schoolId },
      orderBy: { createdAt: 'desc' },
    });
  }
  async createOffer(
    partnerId: string,
    dto: CreateOfferDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const partner = await this.requirePartner(partnerId, schoolId);
    if (partner.status !== PartnerStatus.ONBOARDING && partner.status !== PartnerStatus.ACTIVE)
      throw new ConflictException('Partner is not accepting offers in its current state');
    this.validateBenefit(dto);
    if (new Date(dto.validUntil) < new Date(dto.validFrom))
      throw new BadRequestException('Offer validity dates are invalid');
    const offer = await this.prisma.partnerOffers.create({
      data: {
        schoolId,
        partnerId,
        title: dto.title.trim(),
        titleAr: dto.titleAr?.trim(),
        description: dto.description.trim(),
        benefitModel: dto.benefitModel,
        benefitValue: dto.benefitValue,
        financialDirection: dto.financialDirection,
        discountPercent:
          dto.benefitModel === PartnerBenefitModel.PERCENTAGE ? dto.benefitValue : undefined,
        discountAmount:
          dto.benefitModel === PartnerBenefitModel.FIXED_AMOUNT ? dto.benefitValue : undefined,
        validFrom: new Date(dto.validFrom),
        validUntil: new Date(dto.validUntil),
        maxRedemptions: dto.maxRedemptions,
        termsConditions: dto.termsConditions,
        createdBy: user.sub,
        status: PartnerOfferStatus.DRAFT,
      },
    });
    await this.history(
      partner.id,
      schoolId,
      user,
      PartnerHistoryEventType.OFFER_CREATED,
      'Partner offer created',
      undefined,
      offer,
    );
    return offer;
  }
  async getOffer(id: string, schoolId: string) {
    const offer = await this.prisma.partnerOffers.findFirst({
      where: { id, schoolId },
      include: { partner: true },
    });
    if (!offer) throw new NotFoundException('Partner offer not found');
    return offer;
  }
  async updateOffer(id: string, dto: UpdateOfferDto, schoolId: string, user: AuthUserContext) {
    const old = await this.getOffer(id, schoolId);
    if (old.status === PartnerOfferStatus.ACTIVE || old.status === PartnerOfferStatus.SUSPENDED)
      throw new ConflictException('Active offer terms are immutable');
    this.validateBenefit(dto);
    const offer = await this.prisma.partnerOffers.update({
      where: { id },
      data: {
        title: dto.title.trim(),
        titleAr: dto.titleAr?.trim(),
        description: dto.description.trim(),
        benefitModel: dto.benefitModel,
        benefitValue: dto.benefitValue,
        financialDirection: dto.financialDirection,
        discountPercent:
          dto.benefitModel === PartnerBenefitModel.PERCENTAGE ? dto.benefitValue : null,
        discountAmount:
          dto.benefitModel === PartnerBenefitModel.FIXED_AMOUNT ? dto.benefitValue : null,
        validFrom: new Date(dto.validFrom),
        validUntil: new Date(dto.validUntil),
        maxRedemptions: dto.maxRedemptions,
        termsConditions: dto.termsConditions,
        version: { increment: 1 },
      },
    });
    await this.history(
      old.partnerId,
      schoolId,
      user,
      PartnerHistoryEventType.OFFER_UPDATED,
      'Partner offer updated',
      old,
      offer,
    );
    return offer;
  }
  async transitionOffer(
    id: string,
    status: PartnerOfferStatus,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const old = await this.getOffer(id, schoolId);
    const allowed: Record<PartnerOfferStatus, PartnerOfferStatus[]> = {
      [PartnerOfferStatus.PENDING_APPROVAL]: [PartnerOfferStatus.DRAFT],
      [PartnerOfferStatus.APPROVED]: [PartnerOfferStatus.PENDING_APPROVAL],
      [PartnerOfferStatus.ACTIVE]: [PartnerOfferStatus.APPROVED],
      [PartnerOfferStatus.SUSPENDED]: [PartnerOfferStatus.ACTIVE],
      [PartnerOfferStatus.DRAFT]: [],
      [PartnerOfferStatus.EXPIRED]: [PartnerOfferStatus.ACTIVE],
      [PartnerOfferStatus.REJECTED]: [PartnerOfferStatus.PENDING_APPROVAL],
    };
    if (!allowed[status].includes(old.status))
      throw new ConflictException(`Invalid offer transition from ${old.status} to ${status}`);
    const offer = await this.prisma.partnerOffers.update({
      where: { id },
      data: {
        status,
        isActive: status === PartnerOfferStatus.ACTIVE,
        ...(status === PartnerOfferStatus.APPROVED
          ? { approvedAt: new Date(), approvedBy: user.sub }
          : {}),
        ...(status === PartnerOfferStatus.ACTIVE ? { activatedAt: new Date() } : {}),
        ...(status === PartnerOfferStatus.SUSPENDED ? { suspendedAt: new Date() } : {}),
      },
    });
    await this.history(
      old.partnerId,
      schoolId,
      user,
      status === PartnerOfferStatus.ACTIVE
        ? PartnerHistoryEventType.OFFER_ACTIVATED
        : PartnerHistoryEventType.OFFER_UPDATED,
      `Offer ${status.toLowerCase()}`,
      old,
      offer,
    );
    return offer;
  }
  async availableOffers(schoolId: string) {
    return this.prisma.partnerOffers.findMany({
      where: {
        schoolId,
        status: PartnerOfferStatus.ACTIVE,
        validFrom: { lte: new Date() },
        validUntil: { gte: new Date() },
        partner: { status: PartnerStatus.ACTIVE },
      },
      include: { partner: { select: { id: true, businessName: true, displayName: true } } },
      orderBy: { validUntil: 'asc' },
    });
  }

  async validateRedemption(
    id: string,
    dto: RedemptionDto,
    schoolId: string,
    user: AuthUserContext,
    expectedPartnerId?: string,
  ) {
    await this.validateRedemptionContext(id, dto, schoolId, user, this.prisma, expectedPartnerId);
    return { valid: true, offerId: id, audience: dto.audience, subjectId: dto.subjectId };
  }
  async redeem(
    id: string,
    dto: RedemptionDto,
    schoolId: string,
    user: AuthUserContext,
    expectedPartnerId?: string,
  ) {
    const requestHash = this.hash({
      offerId: id,
      audience: dto.audience,
      subjectId: dto.subjectId,
      channel: dto.channel ?? PartnerRedemptionChannel.WEB,
      grossAmount: dto.grossAmount ?? null,
    });
    const existing = await this.prisma.offerRedemptions.findFirst({
      where: { schoolId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      if (existing.requestHash !== requestHash)
        throw new ConflictException('Idempotency key was already used for a different request');
      return existing;
    }
    let result;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const existingInTransaction = await tx.offerRedemptions.findFirst({
          where: { schoolId, idempotencyKey: dto.idempotencyKey },
        });
        if (existingInTransaction) {
          if (existingInTransaction.requestHash !== requestHash)
            throw new ConflictException('Idempotency key was already used for a different request');
          return existingInTransaction;
        }
        await tx.$executeRaw(
          Prisma.sql`SELECT "_id" FROM "partner_offers" WHERE "_id" = CAST(${id} AS uuid) AND "schoolId" = CAST(${schoolId} AS uuid) FOR UPDATE`,
        );
        const offer = await tx.partnerOffers.findFirst({
          where: { id, schoolId },
          include: { partner: true },
        });
        if (!offer) throw new NotFoundException('Partner offer not found');
        await this.validateRedemptionContext(id, dto, schoolId, user, tx, expectedPartnerId);
        const count = await tx.offerRedemptions.count({
          where: { offerId: id, schoolId, status: PartnerRedemptionStatus.CONFIRMED },
        });
        if (offer.maxRedemptions !== null && count >= offer.maxRedemptions)
          throw new ConflictException('Offer redemption limit has been reached');
        const currency =
          offer.financialDirection === PartnerFinancialDirection.NONE
            ? null
            : await resolveSchoolCurrency(tx, schoolId);
        const amount = this.calculateAmount(
          offer.benefitModel,
          offer.benefitValue,
          dto.grossAmount,
        );
        const redemption = await tx.offerRedemptions.create({
          data: {
            schoolId,
            offerId: id,
            partnerId: offer.partnerId,
            studentId: dto.audience === PartnerAudience.STUDENT ? dto.subjectId : null,
            audience: dto.audience,
            subjectId: dto.subjectId,
            actorUserId: user.sub,
            status: PartnerRedemptionStatus.CONFIRMED,
            channel: dto.channel ?? PartnerRedemptionChannel.WEB,
            offerVersion: offer.version,
            benefitSnapshot: {
              benefitModel: offer.benefitModel,
              benefitValue: offer.benefitValue?.toString() ?? null,
              financialDirection: offer.financialDirection,
              grossAmount: dto.grossAmount ?? null,
              amount: amount.toString(),
            },
            currency,
            idempotencyKey: dto.idempotencyKey,
            requestHash,
            notes: dto.notes,
          },
        });
        if (offer.financialDirection !== PartnerFinancialDirection.NONE)
          await tx.partnerFinancialObligations.create({
            data: {
              schoolId,
              partnerId: offer.partnerId,
              offerId: offer.id,
              redemptionId: redemption.id,
              direction: offer.financialDirection,
              amount,
              currency: currency!,
              calculationSnapshot: {
                offerVersion: offer.version,
                benefitModel: offer.benefitModel,
                amount: amount.toString(),
              },
              createdBy: user.sub,
            },
          });
        await this.historyTx(
          tx,
          schoolId,
          offer.partnerId,
          PartnerHistoryEventType.REDEMPTION_CONFIRMED,
          user.sub,
          'Partner redemption confirmed',
          undefined,
          redemption,
          'OfferRedemption',
          redemption.id,
        );
        await this.outboxTx(tx, schoolId, redemption.id, 'partner.redemption.confirmed', {
          redemptionId: redemption.id,
          partnerId: offer.partnerId,
        });
        return redemption;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        const existingAfterConflict = await this.prisma.offerRedemptions.findFirst({
          where: { schoolId, idempotencyKey: dto.idempotencyKey },
        });
        if (existingAfterConflict?.requestHash === requestHash) return existingAfterConflict;
        if (existingAfterConflict)
          throw new ConflictException('Idempotency key was already used for a different request');
      }
      throw error;
    }
    return result;
  }

  async listRedemptions(schoolId: string) {
    return this.prisma.offerRedemptions.findMany({
      where: { schoolId },
      orderBy: { redeemedAt: 'desc' },
      include: { offer: true },
    });
  }
  async getRedemption(id: string, schoolId: string) {
    const row = await this.prisma.offerRedemptions.findFirst({
      where: { id, schoolId },
      include: { offer: true },
    });
    if (!row) throw new NotFoundException('Redemption not found');
    return row;
  }
  async reverseRedemption(
    id: string,
    dto: ReverseRedemptionDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const row = await this.getRedemption(id, schoolId);
    if (row.status === PartnerRedemptionStatus.REVERSED)
      throw new ConflictException('Redemption is already reversed');
    const updated = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.offerRedemptions.updateMany({
        where: { id, schoolId, status: PartnerRedemptionStatus.CONFIRMED },
        data: {
          status: PartnerRedemptionStatus.REVERSED,
          reversedAt: new Date(),
          reversalReason: dto.reason,
        },
      });
      if (changed.count !== 1) throw new ConflictException('Redemption was changed concurrently');
      await tx.partnerFinancialObligations.updateMany({
        where: { redemptionId: id, schoolId, status: PartnerObligationStatus.OPEN },
        data: { status: PartnerObligationStatus.REVERSED },
      });
      const changedRedemption = await tx.offerRedemptions.findUniqueOrThrow({ where: { id } });
      await this.historyTx(
        tx,
        schoolId,
        row.partnerId,
        PartnerHistoryEventType.REDEMPTION_REVERSED,
        user.sub,
        dto.reason,
        row,
        changedRedemption,
        'OfferRedemption',
        id,
      );
      await this.outboxTx(tx, schoolId, id, 'partner.redemption.reversed', {
        redemptionId: id,
        partnerId: row.partnerId,
      });
      return changedRedemption;
    });
    return updated;
  }

  async listSettlements(schoolId: string) {
    return this.prisma.partnerSettlements.findMany({
      where: { schoolId },
      include: { partner: true, lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }
  async calculateSettlement(
    dto: SettlementCalculationDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const partner = await this.requirePartner(dto.partnerId, schoolId);
    const start = new Date(dto.periodStart);
    // The API accepts date-only values. Treat the end date as inclusive so
    // obligations created later on that calendar day are included.
    const end = new Date(`${dto.periodEnd}T23:59:59.999Z`);
    if (end < start) throw new BadRequestException('Settlement period is invalid');
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const obligations = await this.prisma.partnerFinancialObligations.findMany({
      where: {
        schoolId,
        partnerId: partner.id,
        direction: dto.direction,
        status: PartnerObligationStatus.OPEN,
        createdAt: { gte: start, lte: end },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!obligations.length)
      throw new ConflictException('No open obligations exist for this settlement period');
    const total = obligations.reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
    let settlement;
    try {
      settlement = await this.prisma.$transaction(async (tx) => {
        const created = await tx.partnerSettlements.create({
          data: {
            schoolId,
            partnerId: partner.id,
            periodStart: start,
            periodEnd: end,
            direction: dto.direction,
            status: PartnerSettlementStatus.CALCULATED,
            currency,
            totalAmount: total,
            createdBy: user.sub,
            lines: {
              create: obligations.map((item) => ({
                obligation: { connect: { id: item.id } },
                amount: item.amount,
                currency,
                snapshot: item.calculationSnapshot as Prisma.InputJsonValue,
              })),
            },
          },
          include: { lines: true },
        });
        await tx.partnerFinancialObligations.updateMany({
          where: { id: { in: obligations.map((x) => x.id) } },
          data: { status: PartnerObligationStatus.SETTLED },
        });
        return created;
      });
    } catch (error) {
      if (this.isUniqueConflict(error))
        throw new ConflictException(
          'A settlement already exists for this partner, period, and direction',
        );
      throw error;
    }
    await this.history(
      partner.id,
      schoolId,
      user,
      PartnerHistoryEventType.SETTLEMENT_CALCULATED,
      'Partner settlement calculated',
      undefined,
      settlement,
    );
    return settlement;
  }
  async getSettlement(id: string, schoolId: string) {
    const row = await this.prisma.partnerSettlements.findFirst({
      where: { id, schoolId },
      include: { partner: true, lines: { include: { obligation: true } } },
    });
    if (!row) throw new NotFoundException('Settlement not found');
    return row;
  }
  async approveSettlement(id: string, schoolId: string, user: AuthUserContext) {
    const row = await this.getSettlement(id, schoolId);
    if (row.status !== 'CALCULATED' && row.status !== 'PENDING_APPROVAL')
      throw new ConflictException('Settlement is not awaiting approval');
    const updated = await this.prisma.partnerSettlements.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy: user.sub, approvedAt: new Date() },
    });
    await this.history(
      row.partnerId,
      schoolId,
      user,
      PartnerHistoryEventType.SETTLEMENT_APPROVED,
      'Partner settlement approved',
      row,
      updated,
    );
    return updated;
  }
  async paySettlement(
    id: string,
    dto: SettlementPaymentDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "_id" AS id
        FROM "partner_settlements"
        WHERE "_id" = ${id}::uuid AND "schoolId" = ${schoolId}::uuid
        FOR UPDATE
      `);
      if (!locked.length) throw new NotFoundException('Settlement not found');

      const row = await tx.partnerSettlements.findFirst({
        where: { id, schoolId },
        include: { lines: true },
      });
      if (!row) throw new NotFoundException('Settlement not found');

      const sourceType = 'PartnerSettlement';
      const sourceEventType = 'PAID';
      const sourceIdempotencyKey = `partner-settlement-payment:${row.id}`;

      if (row.status === PartnerSettlementStatus.PAID) {
        if (row.paymentReference !== dto.paymentReference) {
          throw new ConflictException('Settlement is already paid');
        }
        const journal = await this.getSettlementPaymentJournal(
          tx,
          schoolId,
          row.id,
          sourceType,
          sourceEventType,
        );
        return { settlement: row, journal };
      }

      if (row.status !== PartnerSettlementStatus.APPROVED) {
        throw new ConflictException('Settlement must be approved before payment');
      }
      if (
        row.direction !== PartnerFinancialDirection.SCHOOL_TO_PARTNER &&
        row.direction !== PartnerFinancialDirection.PARTNER_TO_SCHOOL
      ) {
        throw new ConflictException('Settlement direction is not payable');
      }

      const amount = new Prisma.Decimal(row.totalAmount);
      if (!amount.gt(0) || amount.decimalPlaces() > 2) {
        throw new ConflictException('Settlement amount is invalid for ledger posting');
      }

      const schoolCurrency = await resolveSchoolCurrency(tx, schoolId);
      const currency = assertCurrencyMatches(schoolCurrency, row.currency);
      const accounts = await this.resolvePartnerSettlementAccounts(tx, schoolId, row.direction);
      const debitAccount =
        row.direction === PartnerFinancialDirection.SCHOOL_TO_PARTNER
          ? accounts.liabilityOrReceivable
          : accounts.paymentAccount;
      const creditAccount =
        row.direction === PartnerFinancialDirection.SCHOOL_TO_PARTNER
          ? accounts.paymentAccount
          : accounts.liabilityOrReceivable;

      const journal = await this.ledgerService.createJournal(
        {
          schoolId,
          journalDate: new Date(),
          sourceType,
          sourceId: row.id,
          sourceEventType,
          description: `Partner settlement payment ${row.id}`,
          currency,
          sourceIdempotencyKey,
          createdBy: user.sub,
          lines: [
            {
              accountId: debitAccount.id,
              direction: 'DEBIT',
              amount: amount.toNumber(),
              memo: `Partner payable settlement ${row.id}`,
              dimensionMeta: { partnerId: row.partnerId, settlementId: row.id },
            },
            {
              accountId: creditAccount.id,
              direction: 'CREDIT',
              amount: amount.toNumber(),
              memo: `Settlement payment ${row.id}`,
              dimensionMeta: { partnerId: row.partnerId, settlementId: row.id },
            },
          ],
        },
        tx,
      );
      await this.assertSettlementPaymentJournal(tx, journal.id, schoolId, row.id, currency, amount);

      const paidAt = new Date();
      const updated = await tx.partnerSettlements.updateMany({
        where: { id: row.id, schoolId, status: PartnerSettlementStatus.APPROVED },
        data: {
          status: PartnerSettlementStatus.PAID,
          paymentReference: dto.paymentReference,
          paidBy: user.sub,
          paidAt,
          failureReason: null,
        },
      });
      if (updated.count !== 1) throw new ConflictException('Settlement payment state changed');

      const settlement = await tx.partnerSettlements.findFirstOrThrow({
        where: { id: row.id, schoolId },
        include: { lines: true },
      });
      await this.historyTx(
        tx,
        schoolId,
        row.partnerId,
        PartnerHistoryEventType.SETTLEMENT_PAID,
        user.sub,
        'Partner settlement paid through the Ledger',
        row,
        settlement,
        'PartnerSettlement',
        row.id,
      );
      await tx.auditLogs.create({
        data: {
          userId: user.sub,
          action: AuditAction.UPDATE,
          category: AuditEntity.SECURITY,
          resourceType: 'PARTNER_SETTLEMENT',
          resourceId: row.id,
          details: {
            oldValues: { status: row.status },
            newValues: {
              status: settlement.status,
              paymentReference: dto.paymentReference,
              journalId: journal.id,
              currency,
              amount: amount.toString(),
            },
            metadata: { schoolId, partnerId: row.partnerId, event: 'settlement_paid' },
          },
          severity: 'info',
        },
      });
      await this.outboxTx(tx, schoolId, row.id, 'partner.settlement.paid', {
        settlementId: row.id,
        partnerId: row.partnerId,
        journalId: journal.id,
        amount: amount.toString(),
        currency,
      });

      return { settlement, journal };
    });

    return {
      ...payment.settlement,
      ledgerJournalId: payment.journal.id,
    };
  }
  async reverseSettlement(
    id: string,
    dto: SettlementReversalDto,
    schoolId: string,
    user: AuthUserContext,
  ) {
    if (!dto.reason?.trim())
      throw new BadRequestException('Settlement reversal reason is required');
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "_id" AS id FROM "partner_settlements"
        WHERE "_id" = ${id}::uuid AND "schoolId" = ${schoolId}::uuid
        FOR UPDATE
      `);
      if (!locked.length) throw new NotFoundException('Settlement not found');
      const row = await tx.partnerSettlements.findFirst({
        where: { id, schoolId },
        include: { lines: true },
      });
      if (!row) throw new NotFoundException('Settlement not found');
      const reversalSourceType = 'PartnerSettlement';
      const reversalEvent = 'REVERSED';
      const reversalKey = `partner-settlement-reversal:${row.id}`;
      if (row.status === PartnerSettlementStatus.REVERSED) {
        const existing = await tx.ledgerJournal.findFirst({
          where: {
            schoolId,
            sourceType: reversalSourceType,
            sourceId: row.id,
            sourceEventType: reversalEvent,
          },
          select: { id: true },
        });
        if (!existing)
          throw new ConflictException('Settlement is reversed but its reversal journal is missing');
        return { settlement: row, journal: existing };
      }
      if (row.status !== PartnerSettlementStatus.PAID) {
        throw new ConflictException('Only paid settlements can be reversed');
      }
      const original = await tx.ledgerJournal.findFirst({
        where: {
          schoolId,
          sourceType: 'PartnerSettlement',
          sourceId: row.id,
          sourceEventType: 'PAID',
        },
        select: { id: true },
      });
      if (!original) throw new ConflictException('Paid settlement journal not found');
      const journal = await this.ledgerService.reverseJournal(
        original.id,
        dto.reason,
        user.sub,
        tx,
        {
          sourceType: reversalSourceType,
          sourceId: row.id,
          sourceEventType: reversalEvent,
          sourceIdempotencyKey: reversalKey,
          description: `Partner settlement reversal ${row.id}`,
        },
      );
      const updated = await tx.partnerSettlements.updateMany({
        where: { id: row.id, schoolId, status: PartnerSettlementStatus.PAID },
        data: { status: PartnerSettlementStatus.REVERSED, failureReason: dto.reason.trim() },
      });
      if (updated.count !== 1)
        throw new ConflictException('Settlement state changed during reversal');
      const settlement = await tx.partnerSettlements.findFirstOrThrow({
        where: { id: row.id, schoolId },
      });
      await tx.partnerFinancialObligations.updateMany({
        where: { id: { in: row.lines.map((x) => x.obligationId) }, schoolId },
        data: { status: PartnerObligationStatus.OPEN },
      });
      await this.historyTx(
        tx,
        schoolId,
        row.partnerId,
        PartnerHistoryEventType.SETTLEMENT_REVERSED,
        user.sub,
        'Partner settlement payment reversed',
        row,
        settlement,
        'PartnerSettlement',
        row.id,
      );
      await tx.auditLogs.create({
        data: {
          userId: user.sub,
          action: AuditAction.UPDATE,
          category: AuditEntity.SECURITY,
          resourceType: 'PARTNER_SETTLEMENT',
          resourceId: row.id,
          details: {
            oldValues: { status: row.status },
            newValues: { status: settlement.status, journalId: journal.id, reason: dto.reason },
          },
          severity: 'warning',
        },
      });
      await this.outboxTx(tx, schoolId, row.id, 'partner.settlement.reversed', {
        settlementId: row.id,
        partnerId: row.partnerId,
        journalId: journal.id,
        reason: dto.reason,
      });
      return { settlement, journal };
    });
  }

  private async resolvePartnerSettlementAccounts(
    tx: Prisma.TransactionClient,
    schoolId: string,
    direction: PartnerFinancialDirection,
  ) {
    const mappingKeys =
      direction === PartnerFinancialDirection.SCHOOL_TO_PARTNER
        ? ['PARTNER_PAYABLE', 'PARTNER_PAYMENT']
        : ['PARTNER_RECEIVABLE', 'PARTNER_SETTLEMENT_RECEIPT'];
    const mappings = await tx.financeAccountMappings.findMany({
      where: { schoolId, mappingKey: { in: mappingKeys }, isActive: true },
      include: { account: true },
    });
    const mapped = new Map(mappings.map((item) => [item.mappingKey, item.account]));
    if (direction === PartnerFinancialDirection.SCHOOL_TO_PARTNER) {
      const settings = await tx.schoolSettings.findUnique({
        where: { schoolId },
        select: {
          partnerSettlementPayableAccountCode: true,
          partnerSettlementPaymentAccountCode: true,
        },
      });
      const legacyCodes = [
        settings?.partnerSettlementPayableAccountCode?.trim(),
        settings?.partnerSettlementPaymentAccountCode?.trim(),
      ];
      const legacy = legacyCodes.every(Boolean)
        ? await tx.ledgerAccount.findMany({
            where: { schoolId, code: { in: legacyCodes as string[] }, isActive: true },
          })
        : [];
      if (!mapped.has('PARTNER_PAYABLE'))
        mapped.set('PARTNER_PAYABLE', legacy.find((a) => a.code === legacyCodes[0]) as never);
      if (!mapped.has('PARTNER_PAYMENT'))
        mapped.set('PARTNER_PAYMENT', legacy.find((a) => a.code === legacyCodes[1]) as never);
    }
    const liabilityOrReceivable = mapped.get(mappingKeys[0]);
    const paymentAccount = mapped.get(mappingKeys[1]);
    const validLiability =
      direction === PartnerFinancialDirection.SCHOOL_TO_PARTNER
        ? liabilityOrReceivable?.type === LedgerAccountType.LIABILITY &&
          liabilityOrReceivable.normalBalance === LedgerNormalBalance.CREDIT
        : liabilityOrReceivable?.type === LedgerAccountType.RECEIVABLE &&
          liabilityOrReceivable.normalBalance === LedgerNormalBalance.DEBIT;
    const validPayment =
      paymentAccount &&
      (paymentAccount.type === LedgerAccountType.ASSET ||
        paymentAccount.type === LedgerAccountType.CLEARING) &&
      paymentAccount.normalBalance === LedgerNormalBalance.DEBIT;
    if (
      !liabilityOrReceivable?.isActive ||
      !paymentAccount?.isActive ||
      !validLiability ||
      !validPayment ||
      liabilityOrReceivable.id === paymentAccount.id
    ) {
      throw new ConflictException({
        code: 'PARTNER_SETTLEMENT_LEDGER_NOT_CONFIGURED',
        message: 'Partner settlement Ledger accounts are missing or have invalid types',
      });
    }
    return { liabilityOrReceivable, paymentAccount };
  }

  private async getSettlementPaymentJournal(
    tx: Prisma.TransactionClient,
    schoolId: string,
    settlementId: string,
    sourceType: string,
    sourceEventType: string,
  ) {
    const row = await tx.partnerSettlements.findFirst({
      where: { id: settlementId, schoolId },
      select: { totalAmount: true, currency: true },
    });
    if (!row) throw new NotFoundException('Settlement not found');
    const journal = await tx.ledgerJournal.findFirst({
      where: { schoolId, sourceType, sourceId: settlementId, sourceEventType },
      select: { id: true },
    });
    if (!journal) {
      throw new ConflictException('Settlement is marked PAID but its Ledger journal is missing');
    }
    await this.assertSettlementPaymentJournal(
      tx,
      journal.id,
      schoolId,
      settlementId,
      row.currency,
      new Prisma.Decimal(row.totalAmount),
    );
    return journal;
  }

  private async assertSettlementPaymentJournal(
    tx: Prisma.TransactionClient,
    journalId: string,
    schoolId: string,
    settlementId: string,
    currency: string,
    amount: Prisma.Decimal,
  ) {
    const journal = await tx.ledgerJournal.findFirst({
      where: {
        id: journalId,
        schoolId,
        sourceType: 'PartnerSettlement',
        sourceId: settlementId,
        sourceEventType: 'PAID',
      },
      include: { postings: { orderBy: { lineNo: 'asc' } } },
    });
    if (!journal || journal.status !== LedgerJournalStatus.POSTED) {
      throw new ConflictException('Partner settlement Ledger journal is not posted');
    }

    const expectedAmount = new Prisma.Decimal(amount);
    const totalDebit = new Prisma.Decimal(journal.totalDebit);
    const totalCredit = new Prisma.Decimal(journal.totalCredit);
    const debitLines = journal.postings.filter((line) => line.direction === 'DEBIT');
    const creditLines = journal.postings.filter((line) => line.direction === 'CREDIT');
    const debitSum = debitLines.reduce((sum, line) => sum.plus(line.amount), new Prisma.Decimal(0));
    const creditSum = creditLines.reduce(
      (sum, line) => sum.plus(line.amount),
      new Prisma.Decimal(0),
    );
    if (
      journal.currency !== currency ||
      journal.postings.some((line) => line.schoolId !== schoolId || line.currency !== currency) ||
      journal.postings.length !== 2 ||
      debitLines.length !== 1 ||
      creditLines.length !== 1 ||
      !totalDebit.eq(totalCredit) ||
      !totalDebit.eq(expectedAmount) ||
      !debitSum.eq(expectedAmount) ||
      !creditSum.eq(expectedAmount)
    ) {
      throw new ConflictException('Partner settlement Ledger journal is invalid or unbalanced');
    }
  }

  private async requirePartner(id: string, schoolId: string) {
    const row = await this.prisma.partners.findFirst({ where: { id, schoolId } });
    if (!row) throw new NotFoundException('Partner not found');
    return row;
  }
  private validateBenefit(dto: CreateOfferDto) {
    if (dto.benefitModel === PartnerBenefitModel.NON_MONETARY && dto.benefitValue !== undefined)
      throw new BadRequestException('Non-monetary offers cannot define a numeric benefit');
    if (
      dto.benefitModel !== PartnerBenefitModel.NON_MONETARY &&
      (dto.benefitValue === undefined || dto.benefitValue <= 0)
    )
      throw new BadRequestException('A positive benefit value is required');
    if (dto.benefitModel === PartnerBenefitModel.PERCENTAGE && dto.benefitValue! > 100)
      throw new BadRequestException('Percentage benefit cannot exceed 100');
    if (
      dto.financialDirection === PartnerFinancialDirection.NONE &&
      dto.benefitModel === PartnerBenefitModel.FIXED_AMOUNT
    )
      throw new BadRequestException(
        'Fixed financial benefits require an explicit financial direction',
      );
  }
  private calculateAmount(
    model: PartnerBenefitModel,
    value: Prisma.Decimal | null,
    gross?: number,
  ) {
    const v = value ?? new Prisma.Decimal(0);
    if (model === PartnerBenefitModel.FIXED_AMOUNT) return v;
    if (model === PartnerBenefitModel.PERCENTAGE) {
      if (gross === undefined)
        throw new BadRequestException(
          'Gross amount is required for percentage financial calculation',
        );
      return new Prisma.Decimal(gross).mul(v).div(100);
    }
    return new Prisma.Decimal(0);
  }
  private hash(value: unknown) {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
  }
  private async validateRedemptionContext(
    id: string,
    dto: RedemptionDto,
    schoolId: string,
    user: AuthUserContext,
    client: PrismaService | Prisma.TransactionClient = this.prisma,
    expectedPartnerId?: string,
  ) {
    const offer = await client.partnerOffers.findFirst({
      where: { id, schoolId },
      include: { partner: true },
    });
    if (!offer) throw new NotFoundException('Partner offer not found');
    if (expectedPartnerId && offer.partnerId !== expectedPartnerId)
      throw new NotFoundException('Partner offer not found');
    if (offer.status !== PartnerOfferStatus.ACTIVE || offer.partner.status !== PartnerStatus.ACTIVE)
      throw new ConflictException('Offer or partner is not active');
    const now = new Date();
    if (offer.validFrom > now || offer.validUntil < now)
      throw new ConflictException('Offer is outside its validity period');
    if (dto.audience === PartnerAudience.STUDENT) {
      const student = await client.students.findFirst({
        where: { id: dto.subjectId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!student) throw new BadRequestException('Student does not belong to this school');
    } else {
      const subject = await client.users.findFirst({
        where: { id: dto.subjectId, schoolId },
        select: { id: true },
      });
      if (!subject)
        throw new BadRequestException('Eligible subject does not belong to this school');
      if (dto.audience === PartnerAudience.PARENT) {
        const link = await client.parentStudents.findFirst({
          where: { parentId: dto.subjectId, schoolId },
          select: { id: true },
        });
        if (!link) throw new ForbiddenException('Parent is not linked to a student in this school');
      }
    }
    return offer;
  }
  private async historyTx(
    tx: Prisma.TransactionClient,
    schoolId: string,
    partnerId: string,
    eventType: PartnerHistoryEventType,
    actorUserId: string,
    summary: string,
    before?: object,
    after?: object,
    relatedEntityType?: string,
    relatedEntityId?: string,
  ) {
    await tx.partnerHistory.create({
      data: {
        schoolId,
        partnerId,
        eventType,
        actorUserId,
        relatedEntityType,
        relatedEntityId,
        summary,
        beforeState: before as Prisma.InputJsonValue,
        afterState: after as Prisma.InputJsonValue,
      },
    });
  }

  private async outboxTx(
    tx: Prisma.TransactionClient,
    schoolId: string,
    aggregateId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    await tx.outboxEvents.create({
      data: {
        aggregateType: 'Partner',
        aggregateId,
        eventType,
        payload: payload as Prisma.InputJsonValue,
        status: OutboxStatus.Pending,
        schoolId,
      },
    });
  }

  private isUniqueConflict(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
}
