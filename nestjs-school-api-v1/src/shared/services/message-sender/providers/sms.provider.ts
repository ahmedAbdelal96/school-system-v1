import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendSmsDto, MessageResult, MessageStatus, MessageChannel } from '../message-sender.types';

/**
 * SMS Provider Service
 * Handles sending SMS messages via configured provider (Twilio, AWS SNS, etc.)
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);
  private readonly provider: string;
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.provider = this.configService.get<string>('SMS_PROVIDER', 'mock');
    this.enabled = this.configService.get<boolean>('SMS_ENABLED', false);
  }

  /**
   * Check if SMS provider is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Send SMS message
   */
  async send(dto: SendSmsDto): Promise<MessageResult> {
    if (!this.enabled) {
      return {
        status: MessageStatus.FAILED,
        channel: MessageChannel.SMS,
        error: 'SMS provider is not enabled',
        timestamp: new Date(),
      };
    }

    try {
      switch (this.provider) {
        case 'twilio':
          return await this.sendViaTwilio(dto);
        case 'aws-sns':
          return await this.sendViaAwsSns(dto);
        case 'mock':
        default:
          return await this.sendViaMock(dto);
      }
    } catch (error) {
      this.logger.error(`Failed to send SMS: ${error.message}`, error.stack);
      return {
        status: MessageStatus.FAILED,
        channel: MessageChannel.SMS,
        error: error.message,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Send via Twilio
   * TODO: Implement Twilio SDK integration
   */
  private async sendViaTwilio(dto: SendSmsDto): Promise<MessageResult> {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    const fromNumber = this.configService.get<string>('TWILIO_FROM_NUMBER');

    if (!accountSid || !authToken || !fromNumber) {
      throw new InternalServerErrorException('Twilio credentials not configured');
    }

    // TODO: Add Twilio SDK and implement actual sending
    // const client = require('twilio')(accountSid, authToken);
    // const message = await client.messages.create({
    //   body: dto.message,
    //   from: fromNumber,
    //   to: dto.recipient,
    // });

    this.logger.log(
      `[TWILIO] Would send SMS to ${dto.recipient}: ${dto.message.substring(0, 50)}...`,
    );

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.SMS,
      messageId: `twilio-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'twilio' },
    };
  }

  /**
   * Send via AWS SNS
   * TODO: Implement AWS SDK integration
   */
  private async sendViaAwsSns(dto: SendSmsDto): Promise<MessageResult> {
    // TODO: Add AWS SDK and implement actual sending
    // const sns = new AWS.SNS();
    // const result = await sns.publish({
    //   Message: dto.message,
    //   PhoneNumber: dto.recipient,
    // }).promise();

    this.logger.log(
      `[AWS-SNS] Would send SMS to ${dto.recipient}: ${dto.message.substring(0, 50)}...`,
    );

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.SMS,
      messageId: `aws-sns-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'aws-sns' },
    };
  }

  /**
   * Mock send for development/testing
   */
  private async sendViaMock(dto: SendSmsDto): Promise<MessageResult> {
    this.logger.log(`[MOCK SMS] To: ${dto.recipient}`);
    this.logger.log(`[MOCK SMS] Message: ${dto.message}`);

    return {
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.SMS,
      messageId: `mock-sms-${Date.now()}`,
      timestamp: new Date(),
      providerData: { provider: 'mock', message: dto.message },
    };
  }
}
