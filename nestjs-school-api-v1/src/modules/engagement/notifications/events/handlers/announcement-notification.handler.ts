import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { AnnouncementPostedParams, EventCreatedParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * ANNOUNCEMENT NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all announcement and event-related notifications:
 * - New announcement posted
 * - New event created
 *
 * Recipients: Based on target type (school-wide, grade level, class, users)
 * ============================================================================
 */

@Injectable()
export class AnnouncementNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(AnnouncementNotificationHandler.name);
  }

  /**
   * Send notification when a new announcement is posted
   */
  async onAnnouncementPosted(params: AnnouncementPostedParams): Promise<void> {
    await this.safeExecute('announcement_posted', async () => {
      const {
        announcementId,
        title: announcementTitle,
        priority,
        targetType,
        targetIds,
        schoolId,
      } = params;

      const userIds = await this.getTargetUserIds(targetType, schoolId, targetIds);

      if (userIds.length === 0) {
        this.logger.warn(
          `No users found for announcement ${announcementId}`,
          'onAnnouncementPosted',
        );
        return;
      }

      const title = 'New Announcement';
      const titleAr = 'إعلان جديد';
      const body = announcementTitle;

      const notificationPriority = this.mapPriority(priority);

      await this.sender.notifyUsersAsync(userIds, NotificationType.Announcement, title, body, {
        schoolId,
        titleAr,
        priority: notificationPriority,
        data: { announcementId, type: 'announcement_posted' },
        actionUrl: `/announcements/${announcementId}`,
      });

      this.logger.log(
        `Announcement notification sent to ${userIds.length} users`,
        'onAnnouncementPosted',
      );
    });
  }

  /**
   * Send notification when a new event is created
   */
  async onEventCreated(params: EventCreatedParams): Promise<void> {
    await this.safeExecute('event_created', async () => {
      const { eventId, title: eventTitle, eventDate, targetType, targetIds, schoolId } = params;

      const userIds = await this.getTargetUserIds(targetType, schoolId, targetIds);

      if (userIds.length === 0) {
        this.logger.warn(`No users found for event ${eventId}`, 'onEventCreated');
        return;
      }

      const formattedDate = this.formatDate(eventDate);
      const title = 'New Event';
      const titleAr = 'فعالية جديدة';
      const body = `${eventTitle} - ${formattedDate}`;

      await this.sender.notifyUsersAsync(userIds, NotificationType.Announcement, title, body, {
        schoolId,
        titleAr,
        priority: NotificationPriority.Medium,
        data: { eventId, type: 'event_created' },
        actionUrl: `/events/${eventId}`,
      });

      this.logger.log(`Event notification sent to ${userIds.length} users`, 'onEventCreated');
    });
  }

  /**
   * Get user IDs based on target type
   */
  private async getTargetUserIds(
    targetType: string,
    schoolId: string,
    targetIds?: string[],
  ): Promise<string[]> {
    let userIds: string[] = [];

    switch (targetType) {
      case 'school':
        userIds = await this.getSchoolUserIds(schoolId);
        break;

      case 'class':
        if (targetIds && targetIds.length > 0) {
          for (const classId of targetIds) {
            const classUsers = await this.getClassUserIds(classId);
            userIds.push(...classUsers);
          }
        }
        break;

      case 'grade':
        if (targetIds && targetIds.length > 0) {
          for (const gradeId of targetIds) {
            const gradeUsers = await this.getGradeLevelUserIds(gradeId);
            userIds.push(...gradeUsers);
          }
        }
        break;

      case 'users':
        userIds = targetIds || [];
        break;

      default:
        userIds = await this.getSchoolUserIds(schoolId);
    }

    // Remove duplicates
    return [...new Set(userIds)];
  }

  /**
   * Map announcement priority to notification priority
   */
  private mapPriority(priority: string): NotificationPriority {
    switch (priority) {
      case 'urgent':
        return NotificationPriority.Urgent;
      case 'important':
        return NotificationPriority.High;
      case 'normal':
      default:
        return NotificationPriority.Medium;
    }
  }
}
