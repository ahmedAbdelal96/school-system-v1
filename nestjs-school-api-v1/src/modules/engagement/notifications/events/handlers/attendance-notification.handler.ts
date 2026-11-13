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
  StudentAbsentParams,
  StudentLateParams,
  StudentCheckedInParams,
  StudentCheckedOutParams,
} from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * ATTENDANCE NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all attendance-related notifications:
 * - Student checked in (arrived at school)
 * - Student checked out (left school)
 * - Student marked absent
 * - Student marked late
 *
 * Recipients: Parents only (they need to know about their child's attendance)
 * ============================================================================
 */

@Injectable()
export class AttendanceNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(AttendanceNotificationHandler.name);
  }

  /**
   * Send notification when student is marked absent
   */
  async onStudentAbsent(params: StudentAbsentParams): Promise<void> {
    await this.safeExecute('student_absent', async () => {
      const { studentId, studentName, date, reason, attendanceId } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onStudentAbsent');
        return;
      }

      const formattedDate = this.formatDate(date);
      const title = 'Absence Alert';
      const titleAr = 'تنبيه غياب';
      const reasonText = reason ? ` Reason: ${reason}` : '';
      const body = `${studentName} was marked absent on ${formattedDate}.${reasonText}`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Attendance, title, body, {
        titleAr,
        priority: NotificationPriority.High,
        data: { attendanceId, studentId, type: 'student_absent' },
        actionUrl: `/parent/children/${studentId}/attendance`,
      });

      this.logger.log(`Absence notification sent for student ${studentId}`, 'onStudentAbsent');
    });
  }

  /**
   * Send notification when student is marked late
   */
  async onStudentLate(params: StudentLateParams): Promise<void> {
    await this.safeExecute('student_late', async () => {
      const { studentId, studentName, date, minutesLate, attendanceId } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onStudentLate');
        return;
      }

      const formattedDate = this.formatDate(date);
      const title = 'Late Arrival Alert';
      const titleAr = 'تنبيه تأخر';
      const lateText = minutesLate ? ` (${minutesLate} minutes late)` : '';
      const body = `${studentName} arrived late on ${formattedDate}${lateText}.`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Attendance, title, body, {
        titleAr,
        priority: NotificationPriority.Medium,
        data: { attendanceId, studentId, type: 'student_late' },
        actionUrl: `/parent/children/${studentId}/attendance`,
      });

      this.logger.log(`Late arrival notification sent for student ${studentId}`, 'onStudentLate');
    });
  }

  /**
   * Send notification when student checks in (arrives at school)
   */
  async onStudentCheckedIn(params: StudentCheckedInParams): Promise<void> {
    await this.safeExecute('student_checked_in', async () => {
      const { studentId, studentName, timestamp, locationType, locationName, attendanceId } =
        params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onStudentCheckedIn');
        return;
      }

      const formattedTime = this.formatTime(timestamp);
      const location = locationName || this.getLocationLabel(locationType);
      const title = 'Student Arrived';
      const titleAr = 'وصول الطالب';
      const body = `${studentName} arrived at ${location} at ${formattedTime}.`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Attendance, title, body, {
        titleAr,
        priority: NotificationPriority.Low,
        data: { attendanceId, studentId, type: 'student_checked_in', locationType },
        actionUrl: `/parent/children/${studentId}/attendance`,
      });

      this.logger.log(`Check-in notification sent for student ${studentId}`, 'onStudentCheckedIn');
    });
  }

  /**
   * Send notification when student checks out (leaves school)
   */
  async onStudentCheckedOut(params: StudentCheckedOutParams): Promise<void> {
    await this.safeExecute('student_checked_out', async () => {
      const {
        studentId,
        studentName,
        timestamp,
        locationType,
        locationName,
        attendanceId,
        duration,
      } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onStudentCheckedOut');
        return;
      }

      const formattedTime = this.formatTime(timestamp);
      const location = locationName || this.getLocationLabel(locationType);
      const title = 'Student Left';
      const titleAr = 'مغادرة الطالب';
      const durationText = duration ? ` (${this.formatDuration(duration)} at school)` : '';
      const body = `${studentName} left ${location} at ${formattedTime}${durationText}.`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Attendance, title, body, {
        titleAr,
        priority: NotificationPriority.Low,
        data: { attendanceId, studentId, type: 'student_checked_out', locationType, duration },
        actionUrl: `/parent/children/${studentId}/attendance`,
      });

      this.logger.log(
        `Check-out notification sent for student ${studentId}`,
        'onStudentCheckedOut',
      );
    });
  }

  // ===========================================================================
  // HELPER METHODS
  // ===========================================================================

  /**
   * Get human-readable location label
   */
  private getLocationLabel(locationType: string): string {
    const labels: Record<string, string> = {
      SchoolGate: 'school gate',
      Class: 'classroom',
      Bus: 'bus',
      Activity: 'activity',
      Library: 'library',
      Lab: 'lab',
      Cafeteria: 'cafeteria',
      SportsFacility: 'sports facility',
    };
    return labels[locationType] || locationType.toLowerCase();
  }

  /**
   * Format duration in minutes to human-readable string
   */
  private formatDuration(minutes: number): string {
    if (minutes < 60) {
      return `${minutes} minutes`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (remainingMinutes === 0) {
      return `${hours} hour${hours > 1 ? 's' : ''}`;
    }
    return `${hours}h ${remainingMinutes}m`;
  }
}
