import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { MessageReceivedParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * MESSAGE NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all messaging-related notifications:
 * - New message received
 *
 * Recipients: Message recipient (any user type)
 * ============================================================================
 */

@Injectable()
export class MessageNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(MessageNotificationHandler.name);
  }

  /**
   * Send notification when a new message is received
   */
  async onMessageReceived(params: MessageReceivedParams): Promise<void> {
    await this.safeExecute('message_received', async () => {
      const { recipientUserId, senderName, subject, preview, messageId } = params;

      const title = 'New Message';
      const titleAr = 'رسالة جديدة';
      const previewText = preview
        ? preview.length > 50
          ? `${preview.substring(0, 50)}...`
          : preview
        : '';
      const body = `From ${senderName}: ${subject}${previewText ? ` - "${previewText}"` : ''}`;

      await this.sender.notifyUserAsync(recipientUserId, NotificationType.Message, title, body, {
        titleAr,
        priority: NotificationPriority.Medium,
        data: { messageId, type: 'message_received' },
        actionUrl: `/messages/${messageId}`,
      });

      this.logger.log(`Message notification sent to user ${recipientUserId}`, 'onMessageReceived');
    });
  }
}
