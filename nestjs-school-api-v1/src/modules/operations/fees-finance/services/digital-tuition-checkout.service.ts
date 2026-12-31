import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import {
  assertCurrencyMatches,
  resolveSchoolCurrency,
} from '../../../../common/finance/school-currency';
import { FeesFinanceService } from '../fees-finance.service';
import { PaymobService } from '../../wallet-funding/providers/paymob.service';
import { MoyasarService } from '../../wallet-funding/providers/moyasar.service';
import { PaymentChannelsService } from './payment-channels.service';
import {
  CreateDigitalCheckoutSessionDto,
  DigitalCheckoutSessionResponseDto,
  DigitalTuitionWebhookDto,
} from '../dto/fees-finance.dto';
import {
  FeePaymentIntentStatus,
  GatewayProvider,
  GatewayWebhookStatus,
  PaymentMethod,
} from '@prisma/client';

export const ONLINE_PAYMENT_DISABLED_MESSAGE =
  'الدفع الإلكتروني غير مفعّل حاليًا في المدرسة. يمكنك سداد الرسوم لدى إدارة المدرسة أو الكاشير، وسيظهر السداد في حسابك فور تسجيله.';

/**
 * Electronic tuition payment.
 *
 * Fail-closed by construction:
 * - No complete gateway configuration => no checkout session is created and
 *   the parent gets a clear Arabic message; manual/cashier payment is the
 *   working path. We never fabricate a checkout URL or a success.
 * - A session is only created after a real gateway order exists; the
 *   provider order id is stored on the intent.
 * - Settlement happens only from a webhook whose HMAC verifies against a
 *   configured secret, whose amount/currency match the intent and school,
 *   and whose gateway order id matches the order we created. Replays are
 *   idempotent. Parents/students cannot confirm their own intent.
 */
@Injectable()
export class DigitalTuitionCheckoutService {
  private readonly logger = new Logger(DigitalTuitionCheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly feesFinanceService: FeesFinanceService,
    private readonly configService: ConfigService,
    private readonly paymobService: PaymobService,
    @Optional() private readonly tenantContext?: TenantContextService,
    @Optional() private readonly paymentChannels?: PaymentChannelsService,
    @Optional() private readonly moyasarService?: MoyasarService,
  ) {}

  private gatewayConfigured(): boolean {
    return [
      'PAYMOB_SECRET_KEY',
      'PAYMOB_PUBLIC_KEY',
      'PAYMOB_INTEGRATION_ID',
      'PAYMOB_BASE_URL',
      'PAYMOB_HMAC_SECRET',
    ].every((key) => Boolean(this.configService.get<string>(key)?.trim()));
  }

  async createCheckoutSession(
    parentUserId: string,
    schoolId: string,
    dto: CreateDigitalCheckoutSessionDto,
    actorRoles: string[] = [],
  ): Promise<DigitalCheckoutSessionResponseDto> {
    // Country channel first: unconfigured/disabled channels fail closed
    // with a clear Arabic message; no fake checkout button or URL.
    const channel = this.paymentChannels
      ? await this.paymentChannels.requireAvailable(schoolId, dto.channel).catch((e) => {
          if (!dto.channel) throw new ServiceUnavailableException(ONLINE_PAYMENT_DISABLED_MESSAGE);
          throw e;
        })
      : null;
    if (!channel && !this.gatewayConfigured()) {
      throw new ServiceUnavailableException(ONLINE_PAYMENT_DISABLED_MESSAGE);
    }
    if (!dto.studentId) {
      throw new BadRequestException('اختر الطالب أولًا لإتمام الدفع');
    }
    if (!dto.invoiceIds || !dto.invoiceIds.length) {
      throw new BadRequestException('اختر فاتورة واحدة على الأقل للسداد');
    }

    // Staff at the accountant desk create the link for the parent;
    // parents must be linked to the child.
    const staffRoles = ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'Accountant'];
    if (!actorRoles.some((role) => staffRoles.includes(role))) {
      await this.feesFinanceService.assertParentChildLink(parentUserId, dto.studentId, schoolId);
    }

    // One live checkout per student+invoice set: a second link for the
    // same invoices is how double electronic payments happen.
    const liveIntents = await this.prisma.feePaymentIntents.findMany({
      where: {
        schoolId,
        studentId: dto.studentId,
        status: FeePaymentIntentStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      select: { id: true, invoiceIds: true, invoiceId: true },
    });
    const overlaps = liveIntents.some((row: any) => {
      const ids = Array.isArray(row.invoiceIds) ? row.invoiceIds : [row.invoiceId];
      return ids.some((id: string) => dto.invoiceIds.includes(id));
    });
    if (overlaps && !dto.idempotencyKey) {
      throw new BadRequestException(
        'توجد عملية دفع إلكتروني جارية لهذه الفواتير. أكملها من رابط الدفع أو انتظر انتهاءها ثم حاول مرة أخرى.',
      );
    }

    const invoices = await this.prisma.feeInvoices.findMany({
      where: {
        schoolId,
        studentId: dto.studentId,
        id: { in: dto.invoiceIds },
        isVoided: false,
      },
    });

    if (invoices.length !== dto.invoiceIds.length) {
      throw new BadRequestException('إحدى الفواتير المختارة غير متاحة للسداد الآن');
    }

    let payableTotal = 0;
    for (const inv of invoices) {
      if (inv.isLocked) {
        throw new BadRequestException(
          `الفاتورة ${inv.invoiceNumber} مقفلة ولا يمكن سدادها إلكترونيًا`,
        );
      }
      const balance = Number(inv.balanceAmount);
      if (balance <= 0 || inv.status === 'Paid') {
        throw new BadRequestException(`الفاتورة ${inv.invoiceNumber} مسددة بالفعل`);
      }
      payableTotal += balance;
    }

    const requestedAmount = Number(dto.amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      throw new BadRequestException('مبلغ السداد يجب أن يكون أكبر من صفر');
    }
    if (requestedAmount > payableTotal) {
      throw new BadRequestException('مبلغ السداد أكبر من إجمالي المستحق على الفواتير المختارة');
    }

    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    assertCurrencyMatches(currency, dto.currency);

    const idempotencyKey =
      dto.idempotencyKey?.trim() || `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const intent = await this.feesFinanceService.createAudiencePaymentIntent(
      dto.studentId,
      schoolId,
      parentUserId,
      {
        invoiceIds: dto.invoiceIds,
        amount: requestedAmount,
        method: this.normalizePaymentMethod(dto.method),
        channel: channel?.id,
        idempotencyKey,
      },
    );

    // Reuse the real gateway order if this intent already has one (retry of
    // the same idempotency key must not create a second chargeable order).
    const existing = await this.prisma.feePaymentIntents.findFirst({
      where: { id: intent.id, schoolId },
      select: { providerReference: true, status: true },
    });
    if (existing?.providerReference && existing.status === FeePaymentIntentStatus.PENDING) {
      throw new BadRequestException(
        'توجد عملية دفع إلكتروني جارية لهذه الفواتير. أكملها من رابط الدفع أو انتظر انتهاءها ثم حاول مرة أخرى.',
      );
    }

    const parent = await this.prisma.users.findUnique({
      where: { id: parentUserId },
      select: { fullName: true, email: true, phone: true },
    });

    let checkout: { providerOrderId: string; checkoutUrl: string };
    try {
      if (channel?.gateway === 'moyasar') {
        if (!this.moyasarService) throw new Error('Moyasar provider unavailable');
        checkout = await this.moyasarService.createInvoice({
          intentId: intent.id,
          amount: requestedAmount,
          currency,
          description: 'سداد رسوم دراسية',
          callbackUrl: dto.returnUrl,
        });
      } else {
        checkout = await this.paymobService.createCheckoutIntent({
        schoolId,
        intentId: intent.id,
        amount: requestedAmount,
        currency,
        parentUserId,
        studentId: dto.studentId,
        itemName: 'سداد رسوم دراسية',
        domain: 'tuition-fees',
          billing: {
            fullName: parent?.fullName || 'ولي أمر',
            email: parent?.email || 'parent@school.local',
            phone: parent?.phone || '01000000000',
          },
          integrationId: channel
            ? (this.paymentChannels?.paymobIntegrationId(channel.id) ?? undefined)
            : undefined,
        });
      }
    } catch (error) {
      await this.prisma.feePaymentIntents.updateMany({
        where: { id: intent.id, schoolId, status: FeePaymentIntentStatus.PENDING },
        data: {
          status: FeePaymentIntentStatus.FAILED,
          failedReason: 'Gateway order creation failed',
        },
      });
      this.logger.error(`Gateway order creation failed for intent ${intent.id}`);
      throw new ServiceUnavailableException(
        'تعذّر بدء الدفع الإلكتروني الآن. لم يتم خصم أي مبلغ؛ حاول مرة أخرى أو سدّد لدى إدارة المدرسة.',
      );
    }

    await this.prisma.feePaymentIntents.update({
      where: { id: intent.id },
      data: { providerReference: checkout.providerOrderId },
    });

    return {
      intentId: intent.id,
      channel: channel?.id,
      checkoutUrl: checkout.checkoutUrl,
      amount: requestedAmount,
      currency,
      status: intent.status,
      expiresAt: intent.expiresAt
        ? new Date(intent.expiresAt)
        : new Date(Date.now() + 15 * 60 * 1000),
      providerReference: checkout.providerOrderId,
    };
  }

  async getCheckoutSession(intentId: string, schoolId: string, parentUserId?: string) {
    const intent = await this.prisma.feePaymentIntents.findFirst({
      where: { id: intentId, schoolId },
      include: { confirmedPayment: true },
    });

    if (!intent) {
      throw new NotFoundException('عملية الدفع غير موجودة');
    }

    if (parentUserId) {
      await this.feesFinanceService.assertParentChildLink(parentUserId, intent.studentId, schoolId);
    }

    let receipt: any = null;
    if (intent.confirmedPayment) {
      receipt = {
        receiptNumber: intent.confirmedPayment.receiptNumber,
        paymentDate: intent.confirmedPayment.paymentDate,
        amount: Number(intent.confirmedPayment.amount),
        currency:
          intent.confirmedPayment.currency || (await resolveSchoolCurrency(this.prisma, schoolId)),
        method: intent.confirmedPayment.method,
      };
    }

    return {
      intentId: intent.id,
      studentId: intent.studentId,
      amount: Number(intent.amount),
      status: intent.status,
      expiresAt: intent.expiresAt,
      confirmedAt: intent.confirmedAt,
      receipt,
    };
  }

  /**
   * Server-to-server gateway webhook. Every check must pass before any
   * invoice is settled; anything else is rejected and logged.
   */
  async processGatewayWebhook(
    headers: Record<string, any>,
    payload: DigitalTuitionWebhookDto | any,
    rawSignature?: string,
  ) {
    const secret = this.configService.get<string>('PAYMOB_HMAC_SECRET')?.trim();
    if (!secret) {
      // Fail closed: without a configured secret nothing can be trusted.
      this.logger.error('Tuition webhook received but PAYMOB_HMAC_SECRET is not configured');
      throw new UnauthorizedException('بوابة الدفع غير مهيأة لاستقبال تأكيدات السداد');
    }

    const signature =
      rawSignature ||
      headers['x-gateway-signature'] ||
      headers['x-hmac-sha512'] ||
      headers['hmac'] ||
      '';

    if (!signature || !this.verifyHmacSignature(signature, payload)) {
      throw new UnauthorizedException('توقيع بوابة الدفع غير صحيح');
    }

    const obj = payload?.obj;
    const intentId = obj?.order?.merchant_order_id || obj?.merchant_order_id;
    if (!obj || !intentId) {
      throw new BadRequestException('بيانات تأكيد الدفع غير مكتملة');
    }

    // HMAC already verified above. Resolve the intent under a narrow
    // system scope, then process everything scoped to its school.
    const findIntent = () =>
      this.prisma.feePaymentIntents.findUnique({
        where: { id: String(intentId) },
      });
    const intent = this.tenantContext
      ? await this.tenantContext.runAsSystem(
          findIntent,
          'tuition webhook intent lookup after HMAC verification',
        )
      : await findIntent();
    if (!intent) {
      this.logger.warn(`Tuition webhook for unknown intent: ${intentId}`);
      throw new NotFoundException('عملية الدفع غير موجودة');
    }

    if (this.tenantContext && intent.schoolId) {
      return this.tenantContext.run(intent.schoolId, () =>
        this.processVerifiedWebhookInternal(payload, obj, intent),
      );
    }
    return this.processVerifiedWebhookInternal(payload, obj, intent);
  }

  private async processVerifiedWebhookInternal(payload: any, obj: any, intent: any) {
    const externalEventId = String(obj.id ?? '');
    const log = await this.prisma.gatewayWebhookLogs.create({
      data: {
        schoolId: intent.schoolId,
        provider: GatewayProvider.Paymob,
        eventType: payload?.type || 'PAYMENT_TRANSACTION',
        externalEventId: externalEventId || null,
        headers: { 'x-gateway-signature': 'present' } as any,
        payload: payload as any,
        signatureValid: true,
        status: GatewayWebhookStatus.Received,
      },
    });

    const reject = async (reason: string, message: string) => {
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: log.id },
        data: { status: GatewayWebhookStatus.Failed, errorReason: reason, processedAt: new Date() },
      });
      throw new BadRequestException(message);
    };

    // The webhook must reference the exact gateway order we created for
    // this intent; an intent without a real order can never be settled here.
    if (!intent.providerReference || String(obj.order?.id ?? '') !== intent.providerReference) {
      await reject('Gateway order mismatch', 'تأكيد الدفع لا يطابق عملية الدفع المطلوبة');
    }

    const isTrue = (value: unknown) => value === true || value === 'true';

    // Refund/void webhook: reverse the settled payments (or release the
    // unapplied credit) instead of ignoring the money movement.
    if (isTrue(obj.is_refunded) || isTrue(obj.is_voided)) {
      const refundAmount = Number(obj.amount_cents) / 100;
      const schoolCurrency = await resolveSchoolCurrency(this.prisma, intent.schoolId);
      if (
        !Number.isFinite(refundAmount) ||
        refundAmount <= 0 ||
        String(obj.currency || '').toUpperCase() !== schoolCurrency
      ) {
        await reject('Refund amount or currency mismatch', 'مبلغ أو عملة الاسترداد لا تطابق العملية');
      }
      const reversed = await this.applyGatewayRefund(
        intent,
        refundAmount,
        `wh-refund-${externalEventId}`,
        'استرداد من بوابة الدفع',
      );
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: log.id },
        data: { status: GatewayWebhookStatus.Processed, processedAt: new Date() },
      });
      return { received: true, status: 'REFUNDED', intentId: intent.id, ...reversed };
    }

    const successful =
      isTrue(obj.success) &&
      !isTrue(obj.pending) &&
      !isTrue(obj.is_auth) &&
      !isTrue(obj.is_refunded) &&
      !isTrue(obj.is_voided) &&
      !isTrue(obj.error_occured);

    if (!successful) {
      if (intent.status === FeePaymentIntentStatus.PENDING) {
        await this.prisma.feePaymentIntents.update({
          where: { id: intent.id },
          data: {
            status: FeePaymentIntentStatus.FAILED,
            failedReason: obj.data?.message || 'Gateway payment declined',
          },
        });
      }
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: log.id },
        data: { status: GatewayWebhookStatus.Processed, processedAt: new Date() },
      });
      return { received: true, status: 'FAILED' };
    }

    // Amount and currency must match the intent exactly.
    const expectedCents = Math.round(Number(intent.amount) * 100);
    const paidCents = Number(obj.amount_cents);
    const schoolCurrency = await resolveSchoolCurrency(this.prisma, intent.schoolId);
    if (
      !Number.isFinite(paidCents) ||
      paidCents !== expectedCents ||
      String(obj.currency || '').toUpperCase() !== schoolCurrency
    ) {
      await reject('Amount or currency mismatch', 'مبلغ أو عملة تأكيد الدفع لا تطابق المستحق');
    }

    // Replay of an already-settled intent: acknowledge, never settle twice.
    if (intent.status === FeePaymentIntentStatus.CONFIRMED) {
      await this.prisma.gatewayWebhookLogs.update({
        where: { id: log.id },
        data: {
          status: GatewayWebhookStatus.Processed,
          errorReason: 'Duplicate webhook for confirmed intent',
          processedAt: new Date(),
        },
      });
      return {
        received: true,
        status: 'CONFIRMED',
        intentId: intent.id,
        confirmedPaymentId: intent.confirmedPaymentId,
        duplicate: true,
      };
    }
    if (
      intent.status !== FeePaymentIntentStatus.PENDING &&
      intent.status !== FeePaymentIntentStatus.EXPIRED &&
      intent.status !== FeePaymentIntentStatus.FAILED
    ) {
      await reject(`Intent not settleable: ${intent.status}`, 'عملية الدفع لم تعد قابلة للتأكيد');
    }

    const confirmed = await this.feesFinanceService.confirmAudiencePaymentIntent(
      intent.id,
      intent.schoolId,
      intent.studentId,
      intent.requestedByUserId || 'system-webhook',
      {
        gatewayVerified: true,
        idempotencyKey: `wh_${intent.id}_${externalEventId}`,
        // Keep the gateway ORDER id as the intent reference so webhook
        // replays still match; the transaction id lives in the webhook log
        // and the confirm idempotency key.
        providerReference: intent.providerReference ?? undefined,
        note: `Settled via verified gateway webhook (transaction ${externalEventId})`,
      },
    );

    await this.prisma.gatewayWebhookLogs.update({
      where: { id: log.id },
      data: { status: GatewayWebhookStatus.Processed, processedAt: new Date() },
    });

    return {
      received: true,
      status: 'CONFIRMED',
      intentId: intent.id,
      confirmedPaymentId: confirmed.confirmedPaymentId,
    };
  }

  /**
   * Moyasar webhook (mada / Apple Pay / card). Fail-closed: shared
   * secret_token must verify, then the payment is re-fetched from Moyasar
   * and amount/currency/intent must match before settling. Replays of a
   * confirmed intent are acknowledged without settling twice.
   */
  async processMoyasarWebhook(payload: any) {
    if (!this.moyasarService?.configured()) {
      throw new UnauthorizedException('بوابة الدفع غير مهيأة لاستقبال تأكيدات السداد');
    }
    if (!this.moyasarService.verifyWebhookSecret(payload?.secret_token)) {
      throw new UnauthorizedException('توقيع بوابة الدفع غير صحيح');
    }
    const data = payload?.data ?? {};
    const intentId = data?.metadata?.intentId;
    const paymentId = data?.id;
    if (!intentId || !paymentId) {
      throw new BadRequestException('بيانات تأكيد الدفع غير مكتملة');
    }
    const findIntent = () =>
      this.prisma.feePaymentIntents.findUnique({ where: { id: String(intentId) } });
    const intent = this.tenantContext
      ? await this.tenantContext.runAsSystem(findIntent, 'moyasar webhook intent lookup')
      : await findIntent();
    if (!intent) throw new NotFoundException('عملية الدفع غير موجودة');

    const run = async () => {
      const log = await this.prisma.gatewayWebhookLogs.create({
        data: {
          schoolId: intent.schoolId,
          provider: GatewayProvider.Other,
          eventType: payload?.type || 'payment_paid',
          externalEventId: String(payload?.id ?? paymentId),
          headers: { 'x-gateway': 'moyasar' } as any,
          payload: { ...payload, secret_token: 'present' } as any,
          signatureValid: true,
          status: GatewayWebhookStatus.Received,
        },
      });
      const finish = async (status: GatewayWebhookStatus, errorReason?: string) =>
        this.prisma.gatewayWebhookLogs.update({
          where: { id: log.id },
          data: { status, errorReason: errorReason ?? null, processedAt: new Date() },
        });

      // Re-fetch: the webhook body alone never settles an invoice.
      const payment = await this.moyasarService!.fetchPayment(String(paymentId));
      if (!payment) {
        await finish(GatewayWebhookStatus.Failed, 'Payment re-fetch failed');
        throw new BadRequestException('تعذّر التحقق من عملية الدفع لدى البوابة');
      }
      if (String(payment.metadata?.intentId ?? '') !== intent.id) {
        await finish(GatewayWebhookStatus.Failed, 'Intent mismatch');
        throw new BadRequestException('تأكيد الدفع لا يطابق عملية الدفع المطلوبة');
      }
      if (payment.status === 'refunded') {
        const refundHalalas = Number((payment as any).refunded ?? payment.amount);
        const refundAmount = refundHalalas / 100;
        const reversed = await this.applyGatewayRefund(
          intent,
          refundAmount,
          `moy-refund-${paymentId}`,
          'استرداد من بوابة الدفع',
        );
        await finish(GatewayWebhookStatus.Processed);
        return { received: true, status: 'REFUNDED', intentId: intent.id, ...reversed };
      }
      if (payment.status !== 'paid') {
        if (intent.status === FeePaymentIntentStatus.PENDING && payment.status === 'failed') {
          await this.prisma.feePaymentIntents.update({
            where: { id: intent.id },
            data: { status: FeePaymentIntentStatus.FAILED, failedReason: 'Gateway payment declined' },
          });
        }
        await finish(GatewayWebhookStatus.Processed);
        return { received: true, status: String(payment.status).toUpperCase() };
      }
      const expectedHalalas = Math.round(Number(intent.amount) * 100);
      const schoolCurrency = await resolveSchoolCurrency(this.prisma, intent.schoolId);
      if (
        Number(payment.amount) !== expectedHalalas ||
        String(payment.currency || '').toUpperCase() !== schoolCurrency
      ) {
        await finish(GatewayWebhookStatus.Failed, 'Amount or currency mismatch');
        throw new BadRequestException('مبلغ أو عملة تأكيد الدفع لا تطابق المستحق');
      }
      if (intent.status === FeePaymentIntentStatus.CONFIRMED) {
        await finish(GatewayWebhookStatus.Processed, 'Duplicate webhook for confirmed intent');
        return {
          received: true,
          status: 'CONFIRMED',
          intentId: intent.id,
          confirmedPaymentId: intent.confirmedPaymentId,
          duplicate: true,
        };
      }
      if (
        intent.status !== FeePaymentIntentStatus.PENDING &&
        intent.status !== FeePaymentIntentStatus.EXPIRED &&
        intent.status !== FeePaymentIntentStatus.FAILED
      ) {
        await finish(GatewayWebhookStatus.Failed, `Intent not settleable: ${intent.status}`);
        throw new BadRequestException('عملية الدفع لم تعد قابلة للتأكيد');
      }
      const confirmed = await this.feesFinanceService.confirmAudiencePaymentIntent(
        intent.id,
        intent.schoolId,
        intent.studentId,
        intent.requestedByUserId || 'system-webhook',
        {
          gatewayVerified: true,
          idempotencyKey: `moy_${intent.id}_${paymentId}`,
          providerReference: intent.providerReference ?? undefined,
          note: `Settled via verified Moyasar webhook (payment ${paymentId})`,
        },
      );
      await finish(GatewayWebhookStatus.Processed);
      return {
        received: true,
        status: 'CONFIRMED',
        intentId: intent.id,
        confirmedPaymentId: confirmed.confirmedPaymentId,
      };
    };

    return this.tenantContext && intent.schoolId
      ? this.tenantContext.run(intent.schoolId, run)
      : run();
  }


  /**
   * Apply a gateway refund: reverse settled payments newest-first up to
   * the refunded amount; any remainder releases the unapplied student
   * credit. Idempotent by the reversal keys / credit state.
   */
  private async applyGatewayRefund(
    intent: any,
    refundAmount: number,
    keyPrefix: string,
    reason: string,
  ) {
    let remaining = Math.round(refundAmount * 100) / 100;
    const paymentIds: string[] = Array.isArray(intent.confirmedPaymentIds)
      ? intent.confirmedPaymentIds.filter(Boolean)
      : intent.confirmedPaymentId
        ? [intent.confirmedPaymentId]
        : [];
    const reversedPaymentIds: string[] = [];
    for (const paymentId of [...paymentIds].reverse()) {
      if (remaining <= 0) break;
      const payment = await this.prisma.feePayments.findFirst({
        where: { id: paymentId, schoolId: intent.schoolId },
        select: { amount: true, reversedAmount: true },
      });
      if (!payment) continue;
      const available =
        Math.round((Number(payment.amount) - Number(payment.reversedAmount)) * 100) / 100;
      if (available <= 0) continue;
      const take = Math.min(available, remaining);
      await this.feesFinanceService.reversePayment(
        paymentId,
        {
          amount: take,
          reason,
          idempotencyKey: `${keyPrefix}:${paymentId}`.slice(0, 120),
        },
        { id: intent.requestedByUserId || null, roles: ['Admin'], schoolId: intent.schoolId },
        intent.schoolId,
      );
      reversedPaymentIds.push(paymentId);
      remaining = Math.round((remaining - take) * 100) / 100;
    }
    let releasedCredit = 0;
    if (remaining > 0) {
      const credit = await this.prisma.feeStudentCredits.findFirst({
        where: {
          schoolId: intent.schoolId,
          sourceKey: `gateway-unapplied:${intent.id}`,
          remainingAmount: { gt: 0 },
        },
      });
      if (credit) {
        releasedCredit = Math.min(Number(credit.remainingAmount), remaining);
        const nextRemaining =
          Math.round((Number(credit.remainingAmount) - releasedCredit) * 100) / 100;
        await this.prisma.feeStudentCredits.update({
          where: { id: credit.id },
          data: {
            remainingAmount: nextRemaining,
            status: nextRemaining <= 0 ? 'REFUNDED' : 'PARTIALLY_APPLIED',
            auditMeta: {
              ...((credit.auditMeta as any) || {}),
              refundedAmount: releasedCredit,
              refundedAt: new Date().toISOString(),
              refundKey: keyPrefix,
            },
          },
        });
        remaining = Math.round((remaining - releasedCredit) * 100) / 100;
      }
    }
    return { reversedPaymentIds, releasedCredit, unappliedRefundAmount: remaining };
  }

  /** Paymob HMAC-SHA512 over the documented concatenated fields. */
  public verifyHmacSignature(signature: string, payload: any): boolean {
    const secret = this.configService.get<string>('PAYMOB_HMAC_SECRET')?.trim();
    if (!secret || !signature || !payload?.obj) {
      return false;
    }
    try {
      const obj = payload.obj;
      const concatenated = [
        obj.amount_cents,
        obj.created_at,
        obj.currency,
        obj.error_occured,
        obj.has_parent_transaction,
        obj.id,
        obj.integration_id,
        obj.is_3d_secure,
        obj.is_auth,
        obj.is_capture,
        obj.is_refunded,
        obj.is_standalone_payment,
        obj.is_voided,
        obj.order?.id,
        obj.owner,
        obj.pending,
        obj.source_data?.pan,
        obj.source_data?.sub_type,
        obj.source_data?.type,
        obj.success,
      ].join('');
      const calculated = createHmac('sha512', secret).update(concatenated).digest('hex');
      const a = Buffer.from(calculated.toLowerCase());
      const b = Buffer.from(String(signature).toLowerCase());
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  private normalizePaymentMethod(method?: string): any {
    const upper = (method || '').toUpperCase();
    if (upper === 'CARD') return PaymentMethod.Card;
    if (upper === 'BANKTRANSFER' || upper === 'BANK_TRANSFER') return PaymentMethod.BankTransfer;
    return PaymentMethod.Online;
  }
}
