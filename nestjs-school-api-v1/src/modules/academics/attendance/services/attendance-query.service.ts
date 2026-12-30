import { ForbiddenException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AttendanceRepository } from '../repositories/attendance.repository';
import { Attendance, AttendanceLocationType, Prisma } from '@prisma/client';

type AttendanceDisplayRecord = Attendance & {
  studentName: string | null;
  studentNameAr: string | null;
  studentCode: string | null;
};

@Injectable()
export class AttendanceQueryService {
  private readonly logger = new Logger(AttendanceQueryService.name);
  private readonly EMPTY_STUDENT_FILTER_SENTINEL = '__attendance-no-accessible-students__';

  private readonly CACHE_TTL = {
    REAL_TIME: 10,
    LIST: 60,
    STATISTICS: 300,
    HISTORICAL: 3600,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AttendanceRepository,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  private getCacheKey(type: string, params: Record<string, any>): string {
    const sortedParams = Object.keys(params)
      .sort()
      .map((key) => `${key}:${params[key]}`)
      .join(':');

    return `attendance:${type}:${sortedParams}`;
  }

  /** Join only the student fields needed for display, within the record's school. */
  private async attachStudentIdentity(records: Attendance[], schoolId?: string): Promise<AttendanceDisplayRecord[]> {
    const ids = [...new Set(records.filter((record) => record.schoolId === schoolId).map((record) => record.studentId))];
    const students = schoolId && ids.length
      ? await this.prisma.students.findMany({
          where: { schoolId, id: { in: ids } },
          select: {
            id: true,
            studentCode: true,
            users: { select: { schoolId: true, fullName: true, nameAr: true } },
          },
        })
      : [];
    const byId = new Map(students.map((student) => [student.id, student]));
    return records.map((record) => {
      const student = record.schoolId === schoolId ? byId.get(record.studentId) : undefined;
      const user = student?.users && student.users.schoolId === schoolId ? student.users : undefined;
      return {
        ...record,
        studentName: user?.fullName?.trim() || null,
        studentNameAr: user?.nameAr?.trim() || null,
        studentCode: student?.studentCode?.trim() || null,
      };
    });
  }

  async invalidateCache(pattern?: string): Promise<void> {
    try {
      if (pattern) {
        this.logger.log(`Cache invalidation requested for pattern: ${pattern}`);
      } else {
        this.logger.log(
          'Attendance cache invalidation requested (requires Redis store implementation)',
        );
      }
    } catch (error) {
      this.logger.error(`Cache invalidation failed: ${error.message}`);
    }
  }

  async getStudentCurrentLocation(
    studentId: string,
    schoolId: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<Attendance | null> {
    const effectiveStudentId = await this.resolveAccessibleStudentId(studentId, schoolId, user);

    const cacheKey = this.getCacheKey('student-location', {
      studentId: effectiveStudentId,
      schoolId,
      viewer: user?.sub || 'anonymous',
    });

    try {
      const cached = await this.cacheManager.get<Attendance | null>(cacheKey);
      if (cached !== undefined) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);

      const location = await this.repository.findStudentCurrentLocation(
        effectiveStudentId,
        schoolId,
      );

      await this.cacheManager.set(cacheKey, location, this.CACHE_TTL.REAL_TIME);

      return location;
    } catch (error) {
      this.logger.error(`Cache error for ${cacheKey}: ${error.message}`);
      return this.repository.findStudentCurrentLocation(effectiveStudentId, schoolId);
    }
  }

  async getActiveSessions(
    schoolId: string,
    locationType?: AttendanceLocationType,
  ): Promise<Attendance[]> {
    const cacheKey = this.getCacheKey('active-sessions', {
      schoolId,
      ...(locationType && { locationType }),
    });

    try {
      const cached = await this.cacheManager.get<Attendance[]>(cacheKey);
      if (cached !== undefined) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);

      const sessions = await this.repository.findActiveSessions(schoolId, undefined, locationType);

      await this.cacheManager.set(cacheKey, sessions, this.CACHE_TTL.REAL_TIME);

      return sessions;
    } catch (error) {
      this.logger.error(`Cache error for ${cacheKey}: ${error.message}`);
      return this.repository.findActiveSessions(schoolId, undefined, locationType);
    }
  }

  async getLocationStatistics(
    schoolId: string,
  ): Promise<Array<{ locationType: AttendanceLocationType; count: number }>> {
    const cacheKey = this.getCacheKey('location-stats', { schoolId });

    try {
      const cached =
        await this.cacheManager.get<Array<{ locationType: AttendanceLocationType; count: number }>>(
          cacheKey,
        );

      if (cached !== undefined) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);

      const stats = await this.repository.countStudentsByLocation(schoolId);

      await this.cacheManager.set(cacheKey, stats, this.CACHE_TTL.REAL_TIME);

      return stats;
    } catch (error) {
      this.logger.error(`Cache error for ${cacheKey}: ${error.message}`);
      return this.repository.countStudentsByLocation(schoolId);
    }
  }

  async findAll(
    filters: {
      schoolId?: string;
      studentId?: string;
      locationType?: AttendanceLocationType;
      locationId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      includeDeleted?: boolean;
    },
    pagination: {
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
    user?: { sub?: string; roles?: string[] },
  ): Promise<{
    data: AttendanceDisplayRecord[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = pagination.page || 1;
    const limit = Math.min(pagination.limit || 10, 100);
    const skip = (page - 1) * limit;

    const accessibleStudentFilter = await this.resolveAccessibleStudentWhere(
      filters.studentId,
      filters.schoolId,
      user,
    );

    const cacheKey = this.getCacheKey('list-student-identity-v3', {
      ...filters,
      tenantSchoolId: this.cacheScope(filters.schoolId),
      ...this.serializeStudentFilter(accessibleStudentFilter),
      page,
      limit,
      sortBy: pagination.sortBy || 'timestamp',
      sortOrder: pagination.sortOrder || 'desc',
      viewer: user?.sub || 'anonymous',
      viewerRoles: user?.roles?.slice().sort().join(',') || 'none',
    });

    try {
      const cached = await this.cacheManager.get<any>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);
    } catch (error) {
      this.logger.warn(`Cache get failed: ${error.message}`);
    }

    const where: Prisma.AttendanceWhereInput = {};

    if (filters.schoolId) where.schoolId = filters.schoolId;
    if (accessibleStudentFilter !== undefined) {
      where.studentId = accessibleStudentFilter;
    }
    if (filters.locationType) where.locationType = filters.locationType;
    if (filters.locationId) where.locationId = filters.locationId;

    if (user?.roles?.includes('Teacher') && filters.schoolId) {
      const scope = await this.resolveTeacherAttendanceScope(filters.schoolId, user);
      if (!scope.classIds.length && !scope.timetableIds.length) {
        where.studentId = this.EMPTY_STUDENT_FILTER_SENTINEL;
      } else {
        where.OR = [
          ...(scope.classIds.length ? [{ classId: { in: scope.classIds } }] : []),
          ...(scope.timetableIds.length ? [{ timetableId: { in: scope.timetableIds } }] : []),
        ];
      }
    }

    if (filters.dateFrom || filters.dateTo) {
      where.timestamp = {};
      if (filters.dateFrom) where.timestamp.gte = filters.dateFrom;
      if (filters.dateTo) where.timestamp.lte = filters.dateTo;
    }

    const orderBy: Prisma.AttendanceOrderByWithRelationInput = {};
    const sortField = pagination.sortBy || 'timestamp';
    orderBy[sortField] = pagination.sortOrder || 'desc';

    const [data, total] = await Promise.all([
      this.repository.findMany(where, skip, limit, orderBy, filters.includeDeleted),
      this.repository.count(where, filters.includeDeleted),
    ]);

    const result = {
      data: await this.attachStudentIdentity(data, filters.schoolId),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };

    try {
      await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.LIST);
    } catch (error) {
      this.logger.warn(`Cache set failed: ${error.message}`);
    }

    return result;
  }

  async findOne(
    id: string,
    includeDeleted = false,
    schoolId?: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<AttendanceDisplayRecord | null> {
    const cacheKey = this.getCacheKey('one-student-identity-v3', {
      id,
      includeDeleted,
      schoolId: this.cacheScope(schoolId),
      viewer: user?.sub || 'anonymous',
      viewerRoles: user?.roles?.slice().sort().join(',') || 'none',
    });

    try {
      const cached = await this.cacheManager.get<AttendanceDisplayRecord | null>(cacheKey);
      if (cached !== undefined) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);
    } catch (error) {
      this.logger.warn(`Cache get failed: ${error.message}`);
    }

    const record = await this.repository.findById(id, includeDeleted);
    await this.assertAttendanceAccess(record, schoolId, user);
    const displayed = record ? (await this.attachStudentIdentity([record], schoolId))[0] : null;

    try {
      await this.cacheManager.set(cacheKey, displayed, this.CACHE_TTL.LIST);
    } catch (error) {
      this.logger.warn(`Cache set failed: ${error.message}`);
    }

    return displayed;
  }

  async getStatistics(
    schoolId: string,
    dateFrom: Date,
    dateTo: Date,
  ): Promise<{
    totalCheckIns: number;
    totalCheckOuts: number;
    activeStudents: number;
    completedSessions: number;
    averageDuration: number;
  }> {
    const cacheKey = this.getCacheKey('statistics', {
      schoolId,
      from: dateFrom.toISOString(),
      to: dateTo.toISOString(),
    });

    try {
      const cached = await this.cacheManager.get<any>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);
    } catch (error) {
      this.logger.warn(`Cache get failed: ${error.message}`);
    }

    const stats = await this.repository.getStatistics(schoolId, dateFrom, dateTo);
    const completedSessions = Math.min(stats.totalCheckIns, stats.totalCheckOuts);
    const averageDuration = 0;

    const result = {
      ...stats,
      completedSessions,
      averageDuration,
    };

    try {
      await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STATISTICS);
    } catch (error) {
      this.logger.warn(`Cache set failed: ${error.message}`);
    }

    return result;
  }

  async getStudentHistory(
    studentId: string,
    schoolId: string,
    dateFrom?: Date,
    dateTo?: Date,
    limit = 100,
    user?: { sub?: string; roles?: string[] },
  ): Promise<Attendance[]> {
    const effectiveStudentId = await this.resolveAccessibleStudentId(studentId, schoolId, user);

    const cacheKey = this.getCacheKey('student-history', {
      studentId: effectiveStudentId,
      schoolId,
      ...(dateFrom && { from: dateFrom.toISOString() }),
      ...(dateTo && { to: dateTo.toISOString() }),
      limit,
      viewer: user?.sub || 'anonymous',
    });

    try {
      const cached = await this.cacheManager.get<Attendance[]>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);
    } catch (error) {
      this.logger.warn(`Cache get failed: ${error.message}`);
    }

    const where: Prisma.AttendanceWhereInput = {
      studentId: effectiveStudentId,
      schoolId,
    };

    if (dateFrom || dateTo) {
      where.timestamp = {};
      if (dateFrom) where.timestamp.gte = dateFrom;
      if (dateTo) where.timestamp.lte = dateTo;
    }

    const history = await this.repository.findMany(where, 0, limit, { timestamp: 'desc' }, false);

    try {
      await this.cacheManager.set(cacheKey, history, this.CACHE_TTL.HISTORICAL);
    } catch (error) {
      this.logger.warn(`Cache set failed: ${error.message}`);
    }

    return history;
  }

  async getDashboardData(schoolId: string): Promise<{
    locationStats: Array<{ locationType: AttendanceLocationType; count: number }>;
    activeSessions: number;
    todayCheckIns: number;
    todayCheckOuts: number;
  }> {
    const cacheKey = this.getCacheKey('dashboard', { schoolId });

    try {
      const cached = await this.cacheManager.get<any>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);
    } catch (error) {
      this.logger.warn(`Cache get failed: ${error.message}`);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [locationStats, activeSessions, todayStats] = await Promise.all([
      this.getLocationStatistics(schoolId),
      this.getActiveSessions(schoolId),
      this.repository.getStatistics(schoolId, today, tomorrow),
    ]);

    const result = {
      locationStats,
      activeSessions: activeSessions.length,
      todayCheckIns: todayStats.totalCheckIns,
      todayCheckOuts: todayStats.totalCheckOuts,
    };

    try {
      await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.REAL_TIME);
    } catch (error) {
      this.logger.warn(`Cache set failed: ${error.message}`);
    }

    return result;
  }

  private serializeStudentFilter(
    filter: Prisma.StringFilter<'Attendance'> | string | undefined,
  ): Record<string, string> {
    if (filter === undefined) {
      return {};
    }

    if (typeof filter === 'string') {
      return { studentFilter: filter };
    }

    if (Array.isArray(filter.in)) {
      return { studentFilter: filter.in.slice().sort().join(',') };
    }

    return { studentFilter: JSON.stringify(filter) };
  }

  private async resolveAccessibleStudentWhere(
    requestedStudentId: string | undefined,
    schoolId: string | undefined,
    user?: { sub?: string; roles?: string[] },
  ): Promise<Prisma.StringFilter<'Attendance'> | string | undefined> {
    if (!schoolId || !user?.sub || !user.roles?.length) {
      return requestedStudentId;
    }

    if (user.roles.includes('Student')) {
      const studentId = await this.resolveCurrentStudentProfileId(user.sub, schoolId);
      if (requestedStudentId && requestedStudentId !== studentId) {
        throw new ForbiddenException('Students can only access their own attendance records');
      }

      return studentId;
    }

    if (user.roles.includes('Parent')) {
      const childIds = await this.resolveParentChildIds(user.sub, schoolId);

      if (requestedStudentId) {
        if (!childIds.includes(requestedStudentId)) {
          throw new ForbiddenException(
            'Parents can only access attendance for their linked children',
          );
        }

        return requestedStudentId;
      }

      return {
        in: childIds.length > 0 ? childIds : [this.EMPTY_STUDENT_FILTER_SENTINEL],
      };
    }

    return requestedStudentId;
  }

  private async resolveAccessibleStudentId(
    requestedStudentId: string,
    schoolId: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<string> {
    const filter = await this.resolveAccessibleStudentWhere(requestedStudentId, schoolId, user);

    if (filter === undefined) {
      return requestedStudentId;
    }

    if (typeof filter === 'string') {
      return filter;
    }

    if (Array.isArray(filter.in) && filter.in.length === 1) {
      return filter.in[0];
    }

    throw new ForbiddenException('Student access could not be resolved');
  }

  private async resolveCurrentStudentProfileId(userId: string, schoolId: string): Promise<string> {
    const student = await this.prisma.students.findFirst({
      where: {
        userId,
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found for current user');
    }

    return student.id;
  }

  private async resolveParentChildIds(parentUserId: string, schoolId: string): Promise<string[]> {
    const links = await this.prisma.parentStudents.findMany({
      where: {
        parentId: parentUserId,
        OR: [{ schoolId }, { schoolId: null }],
        students: {
          schoolId,
          isDeleted: false,
        },
      },
      select: { studentId: true },
    });

    return links
      .map((link) => link.studentId)
      .filter((studentId): studentId is string => Boolean(studentId));
  }

  private async assertAttendanceAccess(
    record: Attendance | null,
    schoolId?: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<void> {
    if (!record) {
      return;
    }

    if (schoolId && record.schoolId !== schoolId) {
      throw new NotFoundException(`Attendance record with ID "${record.id}" not found`);
    }

    if (!schoolId || !user?.sub || !user.roles?.length) {
      return;
    }

    if (user.roles.includes('Student')) {
      const studentId = await this.resolveCurrentStudentProfileId(user.sub, schoolId);
      if (record.studentId !== studentId) {
        throw new ForbiddenException('Students can only access their own attendance records');
      }
    }

    if (user.roles.includes('Parent')) {
      const childIds = await this.resolveParentChildIds(user.sub, schoolId);
      if (!childIds.includes(record.studentId)) {
        throw new ForbiddenException(
          'Parents can only access attendance for their linked children',
        );
      }
    }

    if (user.roles.includes('Teacher')) {
      const scope = await this.resolveTeacherAttendanceScope(schoolId, user);
      const allowed =
        (record.classId && scope.classIds.includes(record.classId)) ||
        (record.timetableId && scope.timetableIds.includes(record.timetableId));
      if (!allowed) {
        throw new ForbiddenException('Teacher does not have access to this attendance record');
      }
    }
  }

  private async resolveTeacherAttendanceScope(
    schoolId: string,
    user: { sub?: string },
  ): Promise<{ classIds: string[]; timetableIds: string[] }> {
    const teacherId = user.sub;
    if (!teacherId) throw new ForbiddenException('Teacher context is invalid');
    const [classSubjects, timetables] = await Promise.all([
      this.prisma.classSubjects.findMany({
        where: { schoolId, teacherId },
        select: { classId: true },
      }),
      this.prisma.timetables.findMany({
        where: { schoolId, teacherId },
        select: { id: true, classId: true },
      }),
    ]);
    return {
      classIds: [...new Set([
        ...classSubjects.map((row) => row.classId),
        ...timetables.map((row) => row.classId).filter((id): id is string => Boolean(id)),
      ])],
      timetableIds: timetables.map((row) => row.id),
    };
  }
}
