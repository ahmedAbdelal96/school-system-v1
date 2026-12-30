import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ActivityAttendanceRepository } from '../repositories/activity-attendance.repository';
import { ActivityAttendanceValidationService } from './activity-attendance-validation.service';
import { QueryActivityAttendanceDto } from '../dto';
import {
  ActivityAttendanceEntity,
  ActivityAttendanceListResponse,
  ActivityAttendanceStatsEntity,
  StudentActivitySummaryEntity,
} from '../entities';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';
import { Prisma } from '@prisma/client';

/**
 * Activity Attendance Query Service
 *
 * Single Responsibility: Read operations with caching
 */
@Injectable()
export class ActivityAttendanceQueryService {
  private readonly CACHE_TTL = {
    SINGLE: 120000, // 2 minutes
    LIST: 30000, // 30 seconds (attendance changes frequently)
    STATS: 300000, // 5 minutes
  };

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly repository: ActivityAttendanceRepository,
    private readonly validationService: ActivityAttendanceValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(ActivityAttendanceQueryService.name);
  }

  // =========================================================================
  // FIND ALL (Paginated)
  // =========================================================================

  async findAll(
    query: QueryActivityAttendanceDto,
    currentUser: { schoolId: string },
  ): Promise<ActivityAttendanceListResponse> {
    const {
      page = 1,
      limit = 10,
      search,
      activityId,
      studentId,
      status,
      dateFrom,
      dateTo,
      date,
      sortBy = 'date',
      sortOrder = 'desc',
    } = query;

    const cacheKey = `activity-attendance:${currentUser.schoolId}:list:${JSON.stringify(query)}`;
    const cached = await this.cacheManager.get<ActivityAttendanceListResponse>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'findAll');
      return cached;
    }

    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.ActivityAttendanceWhereInput = {
      schoolId: currentUser.schoolId,
    };

    if (activityId) where.activityId = activityId;
    if (studentId) where.studentId = studentId;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { activities: { name: { contains: search, mode: 'insensitive' } } },
        { activities: { nameAr: { contains: search, mode: 'insensitive' } } },
        { activities: { category: { contains: search, mode: 'insensitive' } } },
        { students: { users: { fullName: { contains: search, mode: 'insensitive' } } } },
        { students: { users: { nameAr: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    // Handle date filtering
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.date = { gte: startOfDay, lte: endOfDay };
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    // Build order by
    const orderBy: Prisma.ActivityAttendanceOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [attendances, total] = await Promise.all([
      this.repository.findMany(where, skip, limit, orderBy),
      this.repository.count(where),
    ]);

    const result: ActivityAttendanceListResponse = {
      data: attendances.map(this.mapToEntity),
      total,
      page,
      limit,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.LIST);

    return result;
  }

  // =========================================================================
  // FIND ONE
  // =========================================================================

  async findOne(id: string, currentUser: { schoolId: string }): Promise<ActivityAttendanceEntity> {
    const cacheKey = `activity-attendance:${currentUser.schoolId}:${id}`;
    const cached = await this.cacheManager.get<ActivityAttendanceEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'findOne');
      return cached;
    }

    const attendance = await this.repository.findByIdAndSchool(id, currentUser.schoolId);

    if (!attendance) {
      throw new NotFoundException('Activity attendance record not found');
    }

    const entity = this.mapToEntity(attendance);
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.SINGLE);

    return entity;
  }

  // =========================================================================
  // SESSION ATTENDANCE
  // =========================================================================

  async getActivitySessionAttendance(
    activityId: string,
    date: string,
    currentUser: { schoolId: string },
  ): Promise<ActivityAttendanceEntity[]> {
    // Validate activity
    await this.validationService.validateActivity(activityId, currentUser.schoolId);

    const sessionDate = new Date(date);
    const attendances = await this.repository.findSessionAttendance(activityId, sessionDate);

    return attendances.map(this.mapToEntity);
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  async getActivityStats(
    activityId: string,
    currentUser: { schoolId: string },
  ): Promise<ActivityAttendanceStatsEntity> {
    const cacheKey = `activity-attendance:stats:${currentUser.schoolId}:${activityId}`;
    const cached = await this.cacheManager.get<ActivityAttendanceStatsEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getActivityStats');
      return cached;
    }

    // Validate activity
    const activity = await this.validationService.validateActivity(
      activityId,
      currentUser.schoolId,
    );

    // Get stats
    const { total, byStatus } = await this.repository.getActivityStats(activityId);

    const presentCount = byStatus[AttendanceStatus.Present] || 0;
    const absentCount = byStatus[AttendanceStatus.Absent] || 0;
    const lateCount = byStatus[AttendanceStatus.Late] || 0;

    const attendanceRate = total > 0 ? ((presentCount + lateCount) / total) * 100 : 0;
    const participationRate =
      activity.maxParticipants && activity.maxParticipants > 0
        ? (total / activity.maxParticipants) * 100
        : 100;

    const result: ActivityAttendanceStatsEntity = {
      activityId,
      activityName: activity.name,
      totalRecords: total,
      presentCount,
      absentCount,
      lateCount,
      attendanceRate: Math.round(attendanceRate * 10) / 10,
      capacity: activity.maxParticipants || 0,
      currentParticipants: activity.currentParticipants || 0,
      participationRate: Math.round(participationRate * 10) / 10,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STATS);

    return result;
  }

  // =========================================================================
  // STUDENT SUMMARY
  // =========================================================================

  async getStudentActivitySummary(
    studentId: string,
    currentUser: { schoolId: string },
    dateFrom?: Date,
    dateTo?: Date,
  ): Promise<StudentActivitySummaryEntity> {
    const cacheKey = `activity-attendance:student-summary:${currentUser.schoolId}:${studentId}:${dateFrom?.toISOString() || 'null'}:${dateTo?.toISOString() || 'null'}`;
    const cached = await this.cacheManager.get<StudentActivitySummaryEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getStudentActivitySummary');
      return cached;
    }

    // Validate student
    const student = await this.validationService.validateStudent(studentId, currentUser.schoolId);

    // Get activity stats
    const activityStats = await this.repository.getStudentActivityStats(
      studentId,
      dateFrom,
      dateTo,
    );

    // Calculate summary
    const totalActivities = activityStats.length;
    let perfectAttendanceCount = 0;
    let totalAttendanceRate = 0;

    const activityBreakdown: Record<string, { attended: number; total: number; rate: number }> = {};

    const categoryCount = new Map<string, number>();

    activityStats.forEach((stats) => {
      const rate = stats.total > 0 ? (stats.present / stats.total) * 100 : 0;

      activityBreakdown[stats.activityName] = {
        attended: stats.present,
        total: stats.total,
        rate: Math.round(rate * 10) / 10,
      };

      if (rate === 100) perfectAttendanceCount++;
      totalAttendanceRate += rate;

      categoryCount.set(stats.category, (categoryCount.get(stats.category) || 0) + 1);
    });

    const overallAttendanceRate = totalActivities > 0 ? totalAttendanceRate / totalActivities : 0;

    // Find favorite category
    const favoriteCategory =
      Array.from(categoryCount.entries()).sort(([, a], [, b]) => b - a)[0]?.[0] || 'None';

    const result: StudentActivitySummaryEntity = {
      studentId,
      studentName: (student as any).users?.fullName || 'Unknown',
      totalActivities,
      perfectAttendanceCount,
      overallAttendanceRate: Math.round(overallAttendanceRate * 10) / 10,
      favoriteCategory,
      activityBreakdown,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STATS);

    return result;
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
      studentClass: attendance.students?.classes?.name,
    });
  }
}
