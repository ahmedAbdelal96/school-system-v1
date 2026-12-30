import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { QueryAuditLogsDto, CreateAuditLogDto, AuditAction, AuditEntity } from './dto';
import { AuditLogEntity, AuditLogSummaryEntity, PaginatedAuditLogsResponse } from './entities';
import { Prisma } from '@prisma/client';

@Injectable()
export class AuditLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}

  /**
   * School scope for audit reads: rows stamped with this school, plus
   * legacy rows written before the stamp existed whose actor belonged to
   * this school. A platform actor's rows about this school are included
   * through the stamp; another school's rows never match either branch.
   */
  private schoolScope(schoolId: string): Prisma.AuditLogsWhereInput {
    return {
      OR: [
        { schoolId },
        { schoolId: null, users: { is: { schoolId } } },
      ],
    };
  }

  /**
   * @desc Create
   * @param createDto - The data for creating the audit log
   * @returns The created audit log
   */
  async createAuditLog(createDto: CreateAuditLogDto): Promise<void> {
    try {
      await this.prisma.auditLogs.create({
        data: {
          // Stamp the school at write time: explicit DTO value wins, then
          // the request's tenant context. Null = platform-level action.
          schoolId: createDto.schoolId ?? this.tenantContext?.getSchoolId() ?? null,
          userId: createDto.userId,
          action: createDto.action || 'UNKNOWN',
          category: createDto.entity || 'GENERAL',
          resourceType: createDto.entity || null,
          resourceId: createDto.entityId || null,
          ipAddress: createDto.ipAddress,
          userAgent: createDto.userAgent,
          details: {
            oldValues: createDto.oldValues,
            newValues: createDto.newValues,
            metadata: createDto.metadata,
          },
          severity: 'info',
        },
      });

      // لا نحتاج لتسجيل هذا في الـ logger العادي لأنه سجل مراجعة
    } catch (error) {
      // في حالة فشل تسجيل سجل المراجعة، نسجل في logger العادي
      this.logger.error(
        `Failed to create audit log: ${error.message}`,
        error.stack,
        'AuditLogsService.createAuditLog',
      );
      // لا نرمي الخطأ لأن فشل تسجيل المراجعة لا يجب أن يوقف العملية الأصلية
    }
  }

  /**
   * @desc Search in Audit Log
   */
  async findAuditLogs(
    query: QueryAuditLogsDto,
    schoolId?: string,
  ): Promise<PaginatedAuditLogsResponse> {
    const {
      page = 1,
      limit = 10,
      userId,
      action,
      entity,
      entityId,
      startDate,
      endDate,
      search,
      ipAddress,
      includeChanges = false,
      sortByDate = true,
    } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogsWhereInput = {};
    const andFilters: Prisma.AuditLogsWhereInput[] = [];

    if (schoolId) {
      andFilters.push(this.schoolScope(schoolId));
    }

    if (userId) {
      where.userId = userId;
    }

    if (action) {
      where.action = action;
    }

    if (entity) {
      andFilters.push({
        OR: [{ category: entity }, { resourceType: entity }],
      });
    }

    if (entityId) {
      where.resourceId = entityId;
    }

    if (ipAddress) {
      where.ipAddress = { contains: ipAddress };
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    if (search) {
      andFilters.push({
        OR: [
          { resourceId: { contains: search } },
          { ipAddress: { contains: search } },
          { action: { contains: search } },
          { category: { contains: search } },
          { resourceType: { contains: search } },
        ],
      });
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    const totalItems = await this.prisma.auditLogs.count({ where });

    const orderBy = sortByDate ? { createdAt: 'desc' as const } : { createdAt: 'desc' as const };

    const includeObj: any = {
      users: {
        select: {
          id: true,
          fullName: true,
          nameAr: true,
          email: true,
          roleId: true,
        },
      },
    };

    // Add role information if required
    if (includeChanges) {
      includeObj.users.roles = {
        select: {
          name: true,
        },
      };
    }

    const auditLogs = await this.prisma.auditLogs.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: includeObj,
    });

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: auditLogs.map((log) => this.mapAuditLogToEntity(log, includeChanges)),
      page,
      limit,
      totalPages,
      totalItems,
    };
  }

  /**
   * @desc Get Audit Log by ID
   */
  async findAuditLogById(logId: string, schoolId?: string): Promise<AuditLogEntity> {
    const auditLog = await this.prisma.auditLogs.findFirst({
      where: {
        id: parseInt(logId),
        ...(schoolId ? this.schoolScope(schoolId) : {}),
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            roleId: true,
          },
          include: {
            roles: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (!auditLog) {
      throw new NotFoundException('Audit log not found');
    }

    return this.mapAuditLogToEntity(auditLog, true);
  }

  /**
   * @desc Get Audit Log Statistics
   */
  async getAuditStats(schoolId?: string): Promise<AuditLogSummaryEntity> {
    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const schoolScopeWhere = schoolId ? this.schoolScope(schoolId) : undefined;

    const [
      totalLogs,
      logsLast24Hours,
      logsLast7Days,
      logsLast30Days,
      topActions,
      topCategories,
      activeUsers,
    ] = await Promise.all([
      this.prisma.auditLogs.count({
        where: schoolScopeWhere,
      }),
      this.prisma.auditLogs.count({
        where: {
          ...(schoolScopeWhere || {}),
          createdAt: { gte: last24Hours },
        },
      }),
      this.prisma.auditLogs.count({
        where: {
          ...(schoolScopeWhere || {}),
          createdAt: { gte: last7Days },
        },
      }),
      this.prisma.auditLogs.count({
        where: {
          ...(schoolScopeWhere || {}),
          createdAt: { gte: last30Days },
        },
      }),
      this.prisma.auditLogs.groupBy({
        by: ['action'],
        where: schoolScopeWhere,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.auditLogs.groupBy({
        by: ['category'],
        where: schoolScopeWhere,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.auditLogs.groupBy({
        by: ['userId'],
        where: {
          ...(schoolScopeWhere || {}),
          createdAt: { gte: last30Days },
        },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
    ]);

    return {
      totalLogs,
      logsLast24Hours,
      logsLast7Days,
      logsLast30Days,
      topActions: topActions.map((item) => ({
        action: item.action,
        count: item._count?.id || 0,
      })),
      topEntities: topCategories.map((item) => ({
        entity: item.category,
        count: item._count?.id || 0,
      })),
      activeUsers: activeUsers
        .filter((user) => user.userId)
        .map((user) => ({
          userId: user.userId!,
          userName: 'Unknown User', // Will be updated later
          actionCount: user._count?.id || 0,
        })),
    };
  }

  /**
   * @desc Clean up old audit logs
   */
  async cleanupOldLogs(daysToKeep: number = 365): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.prisma.auditLogs.deleteMany({
      where: {
        createdAt: { lt: cutoffDate },
      },
    });

    this.logger.log(
      `Cleaned up ${result.count} old audit logs older than ${daysToKeep} days`,
      'AuditLogsService.cleanupOldLogs',
    );

    return result.count;
  }

  /**
   * @desc Export audit logs
   */
  async exportAuditLogs(query: QueryAuditLogsDto, schoolId?: string): Promise<any[]> {
    // نسخ الاستعلام وتعيين حد كبير للتصدير
    const exportQuery = { ...query, page: 1, limit: 10000, includeChanges: true };

    const result = await this.findAuditLogs(exportQuery, schoolId);

    return result.data.map((log) => ({
      id: log.id,
      timestamp: log.timestamp,
      userId: log.userId,
      userName: log.user?.fullName || 'Unknown',
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      oldValues: log.oldValues,
      newValues: log.newValues,
      metadata: log.metadata,
    }));
  }

  /**
   * @desc Helper methods for logging common actions
   */
  async logUserAction(
    userId: string,
    schoolId: string,
    action: AuditAction,
    entity: AuditEntity,
    entityId: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string,
    userAgent?: string,
    metadata?: any,
  ): Promise<void> {
    await this.createAuditLog({
      userId,
      schoolId,
      action,
      entity,
      entityId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
      metadata,
    });
  }

  async logStudentAction(
    userId: string,
    schoolId: string,
    action: AuditAction,
    studentId: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.logUserAction(
      userId,
      schoolId,
      action,
      AuditEntity.STUDENT,
      studentId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
    );
  }

  async logGradeAction(
    userId: string,
    schoolId: string,
    action: AuditAction,
    gradeId: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.logUserAction(
      userId,
      schoolId,
      action,
      AuditEntity.GRADE,
      gradeId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
    );
  }

  async logAttendanceAction(
    userId: string,
    schoolId: string,
    action: AuditAction,
    attendanceId: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.logUserAction(
      userId,
      schoolId,
      action,
      AuditEntity.ATTENDANCE,
      attendanceId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
    );
  }

  async logActivityAction(
    userId: string,
    schoolId: string,
    action: AuditAction,
    activityId: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.logUserAction(
      userId,
      schoolId,
      action,
      AuditEntity.ACTIVITY,
      activityId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
    );
  }

  private mapAuditLogToEntity(log: any, includeChanges: boolean = false): AuditLogEntity {
    const details = log.details;

    return {
      id: log.id.toString(),
      userId: log.userId,
      action: log.action,
      schoolId: log.schoolId ?? undefined,
      entity: log.resourceType || log.category,
      entityId: log.resourceId,
      oldValues: includeChanges && details?.oldValues ? details.oldValues : undefined,
      newValues: includeChanges && details?.newValues ? details.newValues : undefined,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      timestamp: log.createdAt,
      metadata: includeChanges && details?.metadata ? details.metadata : undefined,
      user: log.users
        ? {
            id: log.users.id,
            fullName: log.users.fullName,
            nameAr: log.users.nameAr,
            email: log.users.email,
            role: log.users.roles?.name,
          }
        : undefined,
    };
  }
}
