import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { SendEmailDto, MessageResult, MessageChannel } from '../message-sender.types';
import {
  httpErrorSummary,
  notConfigured,
  parseEnvBoolean,
  providerFailed,
  providerFetch,
  providerSucceeded,
} from './provider-http.util';

/**
 * Real email delivery, fail-closed:
 * - EMAIL_ENABLED must be explicitly true and EMAIL_PROVIDER one of
 *   sendgrid | smtp with complete credentials, otherwise the result is
 *   NOT_CONFIGURED and nothing is claimed sent. There is no mock success.
 * - SendGrid: POST https://api.sendgrid.com/v3/mail/send (Bearer key).
 * - SMTP: nodemailer with SMTP_HOST/PORT/USER/PASS (+SMTP_SECURE).
 */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private readonly provider: string;
  private readonly enabled: boolean;
  private readonly defaultFromEmail: string;
  private readonly defaultFromName: string;

  constructor(private readonly configService: ConfigService) {
    this.provider = (this.configService.get<string>('EMAIL_PROVIDER') || '').trim().toLowerCase();
    this.enabled = parseEnvBoolean(this.configService.get('EMAIL_ENABLED'));
    this.defaultFromEmail = this.configService.get<string>('EMAIL_FROM_ADDRESS') || '';
    this.defaultFromName = this.configService.get<string>('EMAIL_FROM_NAME', 'School System');
  }

  isEnabled(): boolean {
    return this.enabled && this.configurationError() === null;
  }

  describe() {
    const required =
      this.provider === 'sendgrid'
        ? ['SENDGRID_API_KEY', 'EMAIL_FROM_ADDRESS']
        : this.provider === 'smtp'
          ? ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM_ADDRESS']
          : ['EMAIL_FROM_ADDRESS'];
    return {
      provider: this.provider || null,
      supportedProviders: ['sendgrid', 'smtp'],
      enabled: this.enabled,
      configured: this.isEnabled(),
      missingEnvKeys: [
        ...(this.enabled ? [] : ['EMAIL_ENABLED']),
        ...(this.provider ? [] : ['EMAIL_PROVIDER']),
        ...required.filter((k) => !this.configService.get<string>(k)),
      ],
    };
  }

  configurationError(): string | null {
    if (!this.enabled) return 'Email provider is not enabled (EMAIL_ENABLED)';
    if (!this.defaultFromEmail) return 'EMAIL_FROM_ADDRESS is not configured';
    if (this.provider === 'sendgrid') {
      return this.configService.get<string>('SENDGRID_API_KEY')
        ? null
        : 'SENDGRID_API_KEY is not configured';
    }
    if (this.provider === 'smtp') {
      const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter(
        (key) => !this.configService.get<string>(key),
      );
      return missing.length ? `${missing.join(', ')} not configured` : null;
    }
    return `EMAIL_PROVIDER "${this.provider || '(empty)'}" is not a configured provider (sendgrid|smtp)`;
  }

  async send(dto: SendEmailDto): Promise<MessageResult> {
    const configError = this.configurationError();
    if (configError) return notConfigured(MessageChannel.EMAIL, configError);
    try {
      return this.provider === 'sendgrid'
        ? await this.sendViaSendGrid(dto)
        : await this.sendViaSmtp(dto);
    } catch (error) {
      this.logger.error(`Email send failed via ${this.provider}: ${error.message}`);
      return providerFailed(MessageChannel.EMAIL, this.provider, error.message);
    }
  }

  private async sendViaSendGrid(dto: SendEmailDto): Promise<MessageResult> {
    const response = await providerFetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.configService.get<string>('SENDGRID_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: dto.recipient }] }],
        from: { email: this.defaultFromEmail, name: dto.fromName || this.defaultFromName },
        subject: dto.subject,
        content: [
          { type: 'text/plain', value: dto.message },
          ...(dto.htmlContent ? [{ type: 'text/html', value: dto.htmlContent }] : []),
        ],
      }),
    });
    if (!response.ok) {
      return providerFailed(MessageChannel.EMAIL, 'sendgrid', httpErrorSummary('SendGrid', response));
    }
    return providerSucceeded(
      MessageChannel.EMAIL,
      'sendgrid',
      response.headers.get('x-message-id') || undefined,
    );
  }

  private async sendViaSmtp(dto: SendEmailDto): Promise<MessageResult> {
    const port = Number(this.configService.get('SMTP_PORT') || 587);
    const transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST'),
      port,
      secure: parseEnvBoolean(this.configService.get('SMTP_SECURE'), port === 465),
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });
    const result = await transporter.sendMail({
      from: `"${dto.fromName || this.defaultFromName}" <${this.defaultFromEmail}>`,
      to: dto.recipient,
      subject: dto.subject,
      text: dto.message,
      html: dto.htmlContent,
    });
    return providerSucceeded(MessageChannel.EMAIL, 'smtp', result.messageId);
  }
}
