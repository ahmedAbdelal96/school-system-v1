import { Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradeLevelsRepository } from '../repositories/grade-levels.repository';
import { GradeLevelsValidationService } from './grade-levels-validation.service';
import { QueryGradeLevelsDto } from '../dto';
import { GradeLevelEntity } from '../entities/grade-level.entity';
import { Prisma } from '@prisma/client';

/**
 * ============================================================================
 * GRADE LEVELS QUERY SERVICE (Read Operations)
 * ============================================================================
 *
 * **Single Responsibility**: Read operations ONLY
 *
 * **Purpose**:
 * - Handle all read/query operations
 * - Implement intelligent caching
 * - Provide pagination and filtering
 *
 * **Caching Strategy**:
 * - School grade levels list: 5 minutes (rarely changes)
 * - Single grade level: 2 minutes
 * - Paginated queries: No cache (too many variations)
 *
 * ============================================================================
 */

export interface PaginatedGradeLevelsResponse {
  data: GradeLevelEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

@Injectable()
export class GradeLevelsQueryService {
  private readonly CACHE_TTL = {
    SCHOOL_LIST: 300, // 5 minutes
    SINGLE: 120, // 2 minutes
  };

  constructor(
    private readonly repository: GradeLevelsRepository,
    private readonly validationService: GradeLevelsValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext(GradeLevelsQueryService.name);
  }
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  private mapToEntity(gradeLevel: any): GradeLevelEntity {
    return new GradeLevelEntity({
      id: gradeLevel.id,
      schoolId: gradeLevel.schoolId,
      name: gradeLevel.name,
      nameAr: gradeLevel.nameAr,
      code: gradeLevel.code,
      stage: gradeLevel.stage,
      description: gradeLevel.description,
      displayOrder: gradeLevel.displayOrder,
      isDeleted: gradeLevel.isDeleted,
      deletedAt: gradeLevel.deletedAt,
      deletedBy: gradeLevel.deletedBy,
      createdAt: gradeLevel.createdAt,
      updatedAt: gradeLevel.updatedAt,
      schoolName: gradeLevel.schools?.name,
    });
  }

  // =========================================================================
  // CACHE HELPERS
  // =========================================================================

  private getCacheKey(type: string, ...params: string[]): string {
    return `grade-levels:${type}:${params.join(':')}`;
  }

  async invalidateCache(schoolId?: string, gradeLevelId?: string): Promise<void> {
    if (gradeLevelId) {
      await this.cacheManager.del(this.getCacheKey('single', this.cacheScope(schoolId), gradeLevelId));
    }
    if (schoolId) {
      await this.cacheManager.del(this.getCacheKey('school', schoolId));
    }
  }

  // =========================================================================
  // QUERY OPERATIONS
  // =========================================================================

  /**
   * Get paginated list of grade levels with filtering
   */
  async findAll(query: QueryGradeLevelsDto): Promise<PaginatedGradeLevelsResponse> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'displayOrder',
      sortOrder = 'asc',
      search,
      schoolId,
      includeDeleted = false,
    } = query;

    this.logger.log(`Fetching grade levels - Page: ${page}, Limit: ${limit}, School: ${schoolId}`);

    // Build where clause
    const where: Prisma.GradeLevelsWhereInput = {
      ...(schoolId && { schoolId }),
      ...(includeDeleted ? {} : { isDeleted: false }),
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Resolve orderBy
    const orderBy = this.resolveOrderBy(sortBy, sortOrder);

    // Get total count and data in parallel
    const [total, gradeLevels] = await Promise.all([
      this.repository.count(where),
      this.repository.findMany(where, (page - 1) * limit, limit, orderBy),
    ]);

    const totalPages = Math.ceil(total / limit);

    this.logger.log(`Found ${gradeLevels.length} grade levels out of ${total} total`);

    return {
      data: gradeLevels.map((gl) => this.mapToEntity(gl)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get grade level by ID with caching
   */
  async findOne(id: string, includeDeleted = false): Promise<GradeLevelEntity> {
    this.logger.log(`Fetching grade level: ${id}`);

    // Check cache first (only for non-deleted)
    if (!includeDeleted) {
      const cacheKey = this.getCacheKey('single', this.cacheScope(), id);
      const cached = await this.cacheManager.get<GradeLevelEntity>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for grade level: ${id}`);
        return cached;
      }
    }

    // Validate existence
    await this.validationService.validateGradeLevelExists(id, includeDeleted);

    const gradeLevel = await this.repository.findById(id, includeDeleted);
    const entity = this.mapToEntity(gradeLevel);

    // Cache the result (only for non-deleted)
    if (!includeDeleted && !entity.isDeleted) {
      const cacheKey = this.getCacheKey('single', this.cacheScope(), id);
      await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.SINGLE);
    }

    return entity;
  }

  /**
   * Get all grade levels for a school with caching
   */
  async findBySchool(schoolId: string): Promise<GradeLevelEntity[]> {
    this.logger.log(`Fetching grade levels for school: ${schoolId}`);

    // Check cache first
    const cacheKey = this.getCacheKey('school', schoolId);
    const cached = await this.cacheManager.get<GradeLevelEntity[]>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for school grade levels: ${schoolId}`);
      return cached;
    }

    const gradeLevels = await this.repository.findBySchool(schoolId);
    const entities = gradeLevels.map((gl) => this.mapToEntity(gl));

    // Cache the result
    await this.cacheManager.set(cacheKey, entities, this.CACHE_TTL.SCHOOL_LIST);

    return entities;
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  private resolveOrderBy(
    sortBy: string,
    sortOrder: 'asc' | 'desc',
  ): Prisma.GradeLevelsOrderByWithRelationInput {
    switch (sortBy) {
      case 'name':
        return { name: sortOrder };
      case 'code':
        return { code: sortOrder };
      case 'createdAt':
        return { createdAt: sortOrder };
      case 'stage':
        return { stage: sortOrder };
      default:
        return { displayOrder: sortOrder };
    }
  }
}
