import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import { ScheduledRemindersService } from '../../../external-messaging/scheduled-reminders.service';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import {
  GradeCreatedParams,
  GradeApprovedParams,
  GradePublishedParams,
} from '../interfaces/event-params.interface';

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
  constructor(
    prisma: PrismaService,
    sender: NotificationSenderService,
    logger: AppLoggerService,
    @Optional() private readonly parentChannel?: ScheduledRemindersService,
  ) {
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
   * Send notification when a grade is published.
   * This is the ONLY grade notification families receive: creating or
   * approving a grade must never notify the student or parents.
   */
  async onGradePublished(params: GradePublishedParams): Promise<void> {
    await this.safeExecute('grade_published', async () => {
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

      const title = 'Grade Published';
      const titleAr = 'تم نشر الدرجة';
      const scoreText = gradeLabel
        ? `${score}/${maxScore} (${gradeLabel})`
        : `${score}/${maxScore}`;
      const body = `${studentName} received a new ${gradeType} grade in ${subjectName}: ${scoreText}`;

      await this.sender.notifyUserAsync(studentUserId, NotificationType.Academic, title, body, {
        titleAr,
        priority: NotificationPriority.Medium,
        data: { gradeId, type: 'grade_published' },
        actionUrl: `/grades/${gradeId}`,
      });

      if (parentUserIds.length > 0) {
        await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Academic, title, body, {
          titleAr,
          priority: NotificationPriority.Medium,
          data: { gradeId, studentId, type: 'grade_published' },
          actionUrl: `/parent/children/${studentId}/grades`,
        });
      }

      // External parent channel (WhatsApp/SMS/email via outbox), deduped
      // per grade+parent. Failure here never blocks the in-app notice.
      if (this.parentChannel) {
        const student = await this.prisma.students
          .findUnique({ where: { id: studentId }, select: { schoolId: true } })
          .catch(() => null);
        if (student?.schoolId) {
          await this.parentChannel
            .notifyResultPublished({
              schoolId: student.schoolId,
              studentId,
              studentName,
              subjectName,
              gradeType,
              scoreText,
              gradeId,
            })
            .catch((error) =>
              this.logger.warn(
                `External result notice failed: ${error.message}`,
                'onGradePublished',
              ),
            );
        }
      }

      this.logger.log(`Grade publish notification sent for student ${studentId}`, 'onGradePublished');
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
