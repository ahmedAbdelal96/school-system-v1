import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ActivityAttendanceRepository } from '../repositories/activity-attendance.repository';
import { Activities, Students } from '@prisma/client';

/**
 * Activity Attendance Validation Service
 *
 * Centralized business rule validation for activity attendance operations.
 */
@Injectable()
export class ActivityAttendanceValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ActivityAttendanceRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(ActivityAttendanceValidationService.name);
  }

  // =========================================================================
  // ACTIVITY VALIDATION
  // =========================================================================

  /**
   * Validate activity exists and belongs to school
   */
  async validateActivity(activityId: string, schoolId: string): Promise<Activities> {
    const activity = await this.prisma.activities.findUnique({
      where: { id: activityId },
      include: { schools: true },
    });

    if (!activity) {
      throw new NotFoundException('Activity not found');
    }

    if (activity.schoolId !== schoolId) {
      throw new ForbiddenException('Activity does not belong to your school');
    }

    return activity;
  }

  /**
   * Validate activity is active (not inactive/completed)
   */
  async validateActivityActive(activityId: string): Promise<void> {
    const activity = await this.prisma.activities.findUnique({
      where: { id: activityId },
      select: { status: true },
    });

    if (!activity) {
      throw new NotFoundException('Activity not found');
    }

    if (activity.status === 'Inactive' || activity.status === 'Completed') {
      throw new BadRequestException(
        `Cannot record attendance for ${activity.status.toLowerCase()} activity`,
      );
    }
  }

  // =========================================================================
  // STUDENT VALIDATION
  // =========================================================================

  /**
   * Validate student exists and belongs to school
   */
  async validateStudent(studentId: string, schoolId: string): Promise<Students> {
    const student = await this.prisma.students.findUnique({
      where: { id: studentId },
      include: { schools: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (student.schoolId !== schoolId) {
      throw new ForbiddenException('Student does not belong to your school');
    }

    if (student.isDeleted) {
      throw new BadRequestException('Student has been deleted');
    }

    return student;
  }

  /**
   * Validate student is registered for activity
   */
  async validateStudentRegistration(activityId: string, studentId: string): Promise<void> {
    const registration = await this.prisma.activityRegistrations.findFirst({
      where: {
        activityId,
        studentId,
        status: 'registered',
      },
    });

    if (!registration) {
      throw new BadRequestException('Student is not registered for this activity');
    }
  }

  // =========================================================================
  // ATTENDANCE RECORD VALIDATION
  // =========================================================================

  /**
   * Validate attendance record exists and belongs to school
   */
  async validateAttendanceExists(id: string, schoolId: string): Promise<void> {
    const record = await this.repository.findByIdAndSchool(id, schoolId);

    if (!record) {
      throw new NotFoundException('Activity attendance record not found');
    }
  }

  /**
   * Validate no duplicate attendance record exists
   */
  async validateNoDuplicate(
    activityId: string,
    studentId: string,
    date: Date,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.repository.findExisting(activityId, studentId, date);

    if (existing && existing.id !== excludeId) {
      throw new BadRequestException(
        `Attendance record already exists for this student in this activity on ${date.toDateString()}`,
      );
    }
  }

  // =========================================================================
  // COMPOSITE VALIDATIONS
  // =========================================================================

  /**
   * Full validation for creating attendance record
   */
  async validateCreate(
    activityId: string,
    studentId: string,
    date: Date,
    schoolId: string,
  ): Promise<{ activity: Activities; student: Students }> {
    // Validate activity
    const activity = await this.validateActivity(activityId, schoolId);

    // Validate activity is active
    await this.validateActivityActive(activityId);

    // Validate student
    const student = await this.validateStudent(studentId, schoolId);

    // Validate student is registered
    await this.validateStudentRegistration(activityId, studentId);

    // Validate no duplicate
    await this.validateNoDuplicate(activityId, studentId, date);

    return { activity, student };
  }

  /**
   * Validate for update operation
   */
  async validateUpdate(id: string, schoolId: string, newDate?: Date): Promise<void> {
    const record = await this.repository.findByIdAndSchool(id, schoolId);

    if (!record) {
      throw new NotFoundException('Activity attendance record not found');
    }

    // If date is being changed, check for duplicates
    if (newDate && record.activityId && record.studentId) {
      await this.validateNoDuplicate(record.activityId, record.studentId, newDate, id);
    }
  }

  /**
   * Validate for delete operation
   */
  async validateDelete(id: string, schoolId: string): Promise<void> {
    await this.validateAttendanceExists(id, schoolId);
  }

  /**
   * Validate bulk operations limit
   */
  validateBulkLimit(count: number, maxLimit: number = 500): void {
    if (count > maxLimit) {
      throw new BadRequestException(`Bulk operation exceeds maximum limit of ${maxLimit} records`);
    }

    if (count === 0) {
      throw new BadRequestException('No records provided for bulk operation');
    }
  }
}
