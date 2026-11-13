import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SendWhatsAppDto,
  MessageResult,
  MessageStatus,
  MessageChannel,
} from '../message-sender.types';

/**
 * WhatsApp Provider Service
 * Handles sending WhatsApp messages via configured provider (Twilio, Meta, etc.)
 */
@Injectable()
export class WhatsAppProvider {
  private readonly logger = new Logger(WhatsAppProvider.name);
  private readonly provider: string;
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.provider = this.configService.get<string>('WHATSAPP_PROVIDER', 'mock');
    this.enabled = this.configService.get<boolean>('WHATSAPP_ENABLED', false);
  }

  /**
   * Check if WhatsApp provider is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Send WhatsApp message
   */
  async send(dto: SendWhatsAppDto): Promise<MessageResult> {
    if (!this.enabled) {
      return {
        status: MessageStatus.FAILED,
        channel: MessageChannel.WHATSAPP,
        error: 'WhatsApp provider is not enabled',
        timestamp: new Date(),
      };
    }

    try {
      switch (this.provider) {
        case 'twilio':
          return await this.sendViaTwilio(dto);
        case 'meta':
          return await this.sendViaMeta(dto);
        case 'mock':
        default:
          return await this.sendViaMock(dto);
      }
    } catch (error) {
      this.logger.error(`Failed to send WhatsApp: ${error.message}`, error.stack);
      return {
        status: MessageStatus.FAILED,
        channel: MessageChannel.WHATSAPP,
        error: error.message,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Send via Twilio WhatsApp
   * TODO: Implement Twilio SDK integration
   */
  private async sendViaTwilio(dto: SendWhatsAppDto): Promise<MessageResult> {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    const fromNumber = this.configService.get<string>('TWILIO_WHATSAPP_NUMBER');

    if (!accountSid || !authToken || !fromNumber) {
      throw new InternalServerErrorException('Twilio WhatsApp credentials not configured');
    }

    // TODO: Add Twilio SDK and implement actual sending
    // const client = require('twilio')(accountSid, authToken);
    // const message = await client.messages.create({
    //   body: dto.message,
    //   from: `whatsapp:${fromNumber}`,
    //   to: `whatsapp:${dto.recipient}`,
    // });

    this.logger.log(
      `[TWILIO WHATSAPP] Would send to ${dto.recipient}: ${dto.message.substring(0, 50)}...`,
    );

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.WHATSAPP,
      messageId: `twilio-wa-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'twilio' },
    };
  }

  /**
   * Send via Meta WhatsApp Business API
   * TODO: Implement Meta Graph API integration
   */
  private async sendViaMeta(dto: SendWhatsAppDto): Promise<MessageResult> {
    const accessToken = this.configService.get<string>('META_WHATSAPP_TOKEN');
    const phoneNumberId = this.configService.get<string>('META_WHATSAPP_PHONE_ID');

    if (!accessToken || !phoneNumberId) {
      throw new InternalServerErrorException('Meta WhatsApp credentials not configured');
    }

    // TODO: Add HTTP client and implement actual sending
    // const response = await axios.post(
    //   `https://graph.facebook.com/v17.0/${phoneNumberId}/messages`,
    //   {
    //     messaging_product: 'whatsapp',
    //     to: dto.recipient,
    //     type: dto.templateName ? 'template' : 'text',
    //     text: dto.templateName ? undefined : { body: dto.message },
    //     template: dto.templateName ? {
    //       name: dto.templateName,
    //       language: { code: 'ar' },
    //       components: dto.templateParams ? [{ type: 'body', parameters: dto.templateParams.map(p => ({ type: 'text', text: p })) }] : undefined,
    //     } : undefined,
    //   },
    //   { headers: { Authorization: `Bearer ${accessToken}` } }
    // );

    this.logger.log(
      `[META WHATSAPP] Would send to ${dto.recipient}: ${dto.message.substring(0, 50)}...`,
    );

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.WHATSAPP,
      messageId: `meta-wa-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'meta' },
    };
  }

  /**
   * Mock send for development/testing
   */
  private async sendViaMock(dto: SendWhatsAppDto): Promise<MessageResult> {
    this.logger.log(`[MOCK WHATSAPP] To: ${dto.recipient}`);
    this.logger.log(`[MOCK WHATSAPP] Message: ${dto.message}`);
    if (dto.templateName) {
      this.logger.log(`[MOCK WHATSAPP] Template: ${dto.templateName}`);
    }

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.WHATSAPP,
      messageId: `mock-wa-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'mock', message: dto.message },
    };
  }
}
