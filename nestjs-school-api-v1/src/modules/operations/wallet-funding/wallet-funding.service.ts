import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import {
  GatewayProvider,
  GatewayTransactionStatus,
  GatewayWebhookLogs,
  WalletGatewayTransactions,
  Prisma,
  WalletTopUpIntentStatus,
  WalletTopUpIntents,
  GatewayWebhookStatus,
  PaymentMethod,
} from '@prisma/client';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../common/finance/school-currency';
import { WalletService } from '../wallet/wallet.service';
import { CreateWalletTopUpIntentDto } from './dto';
import {
  WalletTopUpIntentEntity,
  ParentWalletSummaryEntity,
  WalletTopUpPaymentEntity,
  WalletTopUpWebhookResponseEntity,
  WalletFundingGatewayTransactionPageEntity,
  WalletFundingReconciliationSummaryEntity,
  WalletFundingTopUpIntentPageEntity,
  WalletFundingWebhookLogPageEntity,
  WalletGatewayTransactionAdminEntity,
  WalletWebhookLogAdminEntity,
} from './entities';
import {
  AdminListWalletGatewayTransactionsQueryDto,
  AdminListWalletTopUpIntentsQueryDto,
  AdminListWalletWebhookLogsQueryDto,
} from './dto';
import { PaymobService } from './providers';

type WalletTopUpIntentRecord = WalletTopUpIntents;

@Injectable()
export class WalletFundingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymobService: PaymobService,
    private readonly walletService: WalletService,
    private readonly configService: ConfigService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}

  private runSystem<T>(callback: () => Promise<T>, reason: string): Promise<T> {
    return this.tenantContext ? this.tenantContext.runAsSystem(callback, reason) : callback();
  }

  async getParentWalletSummary(
    schoolId: string,
    parentUserId: string,
    studentId: string,
  ): Promise<ParentWalletSummaryEntity> {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: { id: true, studentCode: true },
    });
    if (!student) throw new NotFoundException('Student not found in current school');

    const parentLink = await this.prisma.parentStudents.findFirst({
      where: { parentId: parentUserId, studentId, schoolId },
      select: { id: true },
    });
    if (!parentLink) throw new ForbiddenException('Parent is not linked to this student');

    const [wallet, currency] = await Promise.all([
      this.prisma.studentWallets.findFirst({
        where: { schoolId, studentId },
        select: { id: true, balance: true },
      }),
      resolveSchoolCurrency(this.prisma, schoolId),
    ]);
    const totalTransactions = wallet
      ? await this.prisma.walletTransactions.count({ where: { schoolId, walletId: wallet.id } })
      : 0;

    return {
      studentId,
      studentCode: student.studentCode,
      currency,
      balance: wallet?.balance?.toFixed(2) ?? '0.00',
      totalTransactions,
    };
  }

  async createTopUpIntent(
    schoolId: string,
    parentUserId: string,
    dto: CreateWalletTopUpIntentDto,
  ): Promise<WalletTopUpIntentEntity> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: dto.studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        schoolId: true,
        studentCode: true,
      },
    });

    if (!student || student.schoolId !== schoolId) {
      throw new NotFoundException('Student not found in current school');
    }

    const parentLink = await this.prisma.parentStudents.findFirst({
      where: {
        parentId: parentUserId,
        studentId: dto.studentId,
        schoolId,
      },
      select: {
        id: true,
      },
    });

    if (!parentLink) {
      throw new ForbiddenException('Parent is not linked to this student');
    }

    const schoolCurrency = await resolveSchoolCurrency(this.prisma, schoolId);
    const normalizedCurrency = assertCurrencyMatches(schoolCurrency, dto.currency);
    const explicitIdempotencyKey = dto.idempotencyKey?.trim() || null;
    const effectiveIdempotencyKey = this.resolveIdempotencyKey({
      schoolId,
      parentUserId,
      studentId: dto.studentId,
      amount: dto.amount,
      currency: normalizedCurrency,
      idempotencyKey: dto.idempotencyKey,
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
      const existing = await tx.walletTopUpIntents.findFirst({
        where: {
          schoolId,
          idempotencyKey: effectiveIdempotencyKey,
        },
      });

      if (existing) {
        if (existing.parentUserId !== parentUserId || existing.studentId !== dto.studentId ||
          !new Prisma.Decimal(existing.amount).eq(dto.amount) || existing.currency !== normalizedCurrency) {
          throw new ConflictException('Top-up key was reused with different details');
        }
        // An explicit key is idempotent forever. A default key only
        // dedupes an active, unexpired intent — after it confirms,
        // fails, cancels or expires, a second legitimate top-up of the
        // same amount must create a fresh intent.
        if (explicitIdempotencyKey || this.isReusableTopUpIntent(existing)) {
          return this.toEntity(existing, student.studentCode);
        }
      }

        const created = await tx.walletTopUpIntents.create({
          data: {
            schoolId,
            studentId: dto.studentId,
            parentUserId,
            amount: new Prisma.Decimal(dto.amount),
            currency: normalizedCurrency,
            status: WalletTopUpIntentStatus.Pending,
            idempotencyKey: existing
              ? `${effectiveIdempotencyKey}:${randomUUID()}`
              : effectiveIdempotencyKey,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        return this.toEntity(created, student.studentCode);
      });
    } catch (error: any) {
      if (!this.isUniqueConstraintError(error)) throw error;
      const retry = await this.prisma.walletTopUpIntents.findFirst({ where: { schoolId, idempotencyKey: effectiveIdempotencyKey } });
      if (!retry) throw error;
      if (retry.parentUserId !== parentUserId || retry.studentId !== dto.studentId ||
        !new Prisma.Decimal(retry.amount).eq(dto.amount) || retry.currency !== normalizedCurrency) {
        throw new ConflictException('Top-up key was reused with different details');
      }
      if (explicitIdempotencyKey || this.isReusableTopUpIntent(retry)) {
        return this.toEntity(retry, student.studentCode);
      }
      const created = await this.prisma.walletTopUpIntents.create({
        data: {
          schoolId,
          studentId: dto.studentId,
          parentUserId,
          amount: new Prisma.Decimal(dto.amount),
          currency: normalizedCurrency,
          status: WalletTopUpIntentStatus.Pending,
          idempotencyKey: `${effectiveIdempotencyKey}:${randomUUID()}`,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
      return this.toEntity(created, student.studentCode);
    }
  }

  async listTopUpIntents(schoolId: string, parentUserId: string): Promise<WalletTopUpIntentEntity[]> {
    const studentIds = await this.getParentStudentIds(parentUserId, schoolId);

    if (studentIds.length === 0) {
      return [];
    }

    const intents = await this.prisma.walletTopUpIntents.findMany({
      where: {
        schoolId,
        studentId: { in: studentIds },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    const students = await this.prisma.students.findMany({
      where: { id: { in: studentIds }, schoolId, isDeleted: false },
      select: { id: true, studentCode: true },
    });
    const studentCodes = new Map(students.map((student) => [student.id, student.studentCode]));
    return intents.map((intent) => this.toEntity(intent, studentCodes.get(intent.studentId)));
  }

  async getTopUpIntent(
    schoolId: string,
    parentUserId: string,
    intentId: string,
  ): Promise<WalletTopUpIntentEntity> {
    const intent = await this.prisma.walletTopUpIntents.findFirst({
      where: {
        id: intentId,
        schoolId,
      },
    });

    if (!intent) {
      throw new NotFoundException('Wallet top-up intent not found');
    }

    await this.assertParentHasAccess(parentUserId, schoolId, intent.studentId);

    const student = await this.prisma.students.findFirst({
      where: { id: intent.studentId, schoolId, isDeleted: false },
      select: { studentCode: true },
    });
    return this.toEntity(intent, student?.studentCode);
  }

  async adminListTopUpIntents(
    schoolId: string,
    query: AdminListWalletTopUpIntentsQueryDto,
  ): Promise<WalletFundingTopUpIntentPageEntity> {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit ?? 10)));
    const where = this.buildAdminTopUpIntentWhere(schoolId, query);

    const [items, total] = await Promise.all([
      this.prisma.walletTopUpIntents.findMany({
        where,
        include: { students: { select: { studentCode: true, users: { select: { fullName: true, nameAr: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.walletTopUpIntents.count({ where }),
    ]);

    return {
      items: items.map((intent) => ({
        ...this.toEntity(intent, intent.students?.studentCode),
        studentName: intent.students?.users?.nameAr || intent.students?.users?.fullName || null,
        providerPaymentKey: null,
        checkoutUrl: null,
        idempotencyKey: null,
        reviewNote: typeof (intent.metadata as any)?.schoolReview?.note === 'string' ? (intent.metadata as any).schoolReview.note : null,
        metadata: null,
      })),
      total,
      page,
      limit,
    };
  }

  async recordPendingReview(schoolId: string, userId: string, intentId: string, input: string): Promise<{ saved: true }> {
    const note = input.trim();
    if (note.length < 3) throw new BadRequestException('Review note is too short');
    return this.prisma.$transaction(async (tx) => {
      const intent = await tx.walletTopUpIntents.findFirst({ where: { id: intentId, schoolId } });
      if (!intent) throw new NotFoundException('Wallet top-up intent not found');
      if (intent.status !== WalletTopUpIntentStatus.PaymentPending) throw new ConflictException('Request no longer needs review');
      const metadata = intent.metadata && typeof intent.metadata === 'object' && !Array.isArray(intent.metadata) ? intent.metadata as Record<string, Prisma.JsonValue> : {};
      const updated = await tx.walletTopUpIntents.updateMany({
        where: { id: intentId, schoolId, status: WalletTopUpIntentStatus.PaymentPending, updatedAt: intent.updatedAt },
        data: { metadata: { ...metadata, schoolReview: { note, userId, reviewedAt: new Date().toISOString() } } as Prisma.InputJsonValue },
      });
      if (updated.count !== 1) throw new ConflictException('Request changed during review');
      await tx.auditLogs.create({ data: { userId, action: 'WALLET_TOPUP_REVIEW_RECORDED', category: 'FINANCE', resourceType: 'WalletTopUpIntent', resourceId: intentId, details: { schoolId, note }, severity: 'info' } });
      return { saved: true as const };
    });
  }

  async settleFromVerifiedWebhook(schoolId: string, userId: string, intentId: string): Promise<WalletTopUpWebhookResponseEntity> {
    const intent = await this.prisma.walletTopUpIntents.findFirst({ where: { id: intentId, schoolId } });
    if (!intent) throw new NotFoundException('Wallet top-up intent not found');
    if (intent.status !== WalletTopUpIntentStatus.PaymentPending && intent.status !== WalletTopUpIntentStatus.Confirmed) {
      throw new ConflictException('Request is not eligible for settlement');
    }
    const gateway = await this.prisma.walletGatewayTransactions.findFirst({
      where: { schoolId, walletTopUpIntentId: intentId, provider: GatewayProvider.Paymob, signatureValid: true, providerTransactionId: { not: null }, rawWebhookPayload: { not: Prisma.DbNull } },
      orderBy: { createdAt: 'desc' },
    });
    if (!gateway?.providerTransactionId || !gateway.rawWebhookPayload) throw new ConflictException('No verified payment evidence available');
    const log = await this.prisma.gatewayWebhookLogs.findFirst({
      where: { provider: GatewayProvider.Paymob, externalEventId: gateway.providerTransactionId, signatureValid: true },
      orderBy: { receivedAt: 'desc' },
    });
    const headers = (log?.headers && typeof log.headers === 'object' && !Array.isArray(log.headers) ? log.headers : {}) as Record<string, any>;
    const payload = gateway.rawWebhookPayload as Record<string, any>;
    const signature = this.extractWebhookSignature(headers, {}, payload);
    const secret = this.configService.get<string>('PAYMOB_HMAC_SECRET')?.trim();
    if (!signature || !secret || !this.verifyPaymobSignature(payload, signature, secret) || String(payload.obj?.order?.id) !== intent.providerOrderId || String(payload.obj?.id) !== gateway.providerTransactionId) {
      throw new ConflictException('Verified payment evidence cannot be revalidated');
    }
    const result = await this.handlePaymobWalletTopUpWebhook({ body: payload, headers: { 'x-paymob-hmac': signature }, query: {} });
    await this.prisma.auditLogs.create({ data: { userId, action: 'WALLET_TOPUP_SETTLEMENT_RETRIED', category: 'FINANCE', resourceType: 'WalletTopUpIntent', resourceId: intentId, details: { schoolId, walletTransactionId: result.walletTransactionId }, severity: 'info' } });
    return result;
  }

  async adminGetTopUpIntent(schoolId: string, intentId: string): Promise<WalletTopUpIntentEntity> {
    const intent = await this.prisma.walletTopUpIntents.findFirst({
      where: {
        id: intentId,
        schoolId,
      },
    });

    if (!intent) {
      throw new NotFoundException('Wallet top-up intent not found');
    }

    return this.toEntity(intent);
  }

  async adminListGatewayTransactions(
    schoolId: string,
    query: AdminListWalletGatewayTransactionsQueryDto,
  ): Promise<WalletFundingGatewayTransactionPageEntity> {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit ?? 10)));
    const where = this.buildAdminGatewayTransactionWhere(schoolId, query);

    const [items, total] = await Promise.all([
      this.prisma.walletGatewayTransactions.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.walletGatewayTransactions.count({ where }),
    ]);

    return {
      items: items.map((record) => this.toAdminGatewayTransactionEntity(record)),
      total,
      page,
      limit,
    };
  }

  async adminListWebhookLogs(
    schoolId: string,
    query: AdminListWalletWebhookLogsQueryDto,
  ): Promise<WalletFundingWebhookLogPageEntity> {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit ?? 10)));
    const where = this.buildAdminWebhookLogWhere(schoolId, query);

    const [items, total] = await Promise.all([
      this.prisma.gatewayWebhookLogs.findMany({
        where,
        orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.gatewayWebhookLogs.count({ where }),
    ]);

    return {
      items: items.map((record) => this.toAdminWebhookLogEntity(record)),
      total,
      page,
      limit,
    };
  }

  async getAdminReconciliationSummary(
    schoolId: string,
  ): Promise<WalletFundingReconciliationSummaryEntity> {
    const [
      pendingIntents,
      awaitingIntents,
      confirmedIntents,
      failedIntents,
      webhookFailedLogs,
      failedGatewayTransactions,
      confirmedIntentWalletTransactions,
      schoolGatewayTransactions,
      processedWebhookLogs,
    ] = await Promise.all([
      this.prisma.walletTopUpIntents.findMany({
        where: { schoolId, status: WalletTopUpIntentStatus.Pending },
        select: { id: true, amount: true },
      }),
      this.prisma.walletTopUpIntents.findMany({
        where: {
          schoolId,
          status: {
            in: [WalletTopUpIntentStatus.AwaitingPayment, WalletTopUpIntentStatus.PaymentPending],
          },
        },
        select: { id: true, amount: true },
      }),
      this.prisma.walletTopUpIntents.findMany({
        where: {
          schoolId,
          status: {
            in: [WalletTopUpIntentStatus.Confirmed, WalletTopUpIntentStatus.Paid],
          },
        },
        select: { id: true, amount: true },
      }),
      this.prisma.walletTopUpIntents.findMany({
        where: { schoolId, status: WalletTopUpIntentStatus.Failed },
        select: { id: true, amount: true },
      }),
      this.prisma.gatewayWebhookLogs.findMany({
        where: { schoolId, status: GatewayWebhookStatus.Failed },
        select: { id: true },
      }),
      this.prisma.walletGatewayTransactions.findMany({
        where: { schoolId, status: GatewayTransactionStatus.Failed },
        select: { id: true },
      }),
      this.prisma.walletTransactions.findMany({
        where: {
          schoolId,
          referenceType: 'WALLET_TOP_UP_INTENT',
        },
        select: { referenceId: true },
      }),
      this.prisma.walletGatewayTransactions.findMany({
        where: { schoolId },
        select: {
          schoolId: true,
          walletTopUpIntentId: true,
          providerEventId: true,
          providerOrderId: true,
          providerTransactionId: true,
          provider: true,
          walletTopUpIntents: {
            select: {
              schoolId: true,
            },
          },
        },
      }),
      this.prisma.gatewayWebhookLogs.findMany({
        where: { schoolId, status: GatewayWebhookStatus.Processed },
        select: {
          schoolId: true,
          walletTopUpIntentId: true,
          provider: true,
          externalEventId: true,
          walletTopUpIntents: {
            select: {
              schoolId: true,
            },
          },
        },
      }),
    ]);

    const confirmedIntentIds = confirmedIntents.map((intent) => intent.id);
    const walletTransactionRefSet = new Set(
      confirmedIntentWalletTransactions
        .map((transaction) => transaction.referenceId)
        .filter((referenceId): referenceId is string => Boolean(referenceId)),
    );
    const confirmedIntentWithoutWalletTransaction = confirmedIntentIds.filter(
      (intentId) => !walletTransactionRefSet.has(intentId),
    ).length;

    const gatewayTransactionWithoutIntent = schoolGatewayTransactions.filter((transaction) => {
      return !transaction.walletTopUpIntents || transaction.walletTopUpIntents.schoolId !== transaction.schoolId;
    }).length;

    const gatewayEventKeySet = new Set<string>();
    schoolGatewayTransactions.forEach((transaction) => {
      const providerKey = transaction.provider ?? 'UNKNOWN';
      if (transaction.walletTopUpIntentId && transaction.providerEventId) {
        gatewayEventKeySet.add(
          `${transaction.walletTopUpIntentId}|${providerKey}|${transaction.providerEventId}`,
        );
      }
      if (transaction.walletTopUpIntentId && transaction.providerTransactionId) {
        gatewayEventKeySet.add(
          `${transaction.walletTopUpIntentId}|${providerKey}|${transaction.providerTransactionId}`,
        );
      }
      if (transaction.walletTopUpIntentId && transaction.providerOrderId) {
        gatewayEventKeySet.add(
          `${transaction.walletTopUpIntentId}|${providerKey}|${transaction.providerOrderId}`,
        );
      }
    });

    const processedWebhookWithoutGatewayTransaction = processedWebhookLogs.filter((log) => {
      if (!log.walletTopUpIntentId) {
        return true;
      }

      if (!log.walletTopUpIntents || log.walletTopUpIntents.schoolId !== log.schoolId) {
        return true;
      }

      const providerKey = log.provider ?? 'UNKNOWN';
      if (!log.externalEventId) {
        return true;
      }

      return !gatewayEventKeySet.has(`${log.walletTopUpIntentId}|${providerKey}|${log.externalEventId}`);
    }).length;

    const totalConfirmedAmount = this.sumDecimalStrings(confirmedIntents.map((item) => item.amount));
    const totalPendingAmount = this.sumDecimalStrings([...pendingIntents, ...awaitingIntents].map((item) => item.amount));

    return {
      pendingIntentCount: pendingIntents.length,
      awaitingPaymentCount: awaitingIntents.length,
      confirmedIntentCount: confirmedIntents.length,
      failedIntentCount: failedIntents.length,
      webhookFailedCount: webhookFailedLogs.length,
      gatewayTransactionFailedCount: failedGatewayTransactions.length,
      totalConfirmedAmount,
      totalPendingAmount,
      mismatchCount: {
        confirmedIntentWithoutWalletTransaction,
        gatewayTransactionWithoutIntent,
        processedWebhookWithoutGatewayTransaction,
      },
    };
  }

  async createTopUpPayment(
    schoolId: string,
    parentUserId: string,
    intentId: string,
  ): Promise<WalletTopUpPaymentEntity> {
    const intent = await this.prisma.walletTopUpIntents.findFirst({
      where: {
        id: intentId,
        schoolId,
      },
    });

    if (!intent) {
      throw new NotFoundException('Wallet top-up intent not found');
    }

    await this.assertParentHasAccess(parentUserId, schoolId, intent.studentId);

    if (
      intent.status === WalletTopUpIntentStatus.AwaitingPayment &&
      intent.providerPaymentKey &&
      intent.providerOrderId
    ) {
      return this.toPaymentEntity(intent);
    }

    if (intent.status === WalletTopUpIntentStatus.PaymentPending) {
      throw new ConflictException('Payment creation is already in progress or requires reconciliation');
    }

    if (
      intent.status !== WalletTopUpIntentStatus.Pending &&
      intent.status !== WalletTopUpIntentStatus.Failed
    ) {
      throw new BadRequestException(
        `Wallet top-up intent cannot create a payment in status ${intent.status}`,
      );
    }

    const payer = await this.prisma.users.findFirst({
      where: { id: parentUserId, schoolId, isDeleted: false },
      select: { fullName: true, email: true, phone: true },
    });
    if (!payer?.email || !payer.phone || !payer.fullName.trim()) {
      throw new BadRequestException('Parent name, email and phone are required for payment');
    }

    // Persist the claim before making the external request. A timed-out request
    // may have reached the provider, so it must not be sent again automatically.
    const claim = await this.prisma.walletTopUpIntents.updateMany({
      where: { id: intent.id, schoolId, status: { in: [WalletTopUpIntentStatus.Pending, WalletTopUpIntentStatus.Failed] } },
      data: { status: WalletTopUpIntentStatus.PaymentPending },
    });
    if (claim.count !== 1) {
      throw new ConflictException('Payment creation is already in progress or requires reconciliation');
    }

    try {
      const gatewayResult = await this.paymobService.createCheckoutIntent({
        schoolId,
        intentId: intent.id,
        amount: Number(intent.amount),
        currency: intent.currency,
        parentUserId,
        studentId: intent.studentId,
        billing: { fullName: payer.fullName, email: payer.email, phone: payer.phone },
      });

      const updatedIntent = await this.prisma.$transaction(async (tx) => {
        const current = await tx.walletTopUpIntents.findFirst({
          where: {
            id: intent.id,
            schoolId,
          },
        });

        if (
          current?.status === WalletTopUpIntentStatus.AwaitingPayment &&
          current.providerPaymentKey &&
          current.providerOrderId
        ) {
          return current;
        }

        const updated = await tx.walletTopUpIntents.updateMany({
          where: { id: intent.id, schoolId, status: WalletTopUpIntentStatus.PaymentPending },
          data: {
            status: WalletTopUpIntentStatus.AwaitingPayment,
            provider: gatewayResult.provider,
            providerOrderId: gatewayResult.providerOrderId,
            providerPaymentKey: gatewayResult.providerPaymentKey,
            providerReference: gatewayResult.providerReference,
            checkoutUrl: gatewayResult.checkoutUrl,
            expiresAt: gatewayResult.expiresAt ?? intent.expiresAt,
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException('Payment status changed during checkout creation');
        }
        const nextIntent = await tx.walletTopUpIntents.findFirstOrThrow({ where: { id: intent.id, schoolId } });

        await tx.walletGatewayTransactions.create({
          data: {
            schoolId,
            walletTopUpIntentId: nextIntent.id,
            provider: GatewayProvider.Paymob,
            providerOrderId: gatewayResult.providerOrderId,
            providerReference: gatewayResult.providerReference,
            status: GatewayTransactionStatus.Received,
            amount: new Prisma.Decimal(intent.amount),
            currency: intent.currency,
            rawRequest: gatewayResult.rawRequest as Prisma.InputJsonValue,
            rawResponse: gatewayResult.rawResponse as Prisma.InputJsonValue,
          },
        });

        return nextIntent;
      });

      return this.toPaymentEntity(updatedIntent);
    } catch (error: any) {
      await this.prisma.walletGatewayTransactions.create({
        data: {
          schoolId,
          walletTopUpIntentId: intent.id,
          provider: GatewayProvider.Paymob,
          status: GatewayTransactionStatus.Failed,
          amount: new Prisma.Decimal(intent.amount),
          currency: intent.currency,
          rawRequest: {
            intentId: intent.id,
            schoolId,
            parentUserId,
            studentId: intent.studentId,
            amount: intent.amount.toString(),
            currency: intent.currency,
          } as Prisma.InputJsonValue,
          rawResponse: {
            message: error?.message ?? 'Unknown Paymob error',
          } as Prisma.InputJsonValue,
          errorReason: error?.message ?? 'Unknown Paymob error',
        },
      });

      if (error instanceof BadRequestException && String(error.message).startsWith('Missing Paymob configuration:')) {
        await this.prisma.walletTopUpIntents.updateMany({
          where: { id: intent.id, schoolId, status: WalletTopUpIntentStatus.PaymentPending },
          data: {
            status: WalletTopUpIntentStatus.Failed,
            failedAt: new Date(),
          },
        });
      }

      throw error;
    }
  }

  async handlePaymobWalletTopUpWebhook(input: {
    body: Record<string, any>;
    headers: Record<string, any>;
    query: Record<string, any>;
  }): Promise<WalletTopUpWebhookResponseEntity> {
    const body = input.body ?? {};
    const headers = input.headers ?? {};
    const query = input.query ?? {};
    const provider = GatewayProvider.Paymob;
    const hmacSecret = this.configService.get<string>('PAYMOB_HMAC_SECRET')?.trim();

    if (!hmacSecret) {
      throw new BadRequestException('Missing Paymob configuration: PAYMOB_HMAC_SECRET');
    }

    const signature = this.extractWebhookSignature(headers, query, body);
    const signatureValid = signature ? this.verifyPaymobSignature(body, signature, hmacSecret) : false;
    // Never trust a schoolId from the unverified webhook body: the log
    // starts unscoped under a narrow system scope and is stamped with
    // the matched intent's school below.
    const webhookLog = await this.runSystem(
      () =>
        this.prisma.gatewayWebhookLogs.create({
          data: {
            schoolId: undefined,
            provider,
            eventType: String(this.extractWebhookEventType(body)),
            externalEventId: this.extractWebhookExternalEventId(body),
            headers: { 'x-paymob-hmac': signature ?? null } as Prisma.InputJsonValue,
            payload: body as Prisma.InputJsonValue,
            signatureValid,
            status: signatureValid ? GatewayWebhookStatus.Received : GatewayWebhookStatus.Failed,
            errorReason: signatureValid ? null : 'Invalid Paymob HMAC/signature',
          },
        }),
      'wallet webhook log creation before intent resolution',
    );

    if (!signatureValid) {
      throw new UnauthorizedException('Invalid Paymob HMAC/signature');
    }

    const intentMatch = await this.runSystem(
      () => this.findMatchingTopUpIntent(body),
      'wallet webhook intent lookup after HMAC verification',
    );
    if (!intentMatch) {
      await this.runSystem(
        () =>
          this.prisma.gatewayWebhookLogs.update({
            where: { id: webhookLog.id },
            data: {
              status: GatewayWebhookStatus.Ignored,
              processedAt: new Date(),
              errorReason: 'No matching wallet top-up intent found',
            },
          }),
        'wallet webhook log update for unmatched intent',
      );

      return {
        intentId: '',
        status: GatewayWebhookStatus.Ignored,
        provider,
        webhookLogId: webhookLog.id,
        message: 'No matching wallet top-up intent found',
      };
    }

    const { intent, schoolId, providerTransactionId, providerOrderId, providerReference } = intentMatch;
    if (this.tenantContext && schoolId) {
      return this.tenantContext.run(schoolId, () =>
        this.processMatchedWalletWebhookInternal(body, webhookLog, intentMatch),
      );
    }
    return this.processMatchedWalletWebhookInternal(body, webhookLog, intentMatch);
  }

  private async processMatchedWalletWebhookInternal(
    body: Record<string, any>,
    webhookLog: GatewayWebhookLogs,
    intentMatch: NonNullable<Awaited<ReturnType<WalletFundingService['findMatchingTopUpIntent']>>>,
  ): Promise<WalletTopUpWebhookResponseEntity> {
    const provider = GatewayProvider.Paymob;
    const { intent, schoolId, providerTransactionId, providerOrderId, providerReference } = intentMatch;
    await this.prisma.gatewayWebhookLogs.update({ where: { id: webhookLog.id }, data: { schoolId, walletTopUpIntentId: intent.id } });
    const event = body.obj && typeof body.obj === 'object' ? body.obj : body;
    const successful = event.success === true || event.success === 'true';
    const pending = event.pending === true || event.pending === 'true';
    const isTrue = (value: unknown) => value === true || value === 'true';
    if (isTrue(event.is_refunded) || isTrue(event.is_voided)) {
      return this.processGatewayRefundWebhook({
        body, event, webhookLog, intent, schoolId,
        providerTransactionId, providerOrderId, providerReference,
        kind: isTrue(event.is_voided) ? 'void' : 'refund',
      });
    }
    if (!successful || pending || isTrue(event.is_auth)) {
      await this.recordRejectedWebhook({ webhookLogId: webhookLog.id, schoolId, intentId: intent.id,
        providerTransactionId, providerOrderId, providerReference, reason: 'Payment is not confirmed successful', body });
      throw new BadRequestException('Payment is not confirmed successful');
    }
    const parsedAmount = this.extractWebhookAmount({ obj: { amount_cents: event.amount_cents } });
    const parsedCurrency = this.extractString(body, ['obj.currency']);

    if (
      parsedAmount === null ||
      Number(parsedAmount.toFixed(2)) !== Number(intent.amount.toString()) ||
      !parsedCurrency || parsedCurrency.toUpperCase() !== intent.currency.toUpperCase()
    ) {
      await this.recordRejectedWebhook({
        webhookLogId: webhookLog.id,
        schoolId,
        intentId: intent.id,
        providerTransactionId,
        providerOrderId,
        providerReference,
        reason: 'Amount or currency mismatch',
        body,
      });

      throw new BadRequestException('Amount or currency mismatch');
    }

    const wallet = await this.walletService.getWalletByStudent(schoolId, intent.studentId);
    const confirmIdempotencyKey = this.buildConfirmationIdempotencyKey(
      intent.id,
      providerTransactionId || providerOrderId || providerReference,
    );

    const existingConfirmed = await this.prisma.walletTransactions.findFirst({
      where: {
        schoolId,
        walletId: wallet.id,
        idempotencyKey: confirmIdempotencyKey,
      },
    });

    if (intent.status === WalletTopUpIntentStatus.Confirmed && existingConfirmed) {
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: webhookLog.id },
        data: {
          status: GatewayWebhookStatus.Processed,
          processedAt: new Date(),
        },
      });

      return {
        intentId: intent.id,
        status: WalletTopUpIntentStatus.Confirmed,
        provider,
        providerOrderId,
        providerTransactionId,
        walletTransactionId: existingConfirmed.id,
        webhookLogId: webhookLog.id,
        message: 'Wallet top-up already confirmed',
      };
    }

    if (
      intent.status !== WalletTopUpIntentStatus.AwaitingPayment &&
      intent.status !== WalletTopUpIntentStatus.PaymentPending &&
      intent.status !== WalletTopUpIntentStatus.Confirmed
    ) {
      await this.recordRejectedWebhook({
        webhookLogId: webhookLog.id,
        schoolId,
        intentId: intent.id,
        providerTransactionId,
        providerOrderId,
        providerReference,
        reason: `Intent status ${intent.status} cannot be confirmed`,
        body,
      });

      throw new BadRequestException(
        `Wallet top-up intent cannot be confirmed in status ${intent.status}`,
      );
    }

    const existingGatewayTransaction = await this.prisma.walletGatewayTransactions.findFirst({
      where: {
        schoolId,
        walletTopUpIntentId: intent.id,
        provider: provider,
        ...(providerTransactionId ? { providerTransactionId } : {}),
      },
    });

    if (existingGatewayTransaction) {
      await this.prisma.walletGatewayTransactions.update({
        where: { id: existingGatewayTransaction.id },
        data: {
          status: GatewayTransactionStatus.Verified,
          amount: new Prisma.Decimal(intent.amount),
          currency: intent.currency,
          rawWebhookPayload: body as Prisma.InputJsonValue,
          signatureValid: true,
          verifiedAt: new Date(),
          providerTransactionId,
          providerOrderId,
          providerReference,
          providerEventId: this.extractWebhookExternalEventId(body),
        },
      });
    } else {
      await this.prisma.walletGatewayTransactions.create({
        data: {
          schoolId,
          walletTopUpIntentId: intent.id,
          provider: provider,
          providerTransactionId,
          providerOrderId,
          providerReference,
          providerEventId: this.extractWebhookExternalEventId(body),
          status: GatewayTransactionStatus.Verified,
          amount: new Prisma.Decimal(intent.amount),
          currency: intent.currency,
          rawWebhookPayload: body as Prisma.InputJsonValue,
          signatureValid: true,
          verifiedAt: new Date(),
        },
      });
    }

    try {
      const walletTransaction = await this.walletService.topUp(
        schoolId,
        wallet.id,
        {
          amount: Number(intent.amount),
          paymentMethod: PaymentMethod.Online,
          note: `Paymob wallet top-up confirmed for intent ${intent.id}`,
          idempotencyKey: confirmIdempotencyKey,
        },
        undefined,
      );

      await this.prisma.$transaction(async (tx) => {
        await tx.walletTopUpIntents.update({
          where: { id: intent.id },
          data: {
            status: WalletTopUpIntentStatus.Confirmed,
            confirmedAt: new Date(),
            providerOrderId: providerOrderId ?? intent.providerOrderId,
            providerPaymentKey: intent.providerPaymentKey,
            providerReference: providerReference ?? intent.providerReference,
          },
        });

        await tx.walletTransactions.update({
          where: { id: walletTransaction.id },
          data: {
            referenceType: 'WALLET_TOP_UP_INTENT',
            referenceId: intent.id,
          },
        });

        await tx.walletGatewayTransactions.updateMany({
          where: {
            schoolId,
            walletTopUpIntentId: intent.id,
            provider: provider,
          },
          data: {
            status: GatewayTransactionStatus.Settled,
            settledAt: new Date(),
            providerTransactionId,
            providerOrderId,
            providerReference,
            providerEventId: this.extractWebhookExternalEventId(body),
            rawWebhookPayload: body as Prisma.InputJsonValue,
            signatureValid: true,
            verifiedAt: new Date(),
          },
        });
      });

      await this.prisma.gatewayWebhookLogs.update({
        where: { id: webhookLog.id },
        data: {
          status: GatewayWebhookStatus.Processed,
          processedAt: new Date(),
        },
      });

      return {
        intentId: intent.id,
        status: WalletTopUpIntentStatus.Confirmed,
        provider,
        providerOrderId,
        providerTransactionId,
        walletTransactionId: walletTransaction.id,
        webhookLogId: webhookLog.id,
        message: 'Wallet top-up confirmed',
      };
    } catch (error: any) {
      await this.prisma.walletGatewayTransactions.updateMany({
        where: {
          schoolId,
          walletTopUpIntentId: intent.id,
          provider: provider,
        },
        data: {
          status: GatewayTransactionStatus.Failed,
          errorReason: error?.message ?? 'Wallet top-up confirmation failed',
          rawWebhookPayload: body as Prisma.InputJsonValue,
          signatureValid: true,
          verifiedAt: new Date(),
        },
      });

      await this.prisma.walletTopUpIntents.updateMany({
        where: {
          id: intent.id,
          status: {
            not: WalletTopUpIntentStatus.Confirmed,
          },
        },
        data: {
          status: WalletTopUpIntentStatus.PaymentPending,
          failedAt: null,
        },
      });

      await this.prisma.gatewayWebhookLogs.update({
        where: { id: webhookLog.id },
        data: {
          status: GatewayWebhookStatus.Failed,
          processedAt: new Date(),
          errorReason: error?.message ?? 'Wallet top-up confirmation failed',
        },
      });

      throw error;
    }
  }

  /**
   * Gateway-confirmed refund/void: the wallet must actually be debited
   * back. Full refund reverses the top-up journal and marks the intent
   * Refunded; a partial refund debits the partial amount against
   * gateway clearing. Insufficient wallet balance fails the webhook
   * (retryable) instead of silently keeping the money.
   */
  private async processGatewayRefundWebhook(input: {
    body: Record<string, any>;
    event: Record<string, any>;
    webhookLog: GatewayWebhookLogs;
    intent: WalletTopUpIntentRecord;
    schoolId: string;
    providerTransactionId: string | null;
    providerOrderId: string | null;
    providerReference: string | null;
    kind: 'refund' | 'void';
  }): Promise<WalletTopUpWebhookResponseEntity> {
    const { body, event, webhookLog, intent, schoolId } = input;
    const provider = GatewayProvider.Paymob;
    const parsedAmount = this.extractWebhookAmount({ obj: { amount_cents: event.amount_cents } });
    const refundAmount = new Prisma.Decimal(parsedAmount ?? intent.amount);
    const parsedCurrency = this.extractString(body, ['obj.currency']);
    if (
      refundAmount.lte(0) ||
      refundAmount.gt(new Prisma.Decimal(intent.amount)) ||
      (parsedCurrency && parsedCurrency.toUpperCase() !== intent.currency.toUpperCase())
    ) {
      await this.recordRejectedWebhook({
        webhookLogId: webhookLog.id, schoolId, intentId: intent.id,
        providerTransactionId: input.providerTransactionId,
        providerOrderId: input.providerOrderId,
        providerReference: input.providerReference,
        reason: 'Gateway refund amount or currency mismatch', body,
      });
      throw new BadRequestException('Gateway refund amount or currency mismatch');
    }

    const wallet = await this.walletService.getWalletByStudent(schoolId, intent.studentId);
    const original = await this.prisma.walletTransactions.findFirst({
      where: {
        schoolId,
        walletId: wallet.id,
        OR: [
          { referenceType: 'WALLET_TOP_UP_INTENT', referenceId: intent.id },
          { idempotencyKey: this.buildConfirmationIdempotencyKey(intent.id) },
        ],
      },
    });

    if (!original) {
      // Never confirmed into the wallet: cancel the intent, no money moved.
      await this.prisma.$transaction(async (tx) => {
        await tx.walletTopUpIntents.updateMany({
          where: {
            id: intent.id, schoolId,
            status: { notIn: [WalletTopUpIntentStatus.Confirmed, WalletTopUpIntentStatus.Refunded] },
          },
          data: { status: WalletTopUpIntentStatus.Cancelled, failedAt: new Date() },
        });
        await tx.gatewayWebhookLogs.update({
          where: { id: webhookLog.id },
          data: { status: GatewayWebhookStatus.Processed, processedAt: new Date() },
        });
      });
      return {
        intentId: intent.id,
        status: WalletTopUpIntentStatus.Cancelled,
        provider,
        providerOrderId: input.providerOrderId,
        providerTransactionId: input.providerTransactionId,
        webhookLogId: webhookLog.id,
        message: `Wallet top-up ${input.kind} processed before confirmation; intent cancelled`,
      };
    }

    const isFull = refundAmount.eq(new Prisma.Decimal(intent.amount));
    const refundKey = `wallet-topup-${input.kind}:${intent.id}:${
      input.providerTransactionId || input.providerOrderId || input.providerReference || 'gateway'
    }:${refundAmount.toFixed(2)}`;
    try {
      const refundTx = await this.walletService.refundTransaction(
        schoolId,
        original.id,
        {
          reason: `Gateway ${input.kind} confirmed by Paymob webhook for intent ${intent.id}`,
          idempotencyKey: refundKey,
        },
        undefined,
        { gatewayConfirmed: true, amount: refundAmount.toNumber() },
      );
      await this.prisma.$transaction(async (tx) => {
        if (isFull) {
          await tx.walletTopUpIntents.updateMany({
            where: { id: intent.id, schoolId },
            data: { status: WalletTopUpIntentStatus.Refunded },
          });
        }
        await tx.walletGatewayTransactions.create({
          data: {
            schoolId,
            walletTopUpIntentId: intent.id,
            provider,
            providerTransactionId: input.providerTransactionId,
            providerOrderId: input.providerOrderId,
            providerReference: input.providerReference,
            providerEventId: this.extractWebhookExternalEventId(body),
            status: GatewayTransactionStatus.Settled,
            amount: refundAmount,
            currency: intent.currency,
            rawWebhookPayload: body as Prisma.InputJsonValue,
            signatureValid: true,
            verifiedAt: new Date(),
            settledAt: new Date(),
          },
        });
        await tx.gatewayWebhookLogs.update({
          where: { id: webhookLog.id },
          data: { status: GatewayWebhookStatus.Processed, processedAt: new Date() },
        });
      });
      return {
        intentId: intent.id,
        status: isFull ? WalletTopUpIntentStatus.Refunded : WalletTopUpIntentStatus.Confirmed,
        provider,
        providerOrderId: input.providerOrderId,
        providerTransactionId: input.providerTransactionId,
        walletTransactionId: refundTx.id,
        webhookLogId: webhookLog.id,
        message: isFull
          ? 'Wallet top-up refunded and wallet debited'
          : 'Wallet top-up partially refunded and wallet debited',
      };
    } catch (error: any) {
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: webhookLog.id },
        data: {
          status: GatewayWebhookStatus.Failed,
          processedAt: new Date(),
          errorReason: error?.message ?? 'Gateway refund wallet debit failed',
        },
      });
      throw error;
    }
  }

  private async assertParentHasAccess(
    parentUserId: string,
    schoolId: string,
    studentId: string,
  ): Promise<void> {
    const link = await this.prisma.parentStudents.findFirst({
      where: {
        parentId: parentUserId,
        studentId,
        schoolId,
      },
      select: { id: true },
    });

    if (!link) {
      throw new ForbiddenException('Parent is not linked to this student');
    }
  }

  private async getParentStudentIds(parentUserId: string, schoolId: string): Promise<string[]> {
    const links = await this.prisma.parentStudents.findMany({
      where: {
        parentId: parentUserId,
        schoolId,
      },
      select: {
        studentId: true,
      },
    });

    return links.map((link) => link.studentId).filter((id): id is string => Boolean(id));
  }

  private resolveIdempotencyKey(input: {
    schoolId: string;
    parentUserId: string;
    studentId: string;
    amount: number;
    currency: string;
    idempotencyKey?: string;
  }): string {
    const explicit = input.idempotencyKey?.trim();
    if (explicit) {
      return explicit;
    }

    return createHash('sha256')
      .update(
        JSON.stringify({
          schoolId: input.schoolId,
          parentUserId: input.parentUserId,
          studentId: input.studentId,
          amount: input.amount,
          currency: input.currency,
        }),
      )
      .digest('hex');
  }

  private isReusableTopUpIntent(intent: WalletTopUpIntentRecord): boolean {
    const active: WalletTopUpIntentStatus[] = [
      WalletTopUpIntentStatus.Pending,
      WalletTopUpIntentStatus.AwaitingPayment,
      WalletTopUpIntentStatus.PaymentPending,
    ];
    if (!active.includes(intent.status)) return false;
    const expiresAt =
      intent.expiresAt ?? new Date(intent.createdAt.getTime() + 24 * 60 * 60 * 1000);
    return expiresAt.getTime() > Date.now();
  }

  private isUniqueConstraintError(error: any): boolean {
    return typeof error?.code === 'string' && error.code === 'P2002';
  }

  private buildAdminTopUpIntentWhere(
    schoolId: string,
    query: AdminListWalletTopUpIntentsQueryDto,
  ): Prisma.WalletTopUpIntentsWhereInput {
    return {
      schoolId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.parentUserId ? { parentUserId: query.parentUserId } : {}),
      ...(query.provider ? { provider: query.provider } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            createdAt: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
    };
  }

  private buildAdminGatewayTransactionWhere(
    schoolId: string,
    query: AdminListWalletGatewayTransactionsQueryDto,
  ): Prisma.WalletGatewayTransactionsWhereInput {
    return {
      schoolId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.provider ? { provider: query.provider } : {}),
      ...(query.providerTransactionId ? { providerTransactionId: query.providerTransactionId } : {}),
      ...(query.providerOrderId ? { providerOrderId: query.providerOrderId } : {}),
      ...(query.walletTopUpIntentId ? { walletTopUpIntentId: query.walletTopUpIntentId } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            createdAt: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
    };
  }

  private buildAdminWebhookLogWhere(
    schoolId: string,
    query: AdminListWalletWebhookLogsQueryDto,
  ): Prisma.GatewayWebhookLogsWhereInput {
    return {
      schoolId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.provider ? { provider: query.provider } : {}),
      ...(query.externalEventId ? { externalEventId: query.externalEventId } : {}),
      ...(query.signatureValid === 'true'
        ? { signatureValid: true }
        : query.signatureValid === 'false'
          ? { signatureValid: false }
          : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            receivedAt: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
    };
  }

  private toAdminGatewayTransactionEntity(
    record: WalletGatewayTransactions,
  ): WalletGatewayTransactionAdminEntity {
    return {
      id: record.id,
      schoolId: record.schoolId,
      walletTopUpIntentId: record.walletTopUpIntentId,
      provider: record.provider ?? null,
      providerTransactionId: record.providerTransactionId ?? null,
      providerOrderId: record.providerOrderId ?? null,
      providerEventId: record.providerEventId ?? null,
      providerReference: record.providerReference ?? null,
      status: record.status,
      amount: record.amount.toString(),
      currency: record.currency,
      signatureValid: record.signatureValid ?? null,
      verifiedAt: record.verifiedAt?.toISOString() ?? null,
      settledAt: record.settledAt?.toISOString() ?? null,
      errorReason: record.errorReason ?? null,
      createdAt: record.createdAt?.toISOString() ?? null,
      updatedAt: record.updatedAt?.toISOString() ?? null,
    };
  }

  private toAdminWebhookLogEntity(record: GatewayWebhookLogs): WalletWebhookLogAdminEntity {
    return {
      id: record.id,
      schoolId: record.schoolId ?? null,
      walletTopUpIntentId: record.walletTopUpIntentId ?? null,
      provider: record.provider ?? null,
      eventType: record.eventType,
      externalEventId: record.externalEventId ?? null,
      signatureValid: record.signatureValid ?? null,
      status: record.status,
      errorReason: record.errorReason ?? null,
      receivedAt: record.receivedAt.toISOString(),
      processedAt: record.processedAt?.toISOString() ?? null,
      createdAt: record.createdAt?.toISOString() ?? null,
    };
  }

  private sumDecimalStrings(values: Array<Prisma.Decimal | number | string | null | undefined>): string {
    let total = new Prisma.Decimal(0);

    for (const value of values) {
      total = total.plus(new Prisma.Decimal(value ?? 0));
    }

    return total.toFixed(2);
  }

  private toEntity(intent: WalletTopUpIntentRecord, studentCode?: string | null): WalletTopUpIntentEntity {
    return {
      id: intent.id,
      schoolId: intent.schoolId,
      studentId: intent.studentId,
      studentCode: studentCode ?? null,
      parentUserId: intent.parentUserId,
      amount: intent.amount.toString(),
      currency: intent.currency,
      status: intent.status,
      provider: intent.provider ?? null,
      providerOrderId: intent.providerOrderId ?? null,
      providerPaymentKey: intent.providerPaymentKey ?? null,
      providerReference: intent.providerReference ?? null,
      checkoutUrl: intent.checkoutUrl ?? null,
      idempotencyKey: intent.idempotencyKey ?? null,
      metadata: null,
      expiresAt: intent.expiresAt?.toISOString() ?? null,
      confirmedAt: intent.confirmedAt?.toISOString() ?? null,
      failedAt: intent.failedAt?.toISOString() ?? null,
      cancelledAt: intent.cancelledAt?.toISOString() ?? null,
      createdAt: intent.createdAt?.toISOString() ?? null,
      updatedAt: intent.updatedAt?.toISOString() ?? null,
    };
  }

  private toPaymentEntity(intent: WalletTopUpIntentRecord): WalletTopUpPaymentEntity {
    return {
      intentId: intent.id,
      status: intent.status,
      provider: intent.provider ?? 'PAYMOB',
      providerOrderId: intent.providerOrderId ?? null,
      checkoutUrl: intent.checkoutUrl ?? null,
      expiresAt: intent.expiresAt?.toISOString() ?? null,
      providerReference: intent.providerReference ?? null,
    };
  }

  private async findMatchingTopUpIntent(body: Record<string, any>): Promise<{
    intent: WalletTopUpIntentRecord;
    schoolId: string;
    providerTransactionId: string | null;
    providerOrderId: string | null;
    providerReference: string | null;
  } | null> {
    // Only order.id and obj.id are covered by Paymob's transaction HMAC.
    const providerOrderId = this.extractString(body, ['obj.order.id']);
    const providerTransactionId = this.extractString(body, ['obj.id']);
    if (!providerOrderId || !providerTransactionId) return null;
    const matches = await this.prisma.walletTopUpIntents.findMany({
      where: { provider: GatewayProvider.Paymob, providerOrderId },
      take: 2,
    });
    const intent = matches.length === 1 ? matches[0] : null;

    if (!intent) {
      return null;
    }

    return {
      intent: intent as WalletTopUpIntentRecord,
      schoolId: intent.schoolId,
      providerTransactionId,
      providerOrderId,
      providerReference: intent.providerReference ?? null,
    };
  }

  private extractWebhookSignature(
    headers: Record<string, any>,
    query: Record<string, any>,
    body: Record<string, any>,
  ): string | null {
    const candidates = [
      headers['x-paymob-hmac'],
      headers['x-hmac-signature'],
      headers['x-signature'],
      query['hmac'],
      query['signature'],
      body?.hmac,
      body?.signature,
    ];

    const found = candidates.find((value) => typeof value === 'string' && value.trim().length > 0);
    return typeof found === 'string' ? found.trim() : null;
  }

  private verifyPaymobSignature(body: Record<string, any>, signature: string, secret: string): boolean {
    const canonical = this.buildPaymobSignatureString(body);
    if (canonical === null || !/^[a-f0-9]{128}$/i.test(signature)) return false;
    const expected = createHmac('sha512', secret).update(canonical).digest('hex');

    try {
      const left = Buffer.from(signature.toLowerCase(), 'hex');
      const right = Buffer.from(expected.toLowerCase(), 'hex');
      if (left.length !== right.length) {
        return false;
      }
      return timingSafeEqual(left, right);
    } catch {
      return false;
    }
  }

  private buildPaymobSignatureString(body: Record<string, any>): string | null {
    if (body?.type !== 'TRANSACTION' || !body.obj || typeof body.obj !== 'object') return null;
    const paths = [
      'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction',
      'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded',
      'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending',
      'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success',
    ];
    const values = paths.map((path) => this.getByPath(body.obj, path));
    if (values.some((value) => value === null || value === undefined || typeof value === 'object')) return null;
    return values.map(String).join('');
  }

  private extractWebhookEventType(body: Record<string, any>): string {
    return (
      this.extractString(body, ['type', 'event_type', 'eventType']) ??
      'PAYMOB_WALLET_TOPUP'
    );
  }

  private extractWebhookExternalEventId(body: Record<string, any>): string | null {
    return (
      this.extractString(body, ['id', 'transaction_id', 'transactionId', 'obj.id', 'data.id']) ??
      null
    );
  }

  private extractWebhookAmount(body: Record<string, any>): number | null {
    const minorUnits = this.extractNumber(body, [
      'amount_cents',
      'amountCents',
      'obj.amount_cents',
      'data.amount_cents',
    ]);
    if (minorUnits !== null) return minorUnits / 100;

    return this.extractNumber(body, [
      'amount',
      'obj.amount',
      'data.amount',
    ]);
  }

  private extractWebhookCurrency(body: Record<string, any>): string | null {
    return this.extractString(body, ['currency', 'obj.currency', 'data.currency']) ?? null;
  }

  private extractString(source: Record<string, any>, paths: string[]): string | null {
    for (const path of paths) {
      const value = this.getByPath(source, path);
      if (typeof value === 'string' && value.trim().length > 0) {
        return value.trim();
      }
      if (typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
      }
    }

    return null;
  }

  private extractNumber(source: Record<string, any>, paths: string[]): number | null {
    for (const path of paths) {
      const value = this.getByPath(source, path);
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string' && value.trim().length > 0) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
    }

    return null;
  }

  private getByPath(source: Record<string, any>, path: string): any {
    const parts = path.split('.');
    let current: any = source;
    for (const part of parts) {
      if (!current || typeof current !== 'object') {
        return undefined;
      }
      current = current[part];
    }
    return current;
  }

  private buildConfirmationIdempotencyKey(intentId: string, _sourceId?: string | null): string {
    return `wallet-topup-confirmed:${intentId}`;
  }

  private async recordRejectedWebhook(input: {
    webhookLogId: string;
    schoolId: string;
    intentId: string;
    providerTransactionId: string | null;
    providerOrderId: string | null;
    providerReference: string | null;
    reason: string;
    body: Record<string, any>;
  }): Promise<void> {
    const schoolCurrency = await resolveSchoolCurrency(this.prisma, input.schoolId);

    await this.prisma.walletGatewayTransactions.create({
      data: {
        schoolId: input.schoolId,
        walletTopUpIntentId: input.intentId,
        provider: GatewayProvider.Paymob,
        providerTransactionId: input.providerTransactionId,
        providerOrderId: input.providerOrderId,
        providerReference: input.providerReference,
        status: GatewayTransactionStatus.Rejected,
        amount: new Prisma.Decimal(
          this.extractWebhookAmount(input.body) ?? 0,
        ),
        currency: schoolCurrency,
        rawWebhookPayload: input.body as Prisma.InputJsonValue,
        signatureValid: true,
        errorReason: input.reason,
        verifiedAt: new Date(),
      },
    });

    await this.prisma.walletTopUpIntents.updateMany({
      where: {
        id: input.intentId,
        status: {
          not: WalletTopUpIntentStatus.Confirmed,
        },
      },
      data: {
        status: WalletTopUpIntentStatus.PaymentPending,
      },
    });

    await this.prisma.gatewayWebhookLogs.update({
      where: { id: input.webhookLogId },
      data: {
        status: GatewayWebhookStatus.Failed,
        processedAt: new Date(),
        errorReason: input.reason,
      },
    });
  }
}
