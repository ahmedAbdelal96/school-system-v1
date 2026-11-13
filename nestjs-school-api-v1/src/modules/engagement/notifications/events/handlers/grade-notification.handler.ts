import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { GradeCreatedParams, GradeApprovedParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * GRADE NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all grade-related notifications:
 * - New grade created
 * - Grade approved
 *
 * Recipients: Student + Parents
 * ============================================================================
 */

@Injectable()
export class GradeNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(GradeNotificationHandler.name);
  }

  /**
   * Send notification when a new grade is created
   */
  async onGradeCreated(params: GradeCreatedParams): Promise<void> {
    await this.safeExecute('grade_created', async () => {
      const {
        studentId,
        studentUserId,
        studentName,
        subjectName,
        gradeType,
        score,
        maxScore,
        gradeLabel,
        gradeId,
      } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      const title = 'New Grade Posted';
      const titleAr = 'درجة جديدة';
      const scoreText = gradeLabel
        ? `${score}/${maxScore} (${gradeLabel})`
        : `${score}/${maxScore}`;
      const body = `${studentName} received a new ${gradeType} grade in ${subjectName}: ${scoreText}`;

      // Notify student
      await this.sender.notifyUserAsync(studentUserId, NotificationType.Academic, title, body, {
        titleAr,
        priority: NotificationPriority.Medium,
        data: { gradeId, type: 'grade_created' },
        actionUrl: `/grades/${gradeId}`,
      });

      // Notify parents
      if (parentUserIds.length > 0) {
        await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Academic, title, body, {
          titleAr,
          priority: NotificationPriority.Medium,
          data: { gradeId, studentId, type: 'grade_created' },
          actionUrl: `/parent/children/${studentId}/grades`,
        });
      }

      this.logger.log(`Grade notification sent for student ${studentId}`, 'onGradeCreated');
    });
  }

  /**
   * Send notification when a grade is approved
   */
  async onGradeApproved(params: GradeApprovedParams): Promise<void> {
    await this.safeExecute('grade_approved', async () => {
      const { studentId, studentUserId, studentName, subjectName, gradeId } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      const title = 'Grade Approved';
      const titleAr = 'تم اعتماد الدرجة';
      const body = `${studentName}'s grade in ${subjectName} has been approved and is now final.`;

      // Notify student
      await this.sender.notifyUserAsync(studentUserId, NotificationType.Academic, title, body, {
        titleAr,
        priority: NotificationPriority.Low,
        data: { gradeId, type: 'grade_approved' },
        actionUrl: `/grades/${gradeId}`,
      });

      // Notify parents
      if (parentUserIds.length > 0) {
        await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Academic, title, body, {
          titleAr,
          priority: NotificationPriority.Low,
          data: { gradeId, studentId, type: 'grade_approved' },
          actionUrl: `/parent/children/${studentId}/grades`,
        });
      }

      this.logger.log(
        `Grade approval notification sent for student ${studentId}`,
        'onGradeApproved',
      );
    });
  }
}
