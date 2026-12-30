/**
 * Message Sender Types and Enums
 * Defines channels and DTOs for sending messages
 */

/**
 * Available message channels
 */
export enum MessageChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

/**
 * Message sending result status
 */
export enum MessageStatus {
  SUCCESS = 'success',
  FAILED = 'failed',
  PENDING = 'pending',
  QUEUED = 'queued',
  /** Provider disabled or incompletely configured. Never a delivery claim. */
  NOT_CONFIGURED = 'not-configured',
}

/**
 * Base message DTO
 */
export interface SendMessageDto {
  /** Recipient identifier (phone number for SMS/WhatsApp, email for Email) */
  recipient: string;
  /** Message content */
  message: string;
  /** Optional subject (for email) */
  subject?: string;
  /** Additional metadata */
  metadata?: Record<string, any>;
}

/**
 * SMS-specific message DTO
 */
export interface SendSmsDto extends SendMessageDto {
  /** Phone number must start with country code */
  recipient: string;
}

/**
 * Email-specific message DTO
 */
export interface SendEmailDto extends SendMessageDto {
  /** Email address */
  recipient: string;
  /** Email subject (required) */
  subject: string;
  /** HTML content (optional) */
  htmlContent?: string;
  /** From name (optional) */
  fromName?: string;
}

/**
 * WhatsApp-specific message DTO
 */
export interface SendWhatsAppDto extends SendMessageDto {
  /** Phone number with country code */
  recipient: string;
  /** Template name (for WhatsApp Business API) */
  templateName?: string;
  /** Template parameters */
  templateParams?: string[];
}

/**
 * Message sending result
 */
export interface MessageResult {
  /** Result status */
  status: MessageStatus;
  /** Channel used */
  channel: MessageChannel;
  /** External message ID (from provider) */
  messageId?: string;
  /** Error message if failed */
  error?: string;
  /** Timestamp */
  timestamp: Date;
  /** Additional provider-specific data */
  providerData?: Record<string, any>;
}

/**
 * Password notification DTO
 * Specifically for sending auto-generated passwords to users
 */
export interface SendPasswordNotificationDto {
  /** User's full name */
  fullName: string;
  /** User's phone number */
  phone?: string;
  /** User's email */
  email?: string;
  /** Auto-generated password */
  password: string;
  /** School name (for context) */
  schoolName?: string;
  /** Preferred channels (in order of priority) */
  channels: MessageChannel[];
  /** Language preference */
  language?: 'en' | 'ar';
}

/**
 * Password notification result
 */
export interface PasswordNotificationResult {
  /** Whether notification was sent successfully via at least one channel */
  success: boolean;
  /** Results per channel */
  results: MessageResult[];
  /** Which channels succeeded */
  successfulChannels: MessageChannel[];
  /** Which channels failed */
  failedChannels: MessageChannel[];
}

/**
 * Message provider configuration
 */
export interface MessageProviderConfig {
  /** Provider enabled */
  enabled: boolean;
  /** Provider-specific settings */
  settings: Record<string, any>;
}

/**
 * Message sender configuration
 */
export interface MessageSenderConfig {
  sms: MessageProviderConfig & {
    settings: {
      provider: 'twilio' | 'aws-sns' | 'vonage' | 'mock';
      accountSid?: string;
      authToken?: string;
      fromNumber?: string;
    };
  };
  email: MessageProviderConfig & {
    settings: {
      provider: 'sendgrid' | 'aws-ses' | 'smtp' | 'mock';
      apiKey?: string;
      fromEmail?: string;
      fromName?: string;
    };
  };
  whatsapp: MessageProviderConfig & {
    settings: {
      provider: 'twilio' | 'meta' | 'mock';
      accountSid?: string;
      authToken?: string;
      fromNumber?: string;
    };
  };
}
