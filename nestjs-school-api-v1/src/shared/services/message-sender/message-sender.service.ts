import { Injectable, Logger } from '@nestjs/common';
import { SmsProvider } from './providers/sms.provider';
import { EmailProvider } from './providers/email.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';
import {
  MessageChannel,
  MessageResult,
  MessageStatus,
  SendSmsDto,
  SendEmailDto,
  SendWhatsAppDto,
  SendPasswordNotificationDto,
  PasswordNotificationResult,
} from './message-sender.types';

/**
 * Message Sender Service
 * Unified service for sending messages via SMS, Email, and WhatsApp
 */
@Injectable()
export class MessageSenderService {
  private readonly logger = new Logger(MessageSenderService.name);

  constructor(
    private readonly smsProvider: SmsProvider,
    private readonly emailProvider: EmailProvider,
    private readonly whatsAppProvider: WhatsAppProvider,
  ) {}

  /**
   * Send SMS message
   */
  async sendSms(dto: SendSmsDto): Promise<MessageResult> {
    this.logger.log(`Sending SMS to ${dto.recipient}`);
    return this.smsProvider.send(dto);
  }

  /**
   * Send Email message
   */
  async sendEmail(dto: SendEmailDto): Promise<MessageResult> {
    this.logger.log(`Sending Email to ${dto.recipient}`);
    return this.emailProvider.send(dto);
  }

  /**
   * Send WhatsApp message
   */
  async sendWhatsApp(dto: SendWhatsAppDto): Promise<MessageResult> {
    this.logger.log(`Sending WhatsApp to ${dto.recipient}`);
    return this.whatsAppProvider.send(dto);
  }

  /**
   * Send message via specified channel
   */
  async send(
    channel: MessageChannel,
    recipient: string,
    message: string,
    options?: { subject?: string; htmlContent?: string },
  ): Promise<MessageResult> {
    switch (channel) {
      case MessageChannel.SMS:
        return this.sendSms({ recipient, message });
      case MessageChannel.EMAIL:
        return this.sendEmail({
          recipient,
          message,
          subject: options?.subject || 'Notification',
          htmlContent: options?.htmlContent,
        });
      case MessageChannel.WHATSAPP:
        return this.sendWhatsApp({ recipient, message });
      default:
        return {
          status: MessageStatus.FAILED,
          channel,
          error: `Unknown channel: ${channel}`,
          timestamp: new Date(),
        };
    }
  }

  /**
   * Send password notification to user via specified channels
   * Will try channels in order until one succeeds
   */
  async sendPasswordNotification(
    dto: SendPasswordNotificationDto,
  ): Promise<PasswordNotificationResult> {
    this.logger.log(`Sending password notification to ${dto.fullName}`);

    const results: MessageResult[] = [];
    const successfulChannels: MessageChannel[] = [];
    const failedChannels: MessageChannel[] = [];

    // Prepare messages
    const messages = this.preparePasswordMessages(dto);

    // Try each channel in order
    for (const channel of dto.channels) {
      const recipient = this.getRecipientForChannel(dto, channel);

      if (!recipient) {
        this.logger.warn(`No recipient available for channel ${channel}`);
        failedChannels.push(channel);
        results.push({
          status: MessageStatus.FAILED,
          channel,
          error: `No recipient configured for ${channel}`,
          timestamp: new Date(),
        });
        continue;
      }

      const message = dto.language === 'ar' ? messages.ar : messages.en;
      let result: MessageResult;

      switch (channel) {
        case MessageChannel.SMS:
          result = await this.sendSms({
            recipient,
            message: message.plain,
          });
          break;
        case MessageChannel.EMAIL:
          result = await this.sendEmail({
            recipient,
            subject: message.subject,
            message: message.plain,
            htmlContent: message.html,
          });
          break;
        case MessageChannel.WHATSAPP:
          result = await this.sendWhatsApp({
            recipient,
            message: message.plain,
          });
          break;
        default:
          result = {
            status: MessageStatus.FAILED,
            channel,
            error: `Unknown channel: ${channel}`,
            timestamp: new Date(),
          };
      }

      results.push(result);

      if (result.status === MessageStatus.SUCCESS) {
        successfulChannels.push(channel);
        this.logger.log(`Password notification sent successfully via ${channel}`);
      } else {
        failedChannels.push(channel);
        this.logger.warn(`Failed to send via ${channel}: ${result.error}`);
      }
    }

    return {
      success: successfulChannels.length > 0,
      results,
      successfulChannels,
      failedChannels,
    };
  }

  /** Per-channel setup status for the admin screen (no secret values). */
  channelStatus() {
    return [
      { channel: MessageChannel.WHATSAPP, ...this.whatsAppProvider.describe() },
      { channel: MessageChannel.SMS, ...this.smsProvider.describe() },
      { channel: MessageChannel.EMAIL, ...this.emailProvider.describe() },
    ];
  }

  /**
   * Check which channels are available/enabled
   */
  getAvailableChannels(): MessageChannel[] {
    const channels: MessageChannel[] = [];

    if (this.smsProvider.isEnabled()) {
      channels.push(MessageChannel.SMS);
    }
    if (this.emailProvider.isEnabled()) {
      channels.push(MessageChannel.EMAIL);
    }
    if (this.whatsAppProvider.isEnabled()) {
      channels.push(MessageChannel.WHATSAPP);
    }

    return channels;
  }

  /**
   * Get recipient identifier for a specific channel
   */
  private getRecipientForChannel(
    dto: SendPasswordNotificationDto,
    channel: MessageChannel,
  ): string | null {
    switch (channel) {
      case MessageChannel.SMS:
      case MessageChannel.WHATSAPP:
        return dto.phone || null;
      case MessageChannel.EMAIL:
        return dto.email || null;
      default:
        return null;
    }
  }

  /**
   * Prepare password notification messages in different formats
   */
  private preparePasswordMessages(dto: SendPasswordNotificationDto): {
    en: { subject: string; plain: string; html: string };
    ar: { subject: string; plain: string; html: string };
  } {
    const schoolName = dto.schoolName || 'School System';

    return {
      en: {
        subject: `Your Account Credentials - ${schoolName}`,
        plain: `Hello ${dto.fullName},

Welcome to ${schoolName}!

Your account has been created. Here are your login credentials:

Password: ${dto.password}

For security reasons, please change your password immediately after your first login.

If you did not request this account, please contact the school administration.

Best regards,
${schoolName} Team`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
    .credentials { background: white; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4F46E5; }
    .password { font-family: monospace; font-size: 18px; font-weight: bold; color: #4F46E5; }
    .warning { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Welcome to ${schoolName}!</h1>
    </div>
    <div class="content">
      <p>Hello <strong>${dto.fullName}</strong>,</p>
      <p>Your account has been created successfully. Here are your login credentials:</p>
      <div class="credentials">
        <p><strong>Password:</strong> <span class="password">${dto.password}</span></p>
      </div>
      <div class="warning">
        <strong>⚠️ Important:</strong> For security reasons, please change your password immediately after your first login.
      </div>
      <p>If you did not request this account, please contact the school administration.</p>
      <p>Best regards,<br><strong>${schoolName} Team</strong></p>
    </div>
    <div class="footer">
      <p>This is an automated message. Please do not reply to this email.</p>
    </div>
  </div>
</body>
</html>`,
      },
      ar: {
        subject: `بيانات حسابك - ${schoolName}`,
        plain: `مرحباً ${dto.fullName},

أهلاً بك في ${schoolName}!

تم إنشاء حسابك بنجاح. إليك بيانات تسجيل الدخول:

كلمة المرور: ${dto.password}

لأسباب أمنية، يرجى تغيير كلمة المرور فوراً بعد تسجيل الدخول الأول.

إذا لم تطلب إنشاء هذا الحساب، يرجى التواصل مع إدارة المدرسة.

مع أطيب التحيات،
فريق ${schoolName}`,
        html: `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; line-height: 1.8; color: #333; direction: rtl; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
    .credentials { background: white; padding: 15px; border-radius: 8px; margin: 20px 0; border-right: 4px solid #4F46E5; }
    .password { font-family: monospace; font-size: 18px; font-weight: bold; color: #4F46E5; direction: ltr; }
    .warning { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>أهلاً بك في ${schoolName}!</h1>
    </div>
    <div class="content">
      <p>مرحباً <strong>${dto.fullName}</strong>،</p>
      <p>تم إنشاء حسابك بنجاح. إليك بيانات تسجيل الدخول:</p>
      <div class="credentials">
        <p><strong>كلمة المرور:</strong> <span class="password">${dto.password}</span></p>
      </div>
      <div class="warning">
        <strong>⚠️ تنبيه:</strong> لأسباب أمنية، يرجى تغيير كلمة المرور فوراً بعد تسجيل الدخول الأول.
      </div>
      <p>إذا لم تطلب إنشاء هذا الحساب، يرجى التواصل مع إدارة المدرسة.</p>
      <p>مع أطيب التحيات،<br><strong>فريق ${schoolName}</strong></p>
    </div>
    <div class="footer">
      <p>هذه رسالة آلية. يرجى عدم الرد على هذا البريد.</p>
    </div>
  </div>
</body>
</html>`,
      },
    };
  }
}
