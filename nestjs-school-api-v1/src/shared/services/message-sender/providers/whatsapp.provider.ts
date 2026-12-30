import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendWhatsAppDto, MessageResult, MessageChannel } from '../message-sender.types';
import {
  httpErrorSummary,
  notConfigured,
  parseEnvBoolean,
  providerFailed,
  providerFetch,
  providerSucceeded,
} from './provider-http.util';

/**
 * Real WhatsApp delivery, fail-closed. Supported:
 * - Meta WhatsApp Business Cloud API: POST graph.facebook.com/{version}/
 *   {phoneNumberId}/messages with Bearer token; template or text payload.
 *   Proactive school messages normally require an approved template.
 * - Twilio WhatsApp via the Messages REST API (whatsapp: addressing).
 * Disabled/incomplete configuration returns NOT_CONFIGURED; no mock success.
 */
@Injectable()
export class WhatsAppProvider {
  private readonly logger = new Logger(WhatsAppProvider.name);
  private readonly provider: string;
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.provider = (this.configService.get<string>('WHATSAPP_PROVIDER') || '').trim().toLowerCase();
    this.enabled = parseEnvBoolean(this.configService.get('WHATSAPP_ENABLED'));
  }

  isEnabled(): boolean {
    return this.enabled && this.configurationError() === null;
  }

  /** Setup-screen status: names of missing env keys only, never values. */
  describe() {
    const required =
      this.provider === 'meta'
        ? ['META_WHATSAPP_TOKEN', 'META_WHATSAPP_PHONE_ID']
        : this.provider === 'twilio'
          ? ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_NUMBER']
          : [];
    return {
      provider: this.provider || null,
      supportedProviders: ['meta', 'twilio'],
      enabled: this.enabled,
      configured: this.isEnabled(),
      missingEnvKeys: [
        ...(this.enabled ? [] : ['WHATSAPP_ENABLED']),
        ...(this.provider ? [] : ['WHATSAPP_PROVIDER']),
        ...required.filter((k) => !this.configService.get<string>(k)),
      ],
    };
  }

  configurationError(): string | null {
    if (!this.enabled) return 'WhatsApp provider is not enabled (WHATSAPP_ENABLED)';
    if (this.provider === 'meta') {
      const missing = ['META_WHATSAPP_TOKEN', 'META_WHATSAPP_PHONE_ID'].filter(
        (key) => !this.configService.get<string>(key),
      );
      return missing.length ? `${missing.join(', ')} not configured` : null;
    }
    if (this.provider === 'twilio') {
      const missing = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_NUMBER'].filter(
        (key) => !this.configService.get<string>(key),
      );
      return missing.length ? `${missing.join(', ')} not configured` : null;
    }
    return `WHATSAPP_PROVIDER "${this.provider || '(empty)'}" is not a configured provider (meta|twilio)`;
  }

  async send(dto: SendWhatsAppDto): Promise<MessageResult> {
    const configError = this.configurationError();
    if (configError) return notConfigured(MessageChannel.WHATSAPP, configError);
    try {
      return this.provider === 'meta'
        ? await this.sendViaMeta(dto)
        : await this.sendViaTwilio(dto);
    } catch (error) {
      this.logger.error(`WhatsApp send failed via ${this.provider}: ${error.message}`);
      return providerFailed(MessageChannel.WHATSAPP, this.provider, error.message);
    }
  }

  private async sendViaMeta(dto: SendWhatsAppDto): Promise<MessageResult> {
    const version = this.configService.get<string>('META_WHATSAPP_API_VERSION') || 'v21.0';
    const phoneNumberId = this.configService.get<string>('META_WHATSAPP_PHONE_ID')!;
    const payload: Record<string, any> = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: dto.recipient.replace(/^\+/, ''),
    };
    if (dto.templateName) {
      payload.type = 'template';
      payload.template = {
        name: dto.templateName,
        language: { code: this.configService.get<string>('META_WHATSAPP_TEMPLATE_LANG') || 'ar' },
        ...(dto.templateParams?.length
          ? {
              components: [
                {
                  type: 'body',
                  parameters: dto.templateParams.map((text) => ({ type: 'text', text })),
                },
              ],
            }
          : {}),
      };
    } else {
      payload.type = 'text';
      payload.text = { body: dto.message };
    }
    const response = await providerFetch(
      `https://graph.facebook.com/${version}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.configService.get<string>('META_WHATSAPP_TOKEN')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
    );
    if (!response.ok) {
      return providerFailed(MessageChannel.WHATSAPP, 'meta', httpErrorSummary('Meta WhatsApp', response));
    }
    return providerSucceeded(MessageChannel.WHATSAPP, 'meta', response.json?.messages?.[0]?.id);
  }

  private async sendViaTwilio(dto: SendWhatsAppDto): Promise<MessageResult> {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID')!;
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN')!;
    const from = this.configService.get<string>('TWILIO_WHATSAPP_NUMBER')!;
    const response = await providerFetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: `whatsapp:${dto.recipient}`,
          From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
          Body: dto.message,
        }).toString(),
      },
    );
    if (!response.ok) {
      return providerFailed(MessageChannel.WHATSAPP, 'twilio', httpErrorSummary('Twilio WhatsApp', response));
    }
    return providerSucceeded(MessageChannel.WHATSAPP, 'twilio', response.json?.sid);
  }
}
