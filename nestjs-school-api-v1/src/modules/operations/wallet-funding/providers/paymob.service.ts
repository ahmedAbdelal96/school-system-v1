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
      api_key: config.apiKey,
      amount: amountInMinorUnits,
      currency: input.currency,
      integration_id: config.integrationId,
      merchant_order_id: input.intentId,
      reference: input.intentId,
      metadata: {
        schoolId: input.schoolId,
        parentUserId: input.parentUserId,
        studentId: input.studentId,
        intentId: input.intentId,
        domain: 'wallet-top-up',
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

    const providerOrderId =
      flattened.id || flattened.order_id || input.intentId;
    const checkoutUrl =
      flattened.checkout_url ||
      flattened.checkoutUrl ||
      flattened.url ||
      this.buildCheckoutUrl(config.baseUrl, config.iframeId, providerPaymentKey);

    return {
      provider: GatewayProvider.Paymob,
      providerOrderId: String(providerOrderId),
      providerPaymentKey: String(providerPaymentKey),
      providerReference: flattened.reference ? String(flattened.reference) : null,
      checkoutUrl,
      expiresAt: this.parseDate(flattened.expires_at || flattened.expiresAt),
      rawRequest: { ...payload, api_key: '[REDACTED]' },
      rawResponse: json,
    };
  }

  private resolveConfig() {
    const apiKey = this.configService.get<string>('PAYMOB_API_KEY')?.trim();
    const integrationId = this.configService.get<string>('PAYMOB_INTEGRATION_ID')?.trim();
    const baseUrl = this.configService.get<string>('PAYMOB_BASE_URL')?.trim();
    const iframeId = this.configService.get<string>('PAYMOB_IFRAME_ID')?.trim();

    const missing: string[] = [];
    if (!apiKey) missing.push('PAYMOB_API_KEY');
    if (!integrationId) missing.push('PAYMOB_INTEGRATION_ID');
    if (!baseUrl) missing.push('PAYMOB_BASE_URL');

    if (missing.length > 0) {
      throw new BadRequestException(
        `Missing Paymob configuration: ${missing.join(', ')}`,
      );
    }

    return {
      apiKey,
      integrationId: Number(integrationId),
      baseUrl: this.normalizeBaseUrl(baseUrl!),
      iframeId: iframeId ? Number(iframeId) : null,
    };
  }

  private buildIntentionEndpoint(baseUrl: string): string {
    const trimmed = baseUrl.replace(/\/+$/, '');
    return `${trimmed}/intention/`;
  }

  private buildCheckoutUrl(baseUrl: string, iframeId: number | null, paymentToken: string): string {
    const trimmed = baseUrl.replace(/\/+$/, '');
    if (iframeId) {
      return `${trimmed}/api/acceptance/iframes/${iframeId}?payment_token=${encodeURIComponent(
        paymentToken,
      )}`;
    }

    return `${trimmed}/checkout?payment_token=${encodeURIComponent(paymentToken)}`;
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
