import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendSmsDto, MessageResult, MessageChannel } from '../message-sender.types';
import {
  httpErrorSummary,
  notConfigured,
  parseEnvBoolean,
  providerFailed,
  providerFetch,
  providerSucceeded,
} from './provider-http.util';

/**
 * Real SMS delivery, fail-closed. Supported: Twilio REST API
 * (POST /2010-04-01/Accounts/{sid}/Messages.json, HTTP Basic auth) or a
 * generic HTTPS JSON gateway (SMS_HTTP_URL + SMS_HTTP_TOKEN) for regional
 * providers: POST { to, from, message } with Bearer token, expecting 2xx
 * and optionally { id | messageId }.
 * Disabled/incomplete configuration returns NOT_CONFIGURED; no mock success.
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);
  private readonly provider: string;
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.provider = (this.configService.get<string>('SMS_PROVIDER') || '').trim().toLowerCase();
    this.enabled = parseEnvBoolean(this.configService.get('SMS_ENABLED'));
  }

  isEnabled(): boolean {
    return this.enabled && this.configurationError() === null;
  }

  describe() {
    const required =
      this.provider === 'twilio'
        ? ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER']
        : this.provider === 'http'
          ? ['SMS_HTTP_URL', 'SMS_HTTP_TOKEN', 'SMS_FROM']
          : [];
    return {
      provider: this.provider || null,
      supportedProviders: ['twilio', 'http'],
      enabled: this.enabled,
      configured: this.isEnabled(),
      missingEnvKeys: [
        ...(this.enabled ? [] : ['SMS_ENABLED']),
        ...(this.provider ? [] : ['SMS_PROVIDER']),
        ...required.filter((k) => !this.configService.get<string>(k)),
      ],
    };
  }

  configurationError(): string | null {
    if (!this.enabled) return 'SMS provider is not enabled (SMS_ENABLED)';
    if (this.provider === 'twilio') {
      const missing = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'].filter(
        (key) => !this.configService.get<string>(key),
      );
      return missing.length ? `${missing.join(', ')} not configured` : null;
    }
    if (this.provider === 'http') {
      const missing = ['SMS_HTTP_URL', 'SMS_HTTP_TOKEN', 'SMS_FROM'].filter(
        (key) => !this.configService.get<string>(key),
      );
      if (missing.length) return `${missing.join(', ')} not configured`;
      const url = this.configService.get<string>('SMS_HTTP_URL')!;
      return url.startsWith('https://') ? null : 'SMS_HTTP_URL must be https';
    }
    return `SMS_PROVIDER "${this.provider || '(empty)'}" is not a configured provider (twilio|http)`;
  }

  async send(dto: SendSmsDto): Promise<MessageResult> {
    const configError = this.configurationError();
    if (configError) return notConfigured(MessageChannel.SMS, configError);
    try {
      return this.provider === 'twilio'
        ? await this.sendViaTwilio(dto)
        : await this.sendViaHttpGateway(dto);
    } catch (error) {
      this.logger.error(`SMS send failed via ${this.provider}: ${error.message}`);
      return providerFailed(MessageChannel.SMS, this.provider, error.message);
    }
  }

  private async sendViaTwilio(dto: SendSmsDto): Promise<MessageResult> {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID')!;
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN')!;
    const response = await providerFetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: dto.recipient,
          From: this.configService.get<string>('TWILIO_FROM_NUMBER')!,
          Body: dto.message,
        }).toString(),
      },
    );
    if (!response.ok) {
      return providerFailed(MessageChannel.SMS, 'twilio', httpErrorSummary('Twilio SMS', response));
    }
    return providerSucceeded(MessageChannel.SMS, 'twilio', response.json?.sid);
  }

  private async sendViaHttpGateway(dto: SendSmsDto): Promise<MessageResult> {
    const response = await providerFetch(this.configService.get<string>('SMS_HTTP_URL')!, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.configService.get<string>('SMS_HTTP_TOKEN')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: dto.recipient,
        from: this.configService.get<string>('SMS_FROM'),
        message: dto.message,
      }),
    });
    if (!response.ok) {
      return providerFailed(MessageChannel.SMS, 'http', httpErrorSummary('SMS gateway', response));
    }
    return providerSucceeded(MessageChannel.SMS, 'http', response.json?.id || response.json?.messageId);
  }
}
