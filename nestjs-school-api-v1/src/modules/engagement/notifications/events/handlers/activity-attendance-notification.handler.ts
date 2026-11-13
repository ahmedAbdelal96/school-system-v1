import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { ActivityAttendanceParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * ACTIVITY ATTENDANCE NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all activity attendance-related notifications:
 * - Student marked present in activity
 * - Student marked absent in activity
 * - Student marked late in activity
 *
 * Recipients: Parents only (they need to know about their child's activity attendance)
 * ============================================================================
 */

@Injectable()
export class ActivityAttendanceNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(ActivityAttendanceNotificationHandler.name);
  }

  /**
   * Send notification when student's activity attendance is recorded
   */
  async onActivityAttendance(params: ActivityAttendanceParams): Promise<void> {
    await this.safeExecute('activity_attendance', async () => {
      const { studentId, studentName, activityName, date, status, attendanceId } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onActivityAttendance');
        return;
      }

      const formattedDate = this.formatDate(date);
      const { title, titleAr, body, priority } = this.getNotificationContent(
        studentName,
        activityName,
        formattedDate,
        status,
      );

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Attendance, title, body, {
        titleAr,
        priority,
        data: {
          attendanceId,
          studentId,
          activityId: params.activityId,
          type: 'activity_attendance',
          status,
        },
        actionUrl: `/parent/children/${studentId}/activities`,
      });

      this.logger.log(
        `Activity attendance notification sent for student ${studentId}, status: ${status}`,
        'onActivityAttendance',
      );
    });
  }

  // ===========================================================================
  // HELPER METHODS
  // ===========================================================================

  /**
   * Get notification content based on attendance status
   */
  private getNotificationContent(
    studentName: string,
    activityName: string,
    formattedDate: string,
    status: string,
  ): {
    title: string;
    titleAr: string;
    body: string;
    priority: NotificationPriority;
  } {
    switch (status) {
      case 'Absent':
        return {
          title: 'Activity Absence Alert',
          titleAr: 'تنبيه غياب عن النشاط',
          body: `${studentName} was absent from ${activityName} on ${formattedDate}.`,
          priority: NotificationPriority.High,
        };

      case 'Late':
        return {
          title: 'Activity Late Arrival',
          titleAr: 'تأخر عن النشاط',
          body: `${studentName} arrived late to ${activityName} on ${formattedDate}.`,
          priority: NotificationPriority.Medium,
        };

      case 'Excused':
        return {
          title: 'Activity Excused Absence',
          titleAr: 'غياب مبرر عن النشاط',
          body: `${studentName} has an excused absence from ${activityName} on ${formattedDate}.`,
          priority: NotificationPriority.Low,
        };

      case 'Present':
      default:
        return {
          title: 'Activity Attendance',
          titleAr: 'حضور النشاط',
          body: `${studentName} attended ${activityName} on ${formattedDate}.`,
          priority: NotificationPriority.Low,
        };
    }
  }
}
