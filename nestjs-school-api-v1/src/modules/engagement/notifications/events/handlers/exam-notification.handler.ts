import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { ExamScheduledParams, ExamResultsParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * EXAM NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all exam-related notifications:
 * - Exam scheduled
 * - Exam results published
 *
 * Recipients: Students + Parents
 * ============================================================================
 */

@Injectable()
export class ExamNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(ExamNotificationHandler.name);
  }

  /**
   * Send notification when an exam is scheduled
   */
  async onExamScheduled(params: ExamScheduledParams): Promise<void> {
    await this.safeExecute('exam_scheduled', async () => {
      const { classId, subjectName, examType, examDate, examId } = params;

      const students = await this.getClassStudents(classId);
      const formattedDate = this.formatDate(examDate);

      const title = 'Exam Scheduled';
      const titleAr = 'تم جدولة امتحان';
      const body = `A ${examType} exam in ${subjectName} has been scheduled for ${formattedDate}`;

      for (const student of students) {
        // Notify student
        await this.sender.notifyUserAsync(student.userId, NotificationType.Academic, title, body, {
          titleAr,
          priority: NotificationPriority.High,
          data: { examId, type: 'exam_scheduled' },
          actionUrl: `/exams/${examId}`,
        });

        // Notify parents
        const parentUserIds = await this.getParentUserIds(student.id);
        if (parentUserIds.length > 0) {
          const parentBody = `${student.name} has a ${examType} exam in ${subjectName} on ${formattedDate}`;

          await this.sender.notifyUsersAsync(
            parentUserIds,
            NotificationType.Academic,
            title,
            parentBody,
            {
              titleAr,
              priority: NotificationPriority.High,
              data: { examId, studentId: student.id, type: 'exam_scheduled' },
              actionUrl: `/parent/children/${student.id}/exams`,
            },
          );
        }
      }

      this.logger.log(
        `Exam scheduled notification sent to ${students.length} students`,
        'onExamScheduled',
      );
    });
  }

  /**
   * Send notification when exam results are published
   */
  async onExamResultsPublished(params: ExamResultsParams): Promise<void> {
    await this.safeExecute('exam_results', async () => {
      const {
        studentId,
        studentUserId,
        studentName,
        subjectName,
        examType,
        score,
        maxScore,
        passed,
        examId,
      } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      const title = 'Exam Results Published';
      const titleAr = 'تم نشر نتائج الامتحان';
      const scoreText = `${score}/${maxScore}`;
      const statusText = passed ? 'Passed' : 'Needs Improvement';
      const body = `Your ${examType} exam results in ${subjectName}: ${scoreText} - ${statusText}`;

      // Notify student
      await this.sender.notifyUserAsync(studentUserId, NotificationType.Academic, title, body, {
        titleAr,
        priority: NotificationPriority.High,
        data: { examId, type: 'exam_results' },
        actionUrl: `/exams/${examId}/results`,
      });

      // Notify parents
      if (parentUserIds.length > 0) {
        const parentBody = `${studentName}'s ${examType} exam results in ${subjectName}: ${scoreText} - ${statusText}`;

        await this.sender.notifyUsersAsync(
          parentUserIds,
          NotificationType.Academic,
          title,
          parentBody,
          {
            titleAr,
            priority: NotificationPriority.High,
            data: { examId, studentId, type: 'exam_results' },
            actionUrl: `/parent/children/${studentId}/exams`,
          },
        );
      }

      this.logger.log(
        `Exam results notification sent for student ${studentId}`,
        'onExamResultsPublished',
      );
    });
  }
}
