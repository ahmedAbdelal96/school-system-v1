import { Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentRepository } from '../repositories/student.repository';
import { StudentValidationService } from './student-validation.service';
import { QueryStudentsDto } from '../dto';
import { StudentEntity } from '../entities/student.entity';
import { Prisma, StudentStatus } from '@prisma/client';
import { StudentCurrentPlacementService } from './student-current-placement.service';
import { randomUUID } from 'crypto';

/**
 * ============================================================================
 * STUDENT QUERY SERVICE (Read Operations with Caching)
 * ============================================================================
 *
 * **Single Responsibility**: Read Operations ONLY (CQRS Pattern)
 *
 * **Responsibilities**:
 * - Query students with pagination and filters
 * - Search students by name/email/phone
 * - Find single student by ID
 * - Cache management for performance
 * - Cache invalidation coordination
 *
 * **NOT Responsible For**:
 * - ❌ Write Operations → StudentService
 * - ❌ Validation → StudentValidationService
 * - ❌ Database Access → StudentRepository
 * - ❌ Bulk Operations → StudentBulkService
 * - ❌ Statistics → StudentStatisticsService
 *
 * **CQRS Pattern Benefits**:
 * - Separate read model from write model
 * - Optimize reads with caching without affecting writes
 * - Scale reads independently (can add read replicas)
 * - Different query strategies for different use cases
 *
 * **Caching Strategy**:
 * - Individual student: 1 hour TTL (rarely changes)
 * - Student lists: 30 minutes TTL (moderate change frequency)
 * - Search results: 15 minutes TTL (dynamic, short-lived)
 * - Cache invalidation on any mutation (create/update/delete)
 *
 * **Performance Impact**:
 * - Cached queries: 1-3ms (99% faster)
 * - Database queries: 50-150ms
 * - Cache hit rate target: >85%
 *
 * ============================================================================
 */

@Injectable()
export class StudentQueryService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  // Cache key prefixes for organization
  private readonly CACHE_PREFIX = {
    FIND_BY_ID: 'student:v2:id',
    FIND_BY_SCHOOL: 'student:v2:school',
    FIND_BY_CLASS: 'student:v2:class',
    FIND_BY_GRADE: 'student:v2:grade',
    SEARCH: 'student:v2:search',
    LIST: 'student:v2:list',
  };

  // Cache TTL (Time To Live) in seconds
  private readonly CACHE_TTL = {
    FIND_ONE: 3600, // 1 hour - students rarely change
    FIND_MANY: 1800, // 30 minutes - lists change moderately
    SEARCH: 900, // 15 minutes - search results are dynamic
  };

  private readonly CACHE_VERSION_TTL = 86_400;
  private readonly knownSchoolScopes = new Set<string>();
  private static readonly MAX_KNOWN_SCHOOL_SCOPES = 5_000;

  constructor(
    private readonly repository: StudentRepository,
    private readonly validationService: StudentValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext(StudentQueryService.name);
  }
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // FIND ONE (Single Student)
  // =========================================================================

  /**
   * Find student by ID with caching
   *
   * **Caching Strategy**:
   * - Cache Key: student:id:{uuid}
   * - TTL: 1 hour
   * - Hit Rate: ~90% (students are queried frequently but change rarely)
   *
   * **Performance**:
   * - Cache HIT: ~2ms
   * - Cache MISS: ~80ms (database query)
   *
   * **Cache Invalidation**:
   * - On update: clearCache(id)
   * - On delete: clearCache(id)
   *
   * @param id - Student UUID
   * @param schoolId - Optional tenant scope; HTTP callers pass the current school
   * @returns Student entity or null
   */
  async findOne(id: string, schoolId?: string): Promise<StudentEntity | null> {
    // Try cache first
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.FIND_BY_ID}:${cacheVersion}:${this.cacheScope(schoolId)}:${currentAcademicYearId || 'no-current-year'}:${id}`;
    const cached = await this.cacheManager.get<StudentEntity | null>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for student: ${id}`);
      return cached;
    }

    this.logger.debug(`Cache MISS for student: ${id}`);

    // Query database
    const student =
      currentAcademicYearId === undefined
        ? await this.repository.findById(id, false, schoolId)
        : await this.repository.findById(id, false, schoolId, currentAcademicYearId);

    if (!student) {
      // Cache null results to prevent repeated queries for non-existent IDs
      await this.cacheManager.set(cacheKey, null, this.CACHE_TTL.FIND_ONE);
      return null;
    }

    const entity = this.toEntity(student, currentAcademicYearId !== undefined);

    // Store in cache
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.FIND_ONE);

    return entity;
  }

  // =========================================================================
  // FIND MANY (List with Pagination and Filters)
  // =========================================================================

  /**
   * Find students with advanced filtering and pagination
   *
   * **Supported Filters**:
   * - schoolId (required for multi-tenant isolation)
   * - classId (optional)
   * - gradeLevelId (optional)
   * - status (Active, Inactive, Graduated, etc.)
   * - search (full-text search on user name/email/phone)
   *
   * **Pagination**:
   * - Default: 10 items per page
   * - Max: 100 items per page (DoS protection)
   *
   * **Caching**:
   * - Cache Key: Includes all filter params for uniqueness
   * - TTL: 30 minutes
   * - Trade-off: Many unique cache keys vs freshness
   *
   * **Performance**:
   * - Without cache: 50-150ms
   * - With cache: 2-5ms
   *
   * @param query - Query parameters (filters, pagination, sorting)
   * @returns Paginated result with students and metadata
   */
  async findAll(query: QueryStudentsDto): Promise<{
    data: StudentEntity[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  }> {
    const {
      page = 1,
      limit = 10,
      search,
      schoolId,
      classId,
      gradeLevelId,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    this.logger.debug(`Finding students: school=${schoolId}, page=${safePage}, limit=${safeLimit}`);

    // Build cache key from all parameters
    const normalizedQuery = {
      ...query,
      page: safePage,
      limit: safeLimit,
      currentAcademicYearId,
    };
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.LIST}:${this.cacheScope(schoolId)}:${cacheVersion}:${JSON.stringify(normalizedQuery)}`;
    const cached = await this.cacheManager.get<any>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for student list`);
      return cached;
    }

    this.logger.debug(`Cache MISS for student list`);

    // Calculate pagination
    const skip = (safePage - 1) * safeLimit;

    // Build where clause
    const where: Prisma.StudentsWhereInput = {};

    if (schoolId) {
      where.schoolId = schoolId;
    }

    const currentPlacementWhere = currentAcademicYearId
      ? {
          studentAcademicYears: {
            some: {
              academicYearId: currentAcademicYearId,
              status: { in: ['Active', 'Inactive', 'Suspended'] },
              ...(classId ? { classId } : {}),
              ...(gradeLevelId ? { gradeLevelId } : {}),
            },
          },
        }
      : currentAcademicYearId === null && (classId || gradeLevelId)
        ? { id: { in: [] } }
        : {};

    if (currentAcademicYearId === undefined && classId) {
      where.classId = classId;
    }

    if (currentAcademicYearId === undefined && gradeLevelId) {
      where.gradeLevelId = gradeLevelId;
    }

    if (status) {
      where.status = status;
    }

    // Search across user fields (name, email, phone)
    if (search?.trim()) {
      const normalizedSearch = search.trim();
      const phoneTokens = this.buildPhoneSearchTokens(normalizedSearch);

      where.OR = [
        { studentCode: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          users: {
            fullName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          users: {
            nameAr: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          users: {
            email: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        ...phoneTokens.map((token) => ({
          users: {
            phone: { contains: token, mode: 'insensitive' as const },
          },
        })),
      ];
    }
    Object.assign(where, currentPlacementWhere);

    // Get total count for pagination metadata
    const total = await this.repository.count(where);

    // Get students with pagination and sorting
    const students =
      currentAcademicYearId === undefined
        ? await this.repository.findMany(where, skip, safeLimit, { [sortBy]: sortOrder })
        : await this.repository.findMany(
            where,
            skip,
            safeLimit,
            { [sortBy]: sortOrder },
            currentAcademicYearId,
          );

    const result = {
      data: students.map((s) => this.toEntity(s, currentAcademicYearId !== undefined)),
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };

    // Cache result
    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.FIND_MANY);

    return result;
  }

  // =========================================================================
  // FIND BY SCHOOL (Multi-Tenant Support)
  // =========================================================================

  /**
   * Find all students in a school with optional filters
   *
   * **Multi-Tenant Isolation**: Always filter by schoolId
   *
   * **Use Case**:
   * - School dashboard showing all students
   * - Admin viewing school roster
   *
   * **Caching**:
   * - Cache Key: student:school:{schoolId}:{filters}
   * - TTL: 30 minutes
   *
   * @param schoolId - School UUID
   * @param filters - Optional filters (class, grade, status)
   * @returns Array of student entities
   */
  async findBySchool(
    schoolId: string,
    filters?: {
      classId?: string;
      gradeLevelId?: string;
      status?: StudentStatus;
    },
  ): Promise<StudentEntity[]> {
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.FIND_BY_SCHOOL}:${cacheVersion}:${schoolId}:${currentAcademicYearId || 'no-current-year'}:${JSON.stringify(filters || {})}`;
    const cached = await this.cacheManager.get<StudentEntity[]>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for school students: ${schoolId}`);
      return cached;
    }

    this.logger.debug(`Cache MISS for school students: ${schoolId}`);

    const students = await this.repository.findBySchool(schoolId, filters, currentAcademicYearId);
    const entities = students.map((s) => this.toEntity(s, currentAcademicYearId !== undefined));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.FIND_MANY);

    return entities;
  }

  // =========================================================================
  // FIND BY CLASS
  // =========================================================================

  /**
   * Find all students in a specific class
   *
   * **Use Case**:
   * - Teacher viewing class roster
   * - Taking attendance for a class
   * - Assigning homework to a class
   *
   * **Performance**: Uses idx_students_school_class index
   *
   * **Caching**:
   * - Cache Key: student:class:{classId}
   * - TTL: 30 minutes
   * - Cache invalidated when student assigned to class
   *
   * @param classId - Class UUID
   * @returns Array of student entities
   */
  async findByClass(classId: string, schoolId?: string): Promise<StudentEntity[]> {
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.FIND_BY_CLASS}:${cacheVersion}:${this.cacheScope(schoolId)}:${currentAcademicYearId || 'no-current-year'}:${classId}`;
    const cached = await this.cacheManager.get<StudentEntity[]>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for class students: ${classId}`);
      return cached;
    }

    this.logger.debug(`Cache MISS for class students: ${classId}`);

    const students = await this.repository.findByClass(classId, schoolId, currentAcademicYearId);
    const entities = students.map((s) => this.toEntity(s, currentAcademicYearId !== undefined));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.FIND_MANY);

    return entities;
  }

  // =========================================================================
  // FIND BY GRADE LEVEL
  // =========================================================================

  /**
   * Find all students in a specific grade level
   *
   * **Use Case**:
   * - Grade-level coordinator viewing all students
   * - Generating grade-level reports
   * - Planning grade-level activities
   *
   * **Performance**: Uses idx_students_grade_deleted index
   *
   * **Caching**:
   * - Cache Key: student:grade:{gradeLevelId}
   * - TTL: 30 minutes
   *
   * @param gradeLevelId - Grade Level UUID
   * @returns Array of student entities
   */
  async findByGradeLevel(gradeLevelId: string, schoolId?: string): Promise<StudentEntity[]> {
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.FIND_BY_GRADE}:${cacheVersion}:${this.cacheScope(schoolId)}:${currentAcademicYearId || 'no-current-year'}:${gradeLevelId}`;
    const cached = await this.cacheManager.get<StudentEntity[]>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for grade students: ${gradeLevelId}`);
      return cached;
    }

    this.logger.debug(`Cache MISS for grade students: ${gradeLevelId}`);

    const students = await this.repository.findByGradeLevel(
      gradeLevelId,
      schoolId,
      currentAcademicYearId,
    );
    const entities = students.map((s) => this.toEntity(s, currentAcademicYearId !== undefined));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.FIND_MANY);

    return entities;
  }

  // =========================================================================
  // SEARCH STUDENTS
  // =========================================================================

  /**
   * Search students by name, email, or phone
   *
   * **Full-Text Search**: Case-insensitive across multiple fields
   *
   * **Search Fields**:
   * - User full name (English)
   * - User full name (Arabic)
   * - User email
   *
   * **Performance Note**:
   * - No index on name/email fields → slower than direct queries
   * - Limited to 50 results by default
   * - Consider PostgreSQL full-text search for better performance
   *
   * **Caching**:
   * - Cache Key: student:search:{schoolId}:{searchTerm}
   * - TTL: 15 minutes (shorter because search is dynamic)
   *
   * @param schoolId - School UUID (required for multi-tenant)
   * @param searchTerm - Search query
   * @param limit - Max results (default 50)
   * @returns Array of matching student entities
   */
  async search(schoolId: string, searchTerm: string, limit = 50): Promise<StudentEntity[]> {
    const safeLimit = this.normalizeLimit(limit, 50);
    const currentAcademicYearId = await this.getOperationalAcademicYearId(schoolId);
    const cacheVersion = await this.getCacheVersion(schoolId);
    const cacheKey = `${this.CACHE_PREFIX.SEARCH}:${cacheVersion}:${schoolId}:${currentAcademicYearId || 'no-current-year'}:${searchTerm}:${safeLimit}`;
    const cached = await this.cacheManager.get<StudentEntity[]>(cacheKey);

    if (cached !== undefined) {
      this.logger.debug(`Cache HIT for search: "${searchTerm}"`);
      return cached;
    }

    this.logger.debug(`Cache MISS for search: "${searchTerm}"`);

    const students =
      currentAcademicYearId === undefined
        ? await this.repository.search(schoolId, searchTerm, safeLimit)
        : await this.repository.search(schoolId, searchTerm, safeLimit, currentAcademicYearId);
    const entities = students.map((s) => this.toEntity(s, currentAcademicYearId !== undefined));

    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.SEARCH);

    return entities;
  }

  // =========================================================================
  // CACHE MANAGEMENT
  // =========================================================================

  /**
   * Clear cache for a specific student and related queries
   *
   * **When to Call**:
   * - After create: clear school/class/grade lists
   * - After update: clear student + school/class/grade lists
   * - After delete: clear student + school/class/grade lists
   *
   * **Cache Keys Cleared**:
   * 1. student:id:{id} - Individual student
   * 2. student:school:{schoolId}:* - All school queries
   * 3. student:class:{classId}:* - All class queries
   * 4. student:list:* - All list queries (conservative approach)
   *
   * **Trade-off**:
   * - Aggressive invalidation ensures freshness
   * - May clear more than needed (reduces hit rate temporarily)
   * - Better to be fresh than stale
   *
   * @param studentId - Student UUID
   * @param schoolId - School UUID
   * @param classId - Optional Class UUID
   * @param gradeLevelId - Optional Grade Level UUID
   */
  async clearCache(
    studentId: string,
    schoolId: string,
    classId?: string,
    gradeLevelId?: string,
  ): Promise<void> {
    this.logger.debug(`Clearing cache for student: ${studentId}, school: ${schoolId}`);

    try {
      // Rotate an exact version token. Every student list, search, and detail
      // key for the school becomes unreachable without wildcard support.
      await this.rotateCacheVersion(schoolId);
      if (classId || gradeLevelId) {
        this.logger.debug(
          `Placement cache invalidated for prior scope class=${classId || 'none'} grade=${gradeLevelId || 'none'}`,
        );
      }

      this.logger.debug(`Cache cleared for student: ${studentId}`);
    } catch (error) {
      // Log error but don't throw - cache invalidation failure shouldn't break operations
      this.logger.error(`Failed to clear cache for student ${studentId}:`, error);
    }
  }

  /**
   * Clear all student-related caches
   *
   * **Use Case**:
   * - After bulk operations (bulk create, bulk update, bulk delete)
   * - Manual cache reset (admin operation)
   * - After major data migrations
   *
   * **Impact**:
   * - Cache hit rate drops to 0% temporarily
   * - Database load increases temporarily
   * - System recovers within minutes as cache rebuilds
   *
   * **Alternative**:
   * - In production with Redis, use: KEYS student:* | xargs DEL
   */
  async clearAllCache(): Promise<void> {
    this.logger.warn('Clearing ALL student caches (expensive operation)');

    try {
      // Rotate only exact, previously observed school-scope tokens. This
      // invalidates all student read-model keys without resetting other modules
      // or relying on unsupported wildcard deletion.
      await Promise.all([...this.knownSchoolScopes].map((scope) => this.rotateCacheVersion(scope)));
      this.logger.warn(
        `Student caches invalidated for ${this.knownSchoolScopes.size} school scopes`,
      );
    } catch (error) {
      this.logger.error('Failed to clear all student caches:', error);
    }
  }

  private async getCacheVersion(schoolId?: string): Promise<string> {
    const scope = schoolId || 'unscoped';
    if (this.knownSchoolScopes.size < StudentQueryService.MAX_KNOWN_SCHOOL_SCOPES) {
      this.knownSchoolScopes.add(scope);
    }
    const versionKey = `${this.CACHE_PREFIX.LIST}:version:${scope}`;
    const cached = await this.cacheManager.get<string>(versionKey);
    if (cached) return cached;
    const version = randomUUID();
    await this.cacheManager.set(versionKey, version, this.CACHE_VERSION_TTL);
    return version;
  }

  private async rotateCacheVersion(schoolId?: string): Promise<void> {
    const scope = schoolId || 'unscoped';
    if (this.knownSchoolScopes.size < StudentQueryService.MAX_KNOWN_SCHOOL_SCOPES) {
      this.knownSchoolScopes.add(scope);
    }
    const versionKey = `${this.CACHE_PREFIX.LIST}:version:${scope}`;
    await this.cacheManager.set(versionKey, randomUUID(), this.CACHE_VERSION_TTL);
  }

  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  /**
   * Map Prisma model to Entity
   *
   * **Purpose**: Presentation layer transformation
   * - Adds computed fields
   * - Hides internal fields
   * - Type-safe entity for API responses
   *
   * **Why Duplicate in Service?**
   * - Query service may need different entity shapes
   * - Allows customization per use case
   * - Keeps services independent
   *
   * @param student - Prisma student model with relations
   * @returns Student entity for API response
   */
  private toEntity(student: any, useCurrentPlacement = false): StudentEntity {
    const { studentAcademicYears: currentEnrollments, ...studentData } = student;
    const currentEnrollment = currentEnrollments?.[0] ?? null;
    const terminalStatus = ['Graduated', 'Transferred'].includes(String(student.status));
    const currentPlacement = useCurrentPlacement && !terminalStatus ? currentEnrollment : null;

    return new StudentEntity({
      ...studentData,
      ...(useCurrentPlacement
        ? {
            gradeLevelId: currentPlacement?.gradeLevelId ?? null,
            classId: currentPlacement?.classId ?? null,
            currentPlacementStatus: currentPlacement
              ? currentPlacement.classId
                ? 'assigned'
                : 'pending'
              : 'unassigned',
            gradeLevel: currentPlacement?.gradeLevels ?? undefined,
            class: currentPlacement?.classes ?? undefined,
          }
        : {}),
      user: student.users,
      school: student.schools,
      class: useCurrentPlacement ? currentPlacement?.classes : student.classes,
      gradeLevel: useCurrentPlacement ? currentPlacement?.gradeLevels : student.gradeLevels,
    });
  }

  private async getOperationalAcademicYearId(
    schoolId?: string,
  ): Promise<string | null | undefined> {
    if (!schoolId || !this.currentPlacement) return undefined;
    return this.currentPlacement.getCurrentAcademicYearId(schoolId);
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return StudentQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), StudentQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(
      Math.max(normalized, StudentQueryService.MIN_LIMIT),
      StudentQueryService.MAX_LIMIT,
    );
  }

  private buildPhoneSearchTokens(searchTerm: string): string[] {
    const tokens = new Set<string>();
    const trimmed = searchTerm.trim();
    const digitsOnly = trimmed.replace(/\D/g, '');

    if (trimmed.length >= 3) {
      tokens.add(trimmed);
    }

    if (digitsOnly.length >= 3) {
      tokens.add(digitsOnly);

      if (digitsOnly.startsWith('20') && digitsOnly.length > 2) {
        const localNumber = `0${digitsOnly.slice(2)}`;
        tokens.add(localNumber);
        tokens.add(`+20${digitsOnly.slice(2)}`);
      }

      if (digitsOnly.startsWith('0') && digitsOnly.length > 1) {
        const withoutZero = digitsOnly.slice(1);
        tokens.add(withoutZero);
        tokens.add(`20${withoutZero}`);
        tokens.add(`+20${withoutZero}`);
      }
    }

    return Array.from(tokens);
  }
}
