import { ForbiddenException, Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { TimetableRepository } from '../repositories/timetable.repository';
import { TimetableValidationService } from './timetable-validation.service';
import { QueryTimetablesDto } from '../dto';
import { TimetableEntity, PaginatedTimetablesResponse } from '../entities/timetable.entity';
import { Prisma } from '@prisma/client';

/**
 * Read operations for the Timetable module (CQRS - Query side).
 * All queries go through cache for performance.
 * Weekly timetables are heavily cached since they rarely change.
 */
@Injectable()
export class TimetableQueryService {
  private readonly CACHE_TTL = {
    SINGLE: 120_000, // 2 minutes
    LIST: 30_000, // 30 seconds
    WEEKLY: 300_000, // 5 minutes - weekly schedules change infrequently
    SCHOOL_FULL: 180_000, // 3 minutes
  };

  constructor(
    private readonly repository: TimetableRepository,
    private readonly validation: TimetableValidationService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // FIND ONE
  // =========================================================================

  async findOne(id: string): Promise<TimetableEntity> {
    const cacheKey = `timetable:${this.cacheScope()}:${id}`;
    const cached = await this.cacheManager.get<TimetableEntity>(cacheKey);
    if (cached) return cached;

    const timetable = await this.validation.validateTimetableExists(id);
    const entity = this.mapToEntity(timetable);

    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.SINGLE);
    return entity;
  }

  // =========================================================================
  // FIND ALL (Paginated + Filtered)
  // =========================================================================

  async findAll(query: QueryTimetablesDto): Promise<PaginatedTimetablesResponse> {
    const { page = 1, limit = 10, sortBy = 'dayOfWeek', sortOrder = 'asc', ...filters } = query;

    const cacheKey = `timetable:list:${this.cacheScope(query.schoolId)}:${JSON.stringify(query)}`;
    const cached = await this.cacheManager.get<PaginatedTimetablesResponse>(cacheKey);
    if (cached) return cached;

    // Build where clause
    const where: Prisma.TimetablesWhereInput = {};
    if (filters.schoolId) where.schoolId = filters.schoolId;
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.classId) where.classId = filters.classId;
    if (filters.subjectId) where.subjectId = filters.subjectId;
    if (filters.teacherId) where.teacherId = filters.teacherId;
    if (filters.dayOfWeek) where.dayOfWeek = filters.dayOfWeek;
    if (filters.status) where.status = filters.status;
    if (filters.termId) where.termId = filters.termId;
    if (filters.location) {
      where.location = { contains: filters.location, mode: 'insensitive' };
    }

    const [total, timetables] = await Promise.all([
      this.repository.count(where),
      this.repository.findMany(where, {
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);
    const result: PaginatedTimetablesResponse = {
      data: timetables.map((t) => this.mapToEntity(t)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.LIST);
    return result;
  }

  // =========================================================================
  // WEEKLY TIMETABLE VIEWS
  // =========================================================================

  async getClassWeeklyTimetable(
    classId: string,
    academicYearId?: string,
    termId?: string,
    actor?: { id: string; schoolId?: string | null; roles?: string[] },
  ): Promise<TimetableEntity[]> {
    const schoolId = await this.assertClassWeekAccess(classId, academicYearId, actor);
    const cacheKey = `timetable:class-week:${this.cacheScope(schoolId)}:${classId}:${academicYearId || 'current'}:${termId || 'current'}`;
    const cached = await this.cacheManager.get<TimetableEntity[]>(cacheKey);
    if (cached) return cached;

    const timetables = await this.repository.findClassWeekly(
      classId,
      academicYearId,
      termId,
      schoolId ?? undefined,
    );
    const entities = timetables.map((t) => this.mapToEntity(t));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.WEEKLY);
    return entities;
  }

  /**
   * Class-week access: platform operators may read any class; school
   * administration and teachers are confined to their own school; students
   * and parents may only read the class they (or their child) are currently
   * assigned to. Returns the school scope to apply to the query, or null
   * for platform operators. Fails closed without an actor.
   */
  private async assertClassWeekAccess(
    classId: string,
    academicYearId: string | undefined,
    actor?: { id: string; schoolId?: string | null; roles?: string[] },
  ): Promise<string | null> {
    if (!actor?.id) {
      throw new ForbiddenException('Authenticated school context is required');
    }
    const roles = new Set((actor.roles ?? []).map((role) => role.toLowerCase()));
    if (roles.has('superadmin') || roles.has('itsupport')) {
      return actor.schoolId ?? null;
    }
    if (!actor.schoolId) {
      throw new ForbiddenException('Authenticated school context is required');
    }
    if (roles.has('admin') || roles.has('manager') || roles.has('teacher')) {
      return actor.schoolId;
    }
    if (roles.has('student') || roles.has('parent')) {
      const studentIds = roles.has('student')
        ? await this.repository.findStudentIdsByUserId(actor.id, actor.schoolId)
        : await this.repository.findChildStudentIdsByParentUserId(actor.id, actor.schoolId);
      const yearId =
        academicYearId ?? (await this.repository.findCurrentAcademicYearId(actor.schoolId));
      const classIds = yearId
        ? await this.repository.findAssignedClassIds(studentIds, actor.schoolId, yearId)
        : [];
      if (!classIds.includes(classId)) {
        throw new ForbiddenException('You do not have access to this class timetable');
      }
      return actor.schoolId;
    }
    throw new ForbiddenException('You do not have access to this class timetable');
  }

  async getTeacherWeeklyTimetable(
    teacherId: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<TimetableEntity[]> {
    const cacheKey = `timetable:teacher-week:${this.cacheScope()}:${teacherId}:${academicYearId || 'current'}:${termId || 'current'}`;
    const cached = await this.cacheManager.get<TimetableEntity[]>(cacheKey);
    if (cached) return cached;

    const timetables = await this.repository.findTeacherWeekly(teacherId, academicYearId, termId);
    const entities = timetables.map((t) => this.mapToEntity(t));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.WEEKLY);
    return entities;
  }

  async getRoomTimetable(
    schoolId: string,
    location: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<TimetableEntity[]> {
    const cacheKey = `timetable:room:${schoolId}:${location}:${academicYearId || 'current'}:${termId || 'current'}`;
    const cached = await this.cacheManager.get<TimetableEntity[]>(cacheKey);
    if (cached) return cached;

    const timetables = await this.repository.findRoomWeekly(
      schoolId,
      location,
      academicYearId,
      termId,
    );
    const entities = timetables.map((t) => this.mapToEntity(t));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.WEEKLY);
    return entities;
  }

  async getSchoolTimetable(
    schoolId: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<TimetableEntity[]> {
    const cacheKey = `timetable:school-full:${schoolId}:${academicYearId || 'current'}:${termId || 'current'}`;
    const cached = await this.cacheManager.get<TimetableEntity[]>(cacheKey);
    if (cached) return cached;

    const timetables = await this.repository.findSchoolFull(schoolId, academicYearId, termId);
    const entities = timetables.map((t) => this.mapToEntity(t));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.SCHOOL_FULL);
    return entities;
  }

  // =========================================================================
  // SUBSTITUTIONS
  // =========================================================================

  async getSubstitutions(schoolId: string, from?: string, to?: string) {
    const entries = await this.repository.findSubstitutions(schoolId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });

    return entries.map((t) => this.mapToEntity(t));
  }

  // =========================================================================
  // CACHE MANAGEMENT
  // =========================================================================

  async clearCache(schoolId: string): Promise<void> {
    try {
      // cache-manager doesn't support wildcard deletion natively.
      // Clear known cache keys for this school specifically.
      const prefixes = [
        `timetable:class-week:`,
        `timetable:teacher-week:`,
        `timetable:room:${schoolId}:`,
        `timetable:school-full:${schoolId}:`,
      ];
      // Individual keys are invalidated naturally via TTL
      // For critical cache invalidation, we clear stats keys
      await Promise.all([
        this.cacheManager.del(`timetable:school-full:${schoolId}:current`),
        this.cacheManager.del(`timetable:stats:${schoolId}:all`),
        this.cacheManager.del(`timetable:workload:${schoolId}:all`),
        this.cacheManager.del(`timetable:rooms:${schoolId}:all`),
      ]);
    } catch {
      // Cache clear failure shouldn't break operations
    }
  }

  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  mapToEntity(timetable: any): TimetableEntity {
    return new TimetableEntity({
      id: timetable.id,
      schoolId: timetable.schoolId || '',
      academicYearId: timetable.academicYearId,
      classId: timetable.classId || '',
      subjectId: timetable.subjectId || '',
      teacherId: timetable.teacherId,
      dayOfWeek: timetable.dayOfWeek || '',
      startTime: timetable.startTime,
      endTime: timetable.endTime,
      periodNumber: timetable.periodNumber,
      location: timetable.location,
      status: timetable.status || 'active',
      originalTeacherId: timetable.originalTeacherId,
      substitutionDate: timetable.substitutionDate,
      substitutionReason: timetable.substitutionReason,
      createdAt: timetable.createdAt || new Date(),
      updatedAt: timetable.updatedAt || new Date(),
      // Relation names
      schoolName: timetable.schools?.name,
      className: timetable.classes?.name,
      subjectName: timetable.subjects?.name,
      teacherName: timetable.users?.fullName,
      academicYearName: timetable.academicYears?.name,
      termId: timetable.termId,
      termName: timetable.terms?.name,
    });
  }
}
