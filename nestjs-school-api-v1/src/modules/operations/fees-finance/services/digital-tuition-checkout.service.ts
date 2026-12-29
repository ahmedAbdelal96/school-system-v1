import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { assertCurrencyMatches, resolveSchoolCurrency } from '../../../../common/finance/school-currency';
import { FeesFinanceService } from '../fees-finance.service';
import {
  CreateDigitalCheckoutSessionDto,
  DigitalCheckoutSessionResponseDto,
  DigitalTuitionWebhookDto,
  ConfirmAudiencePaymentIntentDto,
} from '../dto/fees-finance.dto';
import {
  FeePaymentIntentStatus,
  GatewayProvider,
  GatewayWebhookStatus,
  PaymentMethod,
} from '@prisma/client';

@Injectable()
export class DigitalTuitionCheckoutService {
  private readonly logger = new Logger(DigitalTuitionCheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly feesFinanceService: FeesFinanceService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Creates a 1-click digital checkout session for a parent settling student tuition invoices
   */
  async createCheckoutSession(
    parentUserId: string,
    schoolId: string,
    dto: CreateDigitalCheckoutSessionDto,
  ): Promise<DigitalCheckoutSessionResponseDto> {
    if (!dto.studentId) {
      throw new BadRequestException('studentId is required for digital checkout');
    }
    if (!dto.invoiceIds || !dto.invoiceIds.length) {
      throw new BadRequestException('At least one invoice ID must be selected for payment');
    }

    // 1. Verify parent-child linkage
    await this.feesFinanceService.assertParentChildLink(parentUserId, dto.studentId, schoolId);

    // 2. Fetch and validate invoices
    const invoices = await this.prisma.feeInvoices.findMany({
      where: {
        schoolId,
        studentId: dto.studentId,
        id: { in: dto.invoiceIds },
        isVoided: false,
      },
    });

    if (invoices.length !== dto.invoiceIds.length) {
      throw new BadRequestException('One or more selected invoices are invalid or no longer available');
    }

    let payableTotal = 0;
    for (const inv of invoices) {
      if (inv.isLocked) {
        throw new BadRequestException(`Invoice ${inv.invoiceNumber} is locked and cannot be paid`);
      }
      const balance = Number(inv.balanceAmount);
      if (balance <= 0 || inv.status === 'Paid') {
        throw new BadRequestException(`Invoice ${inv.invoiceNumber} is already fully paid`);
      }
      payableTotal += balance;
    }

    // Verify requested amount matches payable balance (or is a valid partial payment)
    const requestedAmount = Number(dto.amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      throw new BadRequestException('Payment amount must be a positive number');
    }

    if (requestedAmount > payableTotal) {
      throw new BadRequestException(
        `Requested amount (${requestedAmount}) exceeds total outstanding balance (${payableTotal})`,
      );
    }

    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    assertCurrencyMatches(currency, dto.currency);
    // 3. Create or resolve payment intent via FeesFinanceService
    const idempotencyKey =
      dto.idempotencyKey?.trim() ||
      `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const intent = await this.feesFinanceService.createAudiencePaymentIntent(
      dto.studentId,
      schoolId,
      parentUserId,
      {
        invoiceIds: dto.invoiceIds,
        amount: requestedAmount,
        method: this.normalizePaymentMethod(dto.method),
        idempotencyKey,
      },
    );

    // 4. Generate checkout URL
    const checkoutUrl = await this.buildCheckoutUrl({
      schoolId,
      parentUserId,
      studentId: dto.studentId,
      intentId: intent.id,
      amount: requestedAmount,
      currency,
      returnUrl: dto.returnUrl,
    });

    return {
      intentId: intent.id,
      checkoutUrl,
      amount: requestedAmount,
      currency,
      status: intent.status,
      expiresAt: intent.expiresAt ? new Date(intent.expiresAt) : new Date(Date.now() + 15 * 60 * 1000),
      providerReference: intent.id,
    };
  }

  /**
   * Retrieves checkout session details and receipt information if confirmed
   */
  async getCheckoutSession(intentId: string, schoolId: string, parentUserId?: string) {
    const intent = await this.prisma.feePaymentIntents.findFirst({
      where: { id: intentId, schoolId },
      include: {
        confirmedPayment: true,
      },
    });

    if (!intent) {
      throw new NotFoundException('Checkout session not found');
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
        currency: intent.confirmedPayment.currency || await resolveSchoolCurrency(this.prisma, schoolId),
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
   * Processes server-to-server gateway webhooks with cryptographic HMAC signature validation
   */
  async processGatewayWebhook(
    headers: Record<string, any>,
    payload: DigitalTuitionWebhookDto | any,
    rawSignature?: string,
  ) {
    const signature =
      rawSignature ||
      headers['x-gateway-signature'] ||
      headers['x-hmac-sha512'] ||
      headers['hmac'] ||
      '';

    const intentId =
      payload?.intentId ||
      payload?.obj?.order?.merchant_order_id ||
      payload?.obj?.merchant_order_id ||
      payload?.merchant_order_id ||
      payload?.data?.intentId;

    if (!intentId) {
      throw new BadRequestException('Webhook payload does not contain a recognizable intent identifier');
    }

    const intent = await this.prisma.feePaymentIntents.findUnique({
      where: { id: intentId },
    });

    if (!intent) {
      this.logger.warn(`Received webhook for non-existent intent: ${intentId}`);
      throw new NotFoundException(`Intent ${intentId} not found`);
    }

    // Verify HMAC signature
    const isSignatureValid = this.verifyHmacSignature(signature, payload);

    // Audit log webhook transaction
    await this.prisma.gatewayWebhookLogs.create({
      data: {
        schoolId: intent.schoolId,
        provider: GatewayProvider.Paymob,
        eventType: payload?.type || 'PAYMENT_TRANSACTION',
        externalEventId: String(payload?.obj?.id || payload?.transactionId || Date.now()),
        headers: headers as any,
        payload: payload as any,
        signatureValid: isSignatureValid,
        status: isSignatureValid ? GatewayWebhookStatus.Processed : GatewayWebhookStatus.Failed,
        errorReason: isSignatureValid ? null : 'Invalid HMAC signature',
      },
    });

    if (!isSignatureValid) {
      throw new UnauthorizedException('Invalid gateway webhook signature');
    }

    // Check payment success status
    const isSuccessful =
      payload?.success === true ||
      payload?.obj?.success === true ||
      payload?.obj?.data?.message === 'Approved' ||
      payload?.data?.status === 'SUCCESS';

    if (!isSuccessful) {
      await this.prisma.feePaymentIntents.update({
        where: { id: intent.id },
        data: {
          status: FeePaymentIntentStatus.FAILED,
          failedReason: payload?.obj?.data?.message || payload?.errorReason || 'Gateway payment declined',
        },
      });
      return { received: true, status: 'FAILED' };
    }

    // Confirm intent and create double-entry General Ledger journal
    const confirmKey = `wh_${intent.id}_${payload?.obj?.id || Date.now()}`;
    const confirmed = await this.feesFinanceService.confirmAudiencePaymentIntent(
      intent.id,
      intent.schoolId,
      intent.studentId,
      intent.requestedByUserId || 'system-webhook',
      {
        idempotencyKey: confirmKey,
        providerReference: String(payload?.obj?.id || payload?.transactionId || intent.id),
        note: 'Settled via 1-Click Digital Checkout Webhook',
      },
    );

    return {
      received: true,
      status: 'CONFIRMED',
      intentId: intent.id,
      confirmedPaymentId: confirmed.confirmedPaymentId,
    };
  }

  /**
   * Helper: validates HMAC signature using SHA-512
   */
  public verifyHmacSignature(signature: string, payload: any): boolean {
    const secret = this.configService.get<string>('PAYMOB_HMAC_SECRET')?.trim();
    // In local sandbox / testing without configured secret, allow simulation signatures
    if (!secret) {
      return true;
    }

    if (!signature) {
      return false;
    }

    try {
      // Standard Paymob HMAC calculation concatenates sorted key values
      let concatenated = '';
      if (payload?.obj) {
        const obj = payload.obj;
        concatenated = [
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
      } else {
        concatenated = JSON.stringify(payload);
      }

      const calculated = createHmac('sha512', secret).update(concatenated).digest('hex');
      return calculated.toLowerCase() === signature.toLowerCase();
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

  private async buildCheckoutUrl(params: {
    schoolId: string;
    parentUserId: string;
    studentId: string;
    intentId: string;
    amount: number;
    currency: string;
    returnUrl?: string;
  }): Promise<string> {
    const baseUrl = this.configService.get<string>('PAYMOB_BASE_URL')?.trim();
    const iframeId = this.configService.get<string>('PAYMOB_IFRAME_ID')?.trim();

    if (baseUrl && iframeId) {
      return `${baseUrl.replace(/\/$/, '')}/api/acceptance/iframes/${iframeId}?intentId=${params.intentId}&amount=${params.amount}`;
    }

    // Default compliant digital checkout redirect bridge URL
    const frontendBase =
      this.configService.get<string>('APP_URL') ||
      this.configService.get<string>('FRONTEND_URL') ||
      'http://localhost:3000';

    const customReturn = params.returnUrl ? `&returnUrl=${encodeURIComponent(params.returnUrl)}` : '';
    return `${frontendBase}/parent/finance/checkout?intentId=${params.intentId}&studentId=${params.studentId}&amount=${params.amount}&currency=${params.currency}${customReturn}`;
  }
}
