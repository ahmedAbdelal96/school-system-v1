import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';

/**
 * ============================================================================
 * BASE NOTIFICATION HANDLER
 * ============================================================================
 *
 * Abstract base class for all notification handlers.
 * Provides common functionality and helper methods.
 *
 * Benefits:
 * - DRY principle: Common logic in one place
 * - Consistent error handling across all handlers
 * - Easy to add new shared functionality
 * ============================================================================
 */

/**
 * Student basic info structure
 */
export interface StudentInfo {
  id: string;
  userId: string;
  name: string;
}

@Injectable()
export abstract class BaseNotificationHandler {
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly sender: NotificationSenderService,
    protected readonly logger: AppLoggerService,
  ) {}

  /**
   * Get parent user IDs for a student
   *
   * @param studentId - Student's ID
   * @returns Array of parent user IDs
   */
  protected async getParentUserIds(studentId: string): Promise<string[]> {
    const links = await this.prisma.parentStudents.findMany({
      where: { studentId },
      select: { parentId: true },
    });

    return links.map((link) => link.parentId).filter((id): id is string => id !== null);
  }

  /**
   * Get all students in a class with basic info
   *
   * @param classId - Class ID
   * @returns Array of student info
   */
  protected async getClassStudents(classId: string): Promise<StudentInfo[]> {
    const students = await this.prisma.students.findMany({
      where: { classId, isDeleted: false },
      select: {
        id: true,
        userId: true,
        users: { select: { fullName: true } },
      },
    });

    return students.map((student) => ({
      id: student.id,
      userId: student.userId,
      name: student.users?.fullName || 'Student',
    }));
  }

  /**
   * Get all user IDs in a school
   *
   * @param schoolId - School ID
   * @returns Array of user IDs
   */
  protected async getSchoolUserIds(schoolId: string): Promise<string[]> {
    const users = await this.prisma.users.findMany({
      where: { schoolId, status: 'Active', isDeleted: false },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }

  /**
   * Get all user IDs in a class (students + their parents)
   *
   * @param classId - Class ID
   * @returns Array of user IDs
   */
  protected async getClassUserIds(classId: string): Promise<string[]> {
    const students = await this.getClassStudents(classId);
    const userIds = students.map((student) => student.userId);

    // Also get parent user IDs
    for (const student of students) {
      const parentIds = await this.getParentUserIds(student.id);
      userIds.push(...parentIds);
    }

    return userIds;
  }

  /**
   * Get all user IDs in a grade level
   *
   * @param gradeLevelId - Grade level ID
   * @returns Array of user IDs
   */
  protected async getGradeLevelUserIds(gradeLevelId: string): Promise<string[]> {
    const students = await this.prisma.students.findMany({
      where: { gradeLevelId, isDeleted: false },
      select: { id: true, userId: true },
    });

    const userIds = students.map((student) => student.userId);

    for (const student of students) {
      const parentIds = await this.getParentUserIds(student.id);
      userIds.push(...parentIds);
    }

    return userIds;
  }

  /**
   * Format date for display in notifications
   *
   * @param date - Date to format
   * @param includeWeekday - Whether to include weekday
   * @returns Formatted date string
   */
  protected formatDate(date: Date, includeWeekday = true): string {
    const options: Intl.DateTimeFormatOptions = {
      month: 'short',
      day: 'numeric',
    };

    if (includeWeekday) {
      options.weekday = 'long';
    }

    return date.toLocaleDateString('en-US', options);
  }

  /**
   * Format time for display in notifications
   *
   * @param date - Date to format
   * @returns Formatted time string
   */
  protected formatTime(date: Date): string {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  /**
   * Safe execution wrapper for notification sending
   * Catches and logs errors without throwing
   *
   * @param operation - Operation name for logging
   * @param fn - Function to execute
   */
  protected async safeExecute(operation: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (error: any) {
      this.logger.error(
        `Failed to send ${operation} notification: ${error.message}`,
        error.stack,
        operation,
      );
    }
  }
}
