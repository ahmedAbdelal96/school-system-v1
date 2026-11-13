/**
 * ============================================================================
 * NOTIFICATION HANDLERS BARREL EXPORT
 * ============================================================================
 *
 * Central export point for all domain-specific notification handlers.
 * Each handler is responsible for a specific domain's notifications.
 * ============================================================================
 */

// Base handler (abstract)
import { BaseNotificationHandler } from './base-notification.handler';

// Domain handlers
import { GradeNotificationHandler } from './grade-notification.handler';
import { HomeworkNotificationHandler } from './homework-notification.handler';
import { AttendanceNotificationHandler } from './attendance-notification.handler';
import { ActivityAttendanceNotificationHandler } from './activity-attendance-notification.handler';
import { ExamNotificationHandler } from './exam-notification.handler';
import { TransportNotificationHandler } from './transport-notification.handler';
import { AnnouncementNotificationHandler } from './announcement-notification.handler';
import { PaymentNotificationHandler } from './payment-notification.handler';
import { MessageNotificationHandler } from './message-notification.handler';

// Re-export all handlers
export { BaseNotificationHandler };
export { GradeNotificationHandler };
export { HomeworkNotificationHandler };
export { AttendanceNotificationHandler };
export { ActivityAttendanceNotificationHandler };
export { ExamNotificationHandler };
export { TransportNotificationHandler };
export { AnnouncementNotificationHandler };
export { PaymentNotificationHandler };
export { MessageNotificationHandler };

/**
 * Array of all handler classes for module registration
 */
export const NotificationHandlers = [
  GradeNotificationHandler,
  HomeworkNotificationHandler,
  AttendanceNotificationHandler,
  ActivityAttendanceNotificationHandler,
  ExamNotificationHandler,
  TransportNotificationHandler,
  AnnouncementNotificationHandler,
  PaymentNotificationHandler,
  MessageNotificationHandler,
] as const;
