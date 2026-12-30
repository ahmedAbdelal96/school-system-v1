import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MessageSenderService } from './message-sender.service';
import { SmsProvider } from './providers/sms.provider';
import { EmailProvider } from './providers/email.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';

/**
 * Message Sender Module
 * Global module providing SMS, Email, and WhatsApp messaging capabilities.
 * Fail-closed: a channel sends only when explicitly enabled AND fully
 * configured; otherwise results are NOT_CONFIGURED, never fake success.
 *
 * - SMS_ENABLED=true, SMS_PROVIDER=twilio (TWILIO_ACCOUNT_SID,
 *   TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) or http (SMS_HTTP_URL https,
 *   SMS_HTTP_TOKEN, SMS_FROM) for a regional JSON gateway.
 * - EMAIL_ENABLED=true, EMAIL_PROVIDER=sendgrid (SENDGRID_API_KEY) or smtp
 *   (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE);
 *   EMAIL_FROM_ADDRESS required, EMAIL_FROM_NAME optional.
 * - WHATSAPP_ENABLED=true, WHATSAPP_PROVIDER=meta (META_WHATSAPP_TOKEN,
 *   META_WHATSAPP_PHONE_ID; optional META_WHATSAPP_API_VERSION,
 *   META_WHATSAPP_TEMPLATE_LANG) or twilio (TWILIO_WHATSAPP_NUMBER).
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [MessageSenderService, SmsProvider, EmailProvider, WhatsAppProvider],
  exports: [MessageSenderService, SmsProvider, EmailProvider, WhatsAppProvider],
})
export class MessageSenderModule {}
