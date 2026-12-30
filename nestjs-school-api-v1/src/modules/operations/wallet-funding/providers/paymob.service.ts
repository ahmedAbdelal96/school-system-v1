import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GatewayProvider } from '@prisma/client';

export interface PaymobCreateCheckoutInput {
  schoolId: string;
  intentId: string;
  amount: number;
  currency: string;
  parentUserId: string;
  studentId: string;
  billing: { fullName: string; email: string; phone: string };
  itemName?: string;
  domain?: string;
  /** Per-method integration id (card/fawry/wallet); defaults to PAYMOB_INTEGRATION_ID. */
  integrationId?: string;
}

export interface PaymobCreateCheckoutResult {
  provider: GatewayProvider;
  providerOrderId: string;
  providerPaymentKey: string;
  providerReference?: string | null;
  checkoutUrl: string;
  expiresAt?: Date | null;
  rawRequest: unknown;
  rawResponse: unknown;
}

type PaymobIntentResponse = {
  id?: string | number;
  intention_order_id?: string | number;
  order_id?: string | number;
  client_secret?: string;
  payment_token?: string;
  reference?: string;
  expires_at?: string;
  expiresAt?: string;
  checkout_url?: string;
  checkoutUrl?: string;
  url?: string;
  data?: {
    id?: string | number;
    order_id?: string | number;
    client_secret?: string;
    payment_token?: string;
    reference?: string;
    expires_at?: string;
    expiresAt?: string;
    checkout_url?: string;
    checkoutUrl?: string;
    url?: string;
  };
};

@Injectable()
export class PaymobService {
  private readonly logger = new Logger(PaymobService.name);

  constructor(private readonly configService: ConfigService) {}

  async createCheckoutIntent(input: PaymobCreateCheckoutInput): Promise<PaymobCreateCheckoutResult> {
    const config = this.resolveConfig();
    const endpoint = this.buildIntentionEndpoint(config.baseUrl);
    const amountInMinorUnits = Math.round(Number(input.amount) * 100);

    const payload = {
      amount: amountInMinorUnits,
      currency: input.currency,
      payment_methods: [input.integrationId?.trim() || config.integrationId],
      special_reference: input.intentId,
      items: [{ name: input.itemName || 'Student wallet top-up', amount: amountInMinorUnits, description: input.itemName || 'Student wallet top-up', quantity: 1 }],
      billing_data: {
        first_name: input.billing.fullName.split(' ')[0], last_name: input.billing.fullName.split(' ').slice(1).join(' ') || input.billing.fullName,
        email: input.billing.email, phone_number: input.billing.phone,
        apartment: 'NA', floor: 'NA', street: 'NA', building: 'NA', shipping_method: 'NA',
        postal_code: 'NA', city: 'NA', country: 'NA', state: 'NA',
      },
      extras: {
        schoolId: input.schoolId,
        parentUserId: input.parentUserId,
        studentId: input.studentId,
        intentId: input.intentId,
        domain: input.domain || 'wallet-top-up',
      },
    };

    let response: Response;
    let json: PaymobIntentResponse | any;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Token ${config.secretKey}`,
        },
        body: JSON.stringify(payload),
      });

      json = (await response.json()) as PaymobIntentResponse;
    } catch (error: any) {
      this.logger.error(`Paymob checkout request failed: ${error?.message ?? error}`);
      throw new InternalServerErrorException(
        'Paymob checkout request failed. Please try again later.',
      );
    }

    if (!response.ok) {
      const message =
        typeof json === 'object' && json
          ? (json as any).detail || (json as any).message || (json as any).error || response.statusText
          : response.statusText;
      throw new BadRequestException(`Paymob checkout request failed: ${message}`);
    }

    const flattened = this.flattenResponse(json);
    const providerPaymentKey =
      flattened.client_secret || flattened.payment_token || flattened.reference;

    if (!providerPaymentKey) {
      throw new InternalServerErrorException(
        'Paymob checkout response did not include a payment token/client secret.',
      );
    }

    const providerOrderId = flattened.intention_order_id || flattened.order_id;
    if (!providerOrderId) {
      throw new InternalServerErrorException('Paymob checkout response did not include an order ID.');
    }
    const checkoutUrl =
      flattened.checkout_url ||
      flattened.checkoutUrl ||
      flattened.url ||
      this.buildCheckoutUrl(config.baseUrl, config.publicKey, providerPaymentKey);

    return {
      provider: GatewayProvider.Paymob,
      providerOrderId: String(providerOrderId),
      providerPaymentKey: String(providerPaymentKey),
      providerReference: flattened.reference ? String(flattened.reference) : null,
      checkoutUrl,
      expiresAt: this.parseDate(flattened.expires_at || flattened.expiresAt),
      rawRequest: { ...payload, billing_data: '[REDACTED]' },
      rawResponse: json,
    };
  }

  private resolveConfig() {
    const secretKey = this.configService.get<string>('PAYMOB_SECRET_KEY')?.trim();
    const publicKey = this.configService.get<string>('PAYMOB_PUBLIC_KEY')?.trim();
    const integrationId = this.configService.get<string>('PAYMOB_INTEGRATION_ID')?.trim();
    const baseUrl = this.configService.get<string>('PAYMOB_BASE_URL')?.trim();

    const missing: string[] = [];
    if (!secretKey) missing.push('PAYMOB_SECRET_KEY');
    if (!publicKey) missing.push('PAYMOB_PUBLIC_KEY');
    if (!integrationId) missing.push('PAYMOB_INTEGRATION_ID');
    if (!baseUrl) missing.push('PAYMOB_BASE_URL');

    if (missing.length > 0) {
      throw new BadRequestException(
        `Missing Paymob configuration: ${missing.join(', ')}`,
      );
    }

    return {
      secretKey: secretKey!,
      publicKey: publicKey!,
      integrationId: Number(integrationId),
      baseUrl: this.normalizeBaseUrl(baseUrl!),
    };
  }

  private buildIntentionEndpoint(baseUrl: string): string {
    const trimmed = baseUrl.replace(/\/+$/, '');
    return `${trimmed}/v1/intention/`;
  }

  private buildCheckoutUrl(baseUrl: string, publicKey: string, paymentToken: string): string {
    const trimmed = baseUrl.replace(/\/+$/, '');
    return `${trimmed}/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(paymentToken)}`;
  }

  private normalizeBaseUrl(url: string): string {
    return url.replace(/\/+$/, '');
  }

  private flattenResponse(response: PaymobIntentResponse | unknown): Record<string, any> {
    if (!response || typeof response !== 'object') {
      return {};
    }

    const asRecord = response as PaymobIntentResponse;
    const nested = asRecord.data && typeof asRecord.data === 'object' ? asRecord.data : {};

    return {
      ...(asRecord as Record<string, any>),
      ...(nested as Record<string, any>),
    };
  }

  private parseDate(value: unknown): Date | null {
    if (!value || typeof value !== 'string') {
      return null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
}
