import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

/**
 * Moyasar (Saudi gateway: mada, Apple Pay, cards) hosted-invoice checkout.
 *
 * Fail-closed: without MOYASAR_SECRET_KEY + MOYASAR_WEBHOOK_SECRET nothing
 * is created and no URL is fabricated. Settlement is never taken from the
 * browser redirect: the webhook must carry the shared secret_token
 * (constant-time compared; Moyasar has no HMAC header) AND the payment is
 * re-fetched from Moyasar with the secret key before any invoice settles.
 */
@Injectable()
export class MoyasarService {
  private readonly logger = new Logger(MoyasarService.name);

  constructor(private readonly configService: ConfigService) {}

  configured(): boolean {
    return Boolean(
      this.configService.get<string>('MOYASAR_SECRET_KEY')?.trim() &&
        this.configService.get<string>('MOYASAR_WEBHOOK_SECRET')?.trim(),
    );
  }

  private baseUrl(): string {
    return (
      this.configService.get<string>('MOYASAR_BASE_URL')?.trim() ||
      'https://api.moyasar.com/v1'
    ).replace(/\/$/, '');
  }

  private authHeader(): string {
    const key = this.configService.get<string>('MOYASAR_SECRET_KEY')!.trim();
    return `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
  }

  async createInvoice(input: {
    intentId: string;
    amount: number;
    currency: string;
    description: string;
    callbackUrl?: string;
  }): Promise<{ providerOrderId: string; checkoutUrl: string }> {
    if (!this.configured()) {
      throw new ServiceUnavailableException('بوابة الدفع غير مهيأة');
    }
    const response = await fetch(`${this.baseUrl()}/invoices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: this.authHeader(),
      },
      body: JSON.stringify({
        amount: Math.round(input.amount * 100),
        currency: input.currency,
        description: input.description,
        callback_url: input.callbackUrl || undefined,
        metadata: { intentId: input.intentId, domain: 'tuition-fees' },
      }),
    });
    const json: any = await response.json().catch(() => null);
    if (!response.ok || !json?.id || !json?.url) {
      this.logger.error(`Moyasar invoice creation failed: HTTP ${response.status}`);
      throw new ServiceUnavailableException(
        'تعذّر بدء الدفع الإلكتروني الآن. لم يتم خصم أي مبلغ؛ حاول مرة أخرى أو سدّد لدى إدارة المدرسة.',
      );
    }
    return { providerOrderId: String(json.id), checkoutUrl: String(json.url) };
  }

  /** Constant-time shared-secret check for the webhook body. */
  verifyWebhookSecret(secretToken: unknown): boolean {
    const expected = this.configService.get<string>('MOYASAR_WEBHOOK_SECRET')?.trim();
    if (!expected || typeof secretToken !== 'string' || !secretToken) return false;
    const a = Buffer.from(expected);
    const b = Buffer.from(secretToken);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  /** Re-fetch the payment server-side; the webhook body alone never settles. */
  async fetchPayment(paymentId: string): Promise<any | null> {
    if (!this.configured()) return null;
    const response = await fetch(
      `${this.baseUrl()}/payments/${encodeURIComponent(paymentId)}`,
      { headers: { Accept: 'application/json', Authorization: this.authHeader() } },
    );
    if (!response.ok) return null;
    return response.json().catch(() => null);
  }
}
