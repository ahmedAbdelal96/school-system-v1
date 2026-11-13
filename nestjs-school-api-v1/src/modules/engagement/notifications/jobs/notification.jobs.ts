import {
  NotificationType,
  NotificationPriority,
} from '../../../../shared/constants/notification.enums';

// =========================================================================
// JOB NAMES
// =========================================================================

export const NOTIFICATION_QUEUE = 'notifications';

export enum NotificationJobName {
  SEND_SINGLE = 'send-single',
  SEND_BULK = 'send-bulk',
  PROCESS_SCHEDULED = 'process-scheduled',
  DELIVER_PUSH = 'deliver-push',
  DELIVER_EMAIL = 'deliver-email',
  DELIVER_SMS = 'deliver-sms',
  DEAD_LETTER = 'dead-letter',
}

// =========================================================================
// JOB DATA INTERFACES
// =========================================================================

export interface SendSingleNotificationJob {
  userId: string;
  type: NotificationType | string;
  title: string;
  body: string;
  priority?: NotificationPriority | string;
  titleAr?: string;
  data?: Record<string, any>;
  actionUrl?: string;
  imageUrl?: string;
  scheduledFor?: string;
  expiresAt?: string;
  sendPushEnabled?: boolean;
  sendEmailEnabled?: boolean;
  sendSmsEnabled?: boolean;
  schoolId?: string;
}

export interface SendBulkNotificationJob {
  userIds: string[];
  type: NotificationType | string;
  title: string;
  body: string;
  priority?: NotificationPriority | string;
  titleAr?: string;
  data?: Record<string, any>;
  actionUrl?: string;
  imageUrl?: string;
  scheduledFor?: string;
  expiresAt?: string;
  sendPushEnabled?: boolean;
  sendEmailEnabled?: boolean;
  sendSmsEnabled?: boolean;
  schoolId?: string;
}

export interface DeliverPushJob {
  schoolId?: string | null;
  outboxEventId?: string;
  notificationId: string;
  userId: string;
  title: string;
  titleAr?: string;
  body: string;
  data?: Record<string, any>;
  actionUrl?: string;
  imageUrl?: string;
}

export interface DeliverEmailJob {
  schoolId?: string | null;
  outboxEventId?: string;
  notificationId: string;
  userId: string;
  userEmail?: string;
  title: string;
  body: string;
  actionUrl?: string;
}

export interface DeliverSmsJob {
  schoolId?: string | null;
  outboxEventId?: string;
  notificationId: string;
  userId: string;
  userPhone?: string;
  title: string;
  body: string;
}

export interface DeadLetterJob {
  outboxEventId?: string;
  sourceJobId?: string | number;
  sourceJobName?: string;
  payload?: Record<string, any>;
  errorMessage: string;
}

// =========================================================================
// JOB OPTIONS
// =========================================================================

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000, // Start with 2 seconds, then 4s, 8s
  },
  removeOnComplete: 100, // Keep last 100 completed jobs
  removeOnFail: 500, // Keep last 500 failed jobs for debugging
};

export const SCHEDULED_JOB_OPTIONS = {
  ...DEFAULT_JOB_OPTIONS,
  repeat: {
    cron: '* * * * *', // Every minute
  },
};

export const DELIVERY_JOB_OPTIONS = {
  attempts: 5,
  backoff: {
    type: 'exponential' as const,
    delay: 5000, // Start with 5 seconds for external services
  },
  removeOnComplete: 50,
  removeOnFail: 200,
};
