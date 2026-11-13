import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MessageSenderService } from './message-sender.service';
import { SmsProvider } from './providers/sms.provider';
import { EmailProvider } from './providers/email.provider';
import { WhatsAppProvider } from './providers/whatsapp.provider';

/**
 * Message Sender Module
 * Global module providing SMS, Email, and WhatsApp messaging capabilities
 *
 * Environment variables required:
 * - SMS_ENABLED: boolean (default: false)
 * - SMS_PROVIDER: 'twilio' | 'aws-sns' | 'vonage' | 'mock' (default: 'mock')
 * - EMAIL_ENABLED: boolean (default: false)
 * - EMAIL_PROVIDER: 'sendgrid' | 'aws-ses' | 'smtp' | 'mock' (default: 'mock')
 * - WHATSAPP_ENABLED: boolean (default: false)
 * - WHATSAPP_PROVIDER: 'twilio' | 'meta' | 'mock' (default: 'mock')
 *
 * Provider-specific variables (when enabled):
 * - TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, TWILIO_WHATSAPP_NUMBER
 * - SENDGRID_API_KEY
 * - EMAIL_FROM_ADDRESS, EMAIL_FROM_NAME
 * - META_WHATSAPP_TOKEN, META_WHATSAPP_PHONE_ID
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [MessageSenderService, SmsProvider, EmailProvider, WhatsAppProvider],
  exports: [MessageSenderService],
})
export class MessageSenderModule {}
