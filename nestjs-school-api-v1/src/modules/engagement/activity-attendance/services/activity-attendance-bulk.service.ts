import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ActivityAttendanceRepository } from '../repositories/activity-attendance.repository';
import { ActivityAttendanceValidationService } from './activity-attendance-validation.service';
import { ActivityAttendanceService } from './activity-attendance.service';
import { BulkCreateActivityAttendanceDto, MarkActivityAttendanceDto } from '../dto';
import { BulkMarkResultEntity } from '../entities';
import { AttendanceStatus } from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Activity Attendance Bulk Service
 *
 * Single Responsibility: Bulk operations for activity attendance
 */
@Injectable()
export class ActivityAttendanceBulkService {
  private readonly MAX_BULK_LIMIT = 500;

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ActivityAttendanceRepository,
    private readonly validationService: ActivityAttendanceValidationService,
    private readonly activityAttendanceService: ActivityAttendanceService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(ActivityAttendanceBulkService.name);
  }

  // =========================================================================
  // BULK CREATE
  // =========================================================================

  async createBulk(
    dto: BulkCreateActivityAttendanceDto,
    currentUser: { schoolId: string; sub: string },
  ): Promise<BulkMarkResultEntity> {
    this.logger.log(`Bulk creating attendance for activity: ${dto.activityId}`, 'createBulk');

    // Validate bulk limit
    this.validationService.validateBulkLimit(dto.attendances.length, this.MAX_BULK_LIMIT);

    // Validate activity exists and belongs to school
    await this.validationService.validateActivity(dto.activityId, currentUser.schoolId);

    const result: BulkMarkResultEntity = {
      totalProcessed: dto.attendances.length,
      created: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    // Process each attendance record
    for (const attendanceDto of dto.attendances) {
      try {
        await this.activityAttendanceService.create(
          {
            activityId: dto.activityId,
            studentId: attendanceDto.studentId,
            status: attendanceDto.status,
            date: attendanceDto.date,
          },
          currentUser,
        );
        result.created++;
      } catch (error: any) {
        result.failed++;
        result.errors.push(`Student ${attendanceDto.studentId}: ${error.message}`);
        this.logger.warn(
          `Failed to create attendance for student ${attendanceDto.studentId}: ${error.message}`,
          'createBulk',
        );
      }
    }

    this.logger.log(
      `Bulk create completed: ${result.created} created, ${result.failed} failed`,
      'createBulk',
    );

    return result;
  }

  // =========================================================================
  // MARK SESSION ATTENDANCE
  // =========================================================================

  async markActivityAttendance(
    dto: MarkActivityAttendanceDto,
    currentUser: { schoolId: string; sub: string },
  ): Promise<BulkMarkResultEntity> {
    this.logger.log(
      `Marking session attendance for activity: ${dto.activityId} on ${dto.date}`,
      'markActivityAttendance',
    );

    const studentStatuses = Object.entries(dto.studentStatuses);

    // 1. Validate Bulk Limit
    this.validationService.validateBulkLimit(studentStatuses.length, this.MAX_BULK_LIMIT);

    // 2. Validate Activity
    await this.validationService.validateActivity(dto.activityId, currentUser.schoolId);

    // 2.1 Validate Date Locking (Cannot edit > 30 days ago) - Architecture Requirement
    const attendanceDate = new Date(dto.date);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    if (attendanceDate < thirtyDaysAgo) {
      throw new BadRequestException('Cannot mark or edit attendance older than 30 days.');
    }

    const studentIds = studentStatuses.map(([id]) => id);

    // 2.2 Validate Enrollment - Architecture Requirement
    // Ensure all students match existing registrations for this activity
    const validRegistrations = await this.prisma.activityRegistrations.findMany({
      where: {
        activityId: dto.activityId,
        studentId: { in: studentIds },
        status: 'registered', // Only active registrations
      },
      select: { studentId: true },
    });

    const validStudentIds = new Set(validRegistrations.map((r) => r.studentId));
    const unauthorizedStudents = studentIds.filter((id) => !validStudentIds.has(id));

    if (unauthorizedStudents.length > 0) {
      throw new BadRequestException(
        `Cannot mark attendance for students not enrolled: ${unauthorizedStudents.join(', ')}`,
      );
    }

    const result: BulkMarkResultEntity = {
      totalProcessed: studentStatuses.length,
      created: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    try {
      // 3. Fetch Existing Records (Bulk Fetch)
      // Optimization: Fetch all existing records for this session in one go to decide Insert vs Update
      const existingRecords = await this.prisma.activityAttendance.findMany({
        where: {
          activityId: dto.activityId,
          date: attendanceDate,
          studentId: { in: studentIds },
        },
        select: { id: true, studentId: true, status: true },
      });

      const existingMap = new Map(existingRecords.map((r) => [r.studentId, r.id]));

      const toCreate: {
        activityId: string;
        studentId: string;
        date: Date;
        status: AttendanceStatus;
        schoolId: string;
        createdBy?: string;
      }[] = [];
      const toUpdate: { id: string; status: AttendanceStatus }[] = [];

      for (const [studentId, status] of studentStatuses) {
        if (existingMap.has(studentId)) {
          toUpdate.push({ id: existingMap.get(studentId)!, status: status as AttendanceStatus });
        } else {
          toCreate.push({
            activityId: dto.activityId,
            studentId,
            date: attendanceDate,
            status: status as AttendanceStatus,
            schoolId: currentUser.schoolId,
            createdBy: currentUser.sub,
          });
        }
      }

      // 4. Execute in Transaction
      await this.prisma.$transaction(async (tx) => {
        // A. Bulk Create (Fastest)
        if (toCreate.length > 0) {
          await tx.activityAttendance.createMany({
            data: toCreate, // createMany is supported in Postgres
          });
        }

        // B. Bulk Update (Promise.all in transaction)
        // Prisma doesn't support 'updateMany' with different values per row,
        // so we must use individual updates, but wrapping them in Promise.all allows parallel execution within the transaction.
        if (toUpdate.length > 0) {
          await Promise.all(
            toUpdate.map((item) =>
              tx.activityAttendance.update({
                where: { id: item.id },
                data: { status: item.status, updatedAt: new Date() },
              }),
            ),
          );
        }

        const counterChanges: Record<string, number> = {};

        if (toCreate.length > 0) {
          counterChanges.total = (counterChanges.total ?? 0) + toCreate.length;
          for (const item of toCreate) {
            const key = String(item.status).toLowerCase();
            counterChanges[key] = (counterChanges[key] ?? 0) + 1;
          }
        }

        if (toUpdate.length > 0) {
          const statusById = new Map(existingRecords.map((item) => [item.id, item.status]));
          for (const item of toUpdate) {
            const previousStatus = statusById.get(item.id);
            if (!previousStatus) continue;

            const fromKey = String(previousStatus).toLowerCase();
            const toKey = String(item.status).toLowerCase();
            if (fromKey === toKey) continue;

            counterChanges[fromKey] = (counterChanges[fromKey] ?? 0) - 1;
            counterChanges[toKey] = (counterChanges[toKey] ?? 0) + 1;
          }
        }

        if (Object.keys(counterChanges).length > 0) {
          await this.countersService.incrementCounters(
            currentUser.schoolId,
            'activity-attendance',
            counterChanges,
            'list',
            tx as any,
          );
        }
      });

      result.created = toCreate.length;
      result.updated = toUpdate.length;
    } catch (error: any) {
      this.logger.error(
        `Bulk mark failed: ${error.message}`,
        error.stack,
        'markActivityAttendance',
      );
      // If transaction fails, everything fails.
      // We mark as 0 processed and return the error.
      result.failed = result.totalProcessed;
      result.errors.push(`Critical Bulk Failure: ${error.message}`);
    }

    this.logger.log(
      `Session attendance marking completed: ${result.created} created, ${result.updated} updated`,
      'markActivityAttendance',
    );

    return result;
  }

  // =========================================================================
  // BULK DELETE
  // =========================================================================

  async bulkDelete(
    ids: string[],
    currentUser: { schoolId: string },
  ): Promise<{ deleted: number; failed: number; errors: string[] }> {
    this.logger.log(`Bulk deleting ${ids.length} attendance records`, 'bulkDelete');

    // Validate bulk limit
    this.validationService.validateBulkLimit(ids.length, this.MAX_BULK_LIMIT);

    const result = {
      deleted: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const id of ids) {
      try {
        await this.validationService.validateDelete(id, currentUser.schoolId);
        const current = await this.repository.findByIdAndSchool(id, currentUser.schoolId);
        await this.prisma.$transaction(async (tx) => {
          await this.repository.delete(id, tx);
          if (current) {
            await this.countersService.incrementCounters(
              currentUser.schoolId,
              'activity-attendance',
              {
                total: -1,
                [String(current.status).toLowerCase()]: -1,
              },
              'list',
              tx as any,
            );
          }
        });
        result.deleted++;
      } catch (error: any) {
        result.failed++;
        result.errors.push(`Record ${id}: ${error.message}`);
      }
    }

    this.logger.log(
      `Bulk delete completed: ${result.deleted} deleted, ${result.failed} failed`,
      'bulkDelete',
    );

    return result;
  }
}
