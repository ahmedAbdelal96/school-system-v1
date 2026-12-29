import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import {
  HomeworkAssignedParams,
  HomeworkGradedParams,
  HomeworkDeadlineParams,
} from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * HOMEWORK NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all homework-related notifications:
 * - New homework assigned
 * - Homework graded
 * - Homework deadline reminders
 *
 * Recipients: Students + Parents (for assigned/deadline), Student only (graded)
 * ============================================================================
 */

@Injectable()
export class HomeworkNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(HomeworkNotificationHandler.name);
  }

  /**
   * Send notification when new homework is assigned
   */
  async onHomeworkAssigned(params: HomeworkAssignedParams): Promise<void> {
    await this.safeExecute('homework_assigned', async () => {
      const { classId, subjectName, title, dueDate, homeworkId } = params;

      const students = await this.getClassStudents(classId);

      const formattedDueDate = this.formatDate(dueDate, false);
      const notificationTitle = 'New Homework Assigned';
      const titleAr = 'واجب منزلي جديد';

      for (const student of students) {
        const body = `New homework in ${subjectName}: "${title}" - Due: ${formattedDueDate}`;

        // Notify student
        await this.sender.notifyUserAsync(
          student.userId,
          NotificationType.Academic,
          notificationTitle,
          body,
          {
            titleAr,
            priority: NotificationPriority.Medium,
            data: { homeworkId, type: 'homework_assigned' },
            actionUrl: `/student/homework/${homeworkId}`,
          },
        );

        // Notify parents
        const parentUserIds = await this.getParentUserIds(student.id);
        if (parentUserIds.length > 0) {
          const parentBody = `${student.name} has new homework in ${subjectName}: "${title}" - Due: ${formattedDueDate}`;

          await this.sender.notifyUsersAsync(
            parentUserIds,
            NotificationType.Academic,
            notificationTitle,
            parentBody,
            {
              titleAr,
              priority: NotificationPriority.Medium,
              data: {
                homeworkId,
                studentId: student.id,
                type: 'homework_assigned',
              },
              actionUrl: `/parent/children/${student.id}/homework`,
            },
          );
        }
      }

      this.logger.log(
        `Homework notification sent to ${students.length} students`,
        'onHomeworkAssigned',
      );
    });
  }

  /**
   * Send notification when homework is graded
   */
  async onHomeworkGraded(params: HomeworkGradedParams): Promise<void> {
    await this.safeExecute('homework_graded', async () => {
      const {
        homeworkId,
        studentId,
        studentUserId,
        studentName,
        subjectName,
        homeworkTitle,
        marks,
        totalMarks,
        submissionId,
      } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      const notificationTitle = 'Homework Graded';
      const titleAr = 'تم تصحيح الواجب';
      const scoreText = `${marks}/${totalMarks}`;
      const body = `Your homework "${homeworkTitle}" in ${subjectName} has been graded: ${scoreText}`;

      // Notify student
      await this.sender.notifyUserAsync(
        studentUserId,
        NotificationType.Academic,
        notificationTitle,
        body,
        {
          titleAr,
          priority: NotificationPriority.Medium,
          data: { homeworkId, submissionId, type: 'homework_graded' },
          actionUrl: `/student/homework/${homeworkId}`,
        },
      );

      // Notify parents
      if (parentUserIds.length > 0) {
        const parentBody = `${studentName}'s homework "${homeworkTitle}" in ${subjectName} has been graded: ${scoreText}`;

        await this.sender.notifyUsersAsync(
          parentUserIds,
          NotificationType.Academic,
          notificationTitle,
          parentBody,
          {
            titleAr,
            priority: NotificationPriority.Medium,
            data: { homeworkId, submissionId, studentId, type: 'homework_graded' },
            actionUrl: `/parent/children/${studentId}/homework`,
          },
        );
      }

      this.logger.log(
        `Homework graded notification sent for student ${studentId}`,
        'onHomeworkGraded',
      );
    });
  }

  /**
   * Send deadline reminder notification
   */
  async onHomeworkDeadlineApproaching(params: HomeworkDeadlineParams): Promise<void> {
    await this.safeExecute('homework_deadline', async () => {
      const { studentId, studentUserId, subjectName, title, dueDate, hoursRemaining, homeworkId } =
        params;

      const parentUserIds = await this.getParentUserIds(studentId);

      const notificationTitle = 'Homework Deadline Reminder';
      const titleAr = 'تذكير بموعد التسليم';
      const formattedDueDate = this.formatDate(dueDate);
      const urgency =
        hoursRemaining <= 24 ? 'tomorrow' : `in ${Math.ceil(hoursRemaining / 24)} days`;
      const body = `Reminder: "${title}" in ${subjectName} is due ${urgency} (${formattedDueDate})`;

      const priority =
        hoursRemaining <= 24 ? NotificationPriority.High : NotificationPriority.Medium;

      // Notify student
      await this.sender.notifyUserAsync(
        studentUserId,
        NotificationType.Academic,
        notificationTitle,
        body,
        {
          titleAr,
          priority,
          data: { homeworkId, type: 'homework_deadline' },
          actionUrl: `/student/homework/${homeworkId}`,
        },
      );

      // Notify parents
      if (parentUserIds.length > 0) {
        await this.sender.notifyUsersAsync(
          parentUserIds,
          NotificationType.Academic,
          notificationTitle,
          body,
          {
            titleAr,
            priority,
            data: { homeworkId, studentId, type: 'homework_deadline' },
            actionUrl: `/parent/children/${studentId}/homework`,
          },
        );
      }

      this.logger.log(
        `Deadline reminder sent for student ${studentId}`,
        'onHomeworkDeadlineApproaching',
      );
    });
  }
}
