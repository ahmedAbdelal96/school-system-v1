import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationEventsService } from '../../notifications/services/notification-events.service';
import { ActivityAttendanceRepository } from '../repositories/activity-attendance.repository';
import { ActivityAttendanceValidationService } from './activity-attendance-validation.service';
import { CreateActivityAttendanceDto, UpdateActivityAttendanceDto } from '../dto';
import { ActivityAttendanceEntity } from '../entities';
import { AttendanceStatus } from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Activity Attendance Service (CRUD Operations)
 *
 * Single Responsibility: Create, Update, Delete operations with transactions
 */
@Injectable()
export class ActivityAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ActivityAttendanceRepository,
    private readonly validationService: ActivityAttendanceValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(ActivityAttendanceService.name);
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(
    dto: CreateActivityAttendanceDto,
    currentUser: { schoolId: string; sub: string },
  ): Promise<ActivityAttendanceEntity> {
    this.logger.log(
      `Creating attendance for student: ${dto.studentId}, activity: ${dto.activityId}`,
      'create',
    );

    const attendanceDate = dto.date ? new Date(dto.date) : new Date();

    // Validate all business rules
    await this.validationService.validateCreate(
      dto.activityId,
      dto.studentId,
      attendanceDate,
      currentUser.schoolId,
    );

    // Create with transaction
    const attendance = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          activities: { connect: { id: dto.activityId } },
          schools: { connect: { id: currentUser.schoolId } },
          students: { connect: { id: dto.studentId } },
          date: attendanceDate,
          status: dto.status as AttendanceStatus,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        currentUser.schoolId,
        'activity-attendance',
        {
          total: 1,
          [String(created.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      return created;
    });

    this.logger.log(`Attendance created: ${attendance.id}`, 'create');

    // Send notification to parents (non-blocking)
    this.sendActivityAttendanceNotification(
      attendance.id,
      dto.studentId,
      dto.activityId,
      attendanceDate,
      dto.status,
    ).catch((error) => {
      this.logger.warn(
        `Failed to send activity attendance notification: ${error.message}`,
        'create',
      );
    });

    return this.mapToEntity(attendance);
  }

  /**
   * Send activity attendance notification to parents
   */
  private async sendActivityAttendanceNotification(
    attendanceId: string,
    studentId: string,
    activityId: string,
    date: Date,
    status: string,
  ): Promise<void> {
    // Fetch student and activity info in parallel
    const [student, activity] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: studentId },
        include: { users: { select: { id: true, fullName: true } } },
      }),
      this.prisma.activities.findUnique({
        where: { id: activityId },
        select: { name: true },
      }),
    ]);

    if (!student?.users) return;

    await this.notificationEvents.onActivityAttendance({
      studentId,
      studentUserId: student.users.id,
      studentName: student.users.fullName || 'Student',
      activityId,
      activityName: activity?.name || 'Activity',
      date,
      status: status as 'Present' | 'Absent' | 'Late' | 'Excused',
      attendanceId,
    });
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async update(
    id: string,
    dto: UpdateActivityAttendanceDto,
    currentUser: { schoolId: string },
  ): Promise<ActivityAttendanceEntity> {
    this.logger.log(`Updating attendance record: ${id}`, 'update');

    const newDate = dto.date ? new Date(dto.date) : undefined;

    // Validate
    await this.validationService.validateUpdate(id, currentUser.schoolId, newDate);
    const existingAttendance = await this.repository.findByIdAndSchool(id, currentUser.schoolId);

    // Update with transaction
    const attendance = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(
        id,
        {
          ...(dto.status && { status: dto.status as AttendanceStatus }),
          ...(newDate && { date: newDate }),
        },
        tx,
      );

      if (
        existingAttendance &&
        dto.status &&
        String(existingAttendance.status).toLowerCase() !== String(dto.status).toLowerCase()
      ) {
        await this.countersService.transitionStatus(
          currentUser.schoolId,
          'activity-attendance',
          String(existingAttendance.status),
          String(dto.status),
          'list',
          tx as any,
        );
      }

      return updated;
    });

    this.logger.log(`Attendance updated: ${id}`, 'update');

    return this.mapToEntity(attendance);
  }

  // =========================================================================
  // DELETE
  // =========================================================================

  async remove(id: string, currentUser: { schoolId: string }): Promise<void> {
    this.logger.log(`Deleting attendance record: ${id}`, 'remove');

    // Validate
    await this.validationService.validateDelete(id, currentUser.schoolId);
    const existingAttendance = await this.repository.findByIdAndSchool(id, currentUser.schoolId);

    // Delete with transaction
    await this.prisma.$transaction(async (tx) => {
      await this.repository.delete(id, tx);

      if (existingAttendance) {
        await this.countersService.incrementCounters(
          currentUser.schoolId,
          'activity-attendance',
          {
            total: -1,
            [String(existingAttendance.status).toLowerCase()]: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Attendance deleted: ${id}`, 'remove');
  }

  // =========================================================================
  // HELPER: Map to Entity
  // =========================================================================

  private mapToEntity(attendance: any): ActivityAttendanceEntity {
    return new ActivityAttendanceEntity({
      id: attendance.id,
      activityId: attendance.activityId,
      schoolId: attendance.schoolId,
      studentId: attendance.studentId,
      date: attendance.date,
      status: attendance.status,
      createdAt: attendance.createdAt,
      updatedAt: attendance.updatedAt,
      activityName: attendance.activities?.name,
      activityNameAr: attendance.activities?.nameAr,
      activityCategory: attendance.activities?.category,
      studentName: attendance.students?.users?.fullName,
      studentNameAr: attendance.students?.users?.nameAr,
      studentCode: attendance.students?.studentCode,
      studentClass: attendance.students?.classes?.name,
    });
  }
}
