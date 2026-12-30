import {
  Injectable,
  Inject,
  InternalServerErrorException,
  ForbiddenException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradingScalesRepository } from '../repositories/grading-scales.repository';
import { GradingScalesValidationService } from './grading-scales-validation.service';
import { QueryGradingScalesDto, CalculateGradeDto } from '../dto';
import {
  GradingScaleEntity,
  GradeItemEntity,
  PaginatedGradingScalesResponse,
  CalculateGradeResponse,
} from '../entities/grading-scale.entity';

/**
 * ============================================================================
 * GRADING SCALES QUERY SERVICE (Read Operations)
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
 * - Default scale per school: 5 minutes (rarely changes)
 * - Individual scale: 2 minutes
 * - Paginated lists: No cache (too many variations)
 *
 * ============================================================================
 */

@Injectable()
export class GradingScalesQueryService {
  private readonly CACHE_TTL = {
    DEFAULT_SCALE: 300, // 5 minutes
    SINGLE_SCALE: 120, // 2 minutes
  };

  constructor(
    private readonly repository: GradingScalesRepository,
    private readonly validationService: GradingScalesValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext(GradingScalesQueryService.name);
  }
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  private mapToEntity(scale: any): GradingScaleEntity {
    return new GradingScaleEntity({
      id: scale.id,
      schoolId: scale.schoolId || '',
      name: scale.name || '',
      nameAr: scale.nameAr,
      description: scale.description,
      isDefault: scale.isDefault || false,
      createdAt: scale.createdAt || new Date(),
      updatedAt: scale.updatedAt || new Date(),
      schoolName: scale.schools?.name,
      grades: scale.gradingScaleItems?.map(
        (g: any) =>
          new GradeItemEntity({
            id: g.id,
            gradingScaleId: g.gradingScaleId || '',
            grade: g.grade || '',
            gradeAr: g.gradeAr,
            minScore: g.minScore ? parseFloat(g.minScore.toString()) : 0,
            maxScore: g.maxScore ? parseFloat(g.maxScore.toString()) : 0,
            gpaValue: g.gpaValue ? parseFloat(g.gpaValue.toString()) : undefined,
            description: g.description,
            descriptionAr: g.descriptionAr,
            passingGrade: g.passingGrade || false,
            order: g.order,
            createdAt: g.createdAt || new Date(),
            updatedAt: g.updatedAt || new Date(),
          }),
      ),
      gradesCount: scale._count?.gradingScaleItems || scale.gradingScaleItems?.length || 0,
    });
  }

  // =========================================================================
  // CACHE HELPERS
  // =========================================================================

  private getCacheKey(type: string, ...params: string[]): string {
    return `grading-scales:${type}:${params.join(':')}`;
  }

  private async ensureScaleScope(scaleId: string, currentSchoolId?: string | null): Promise<void> {
    if (!currentSchoolId) {
      return;
    }

    const scale = await this.repository.findById(scaleId);
    if (!scale) {
      throw new NotFoundException('Grading scale not found');
    }
    if (scale.schoolId !== currentSchoolId) {
      throw new ForbiddenException('Grading scale is outside tenant scope');
    }
  }

  async invalidateCache(schoolId?: string, scaleId?: string): Promise<void> {
    if (scaleId) {
      await this.cacheManager.del(this.getCacheKey('single', this.cacheScope(schoolId), scaleId));
    }
    if (schoolId) {
      await this.cacheManager.del(this.getCacheKey('default', schoolId));
    }
  }

  // =========================================================================
  // QUERY OPERATIONS
  // =========================================================================

  /**
   * Get paginated list of grading scales with filtering
   */
  async findAll(query: QueryGradingScalesDto): Promise<PaginatedGradingScalesResponse> {
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', ...filters } = query;

    this.logger.log(`Fetching grading scales - Page: ${page}, Limit: ${limit}`);

    // Build where clause
    const where: any = {};

    if (filters.schoolId) where.schoolId = filters.schoolId;
    if (filters.isDefault !== undefined) where.isDefault = filters.isDefault;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { nameAr: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    // Get total count and data in parallel
    const [total, gradingScales] = await Promise.all([
      this.repository.count(where),
      this.repository.findMany(where, (page - 1) * limit, limit, { [sortBy]: sortOrder }),
    ]);

    const totalPages = Math.ceil(total / limit);

    this.logger.log(`Found ${gradingScales.length} grading scales out of ${total} total`);

    return {
      data: gradingScales.map((scale) => this.mapToEntity(scale)),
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
   * Get grading scale by ID with caching
   */
  async findOne(id: string, currentSchoolId?: string | null): Promise<GradingScaleEntity> {
    this.logger.log(`Fetching grading scale: ${id}`);
    await this.ensureScaleScope(id, currentSchoolId);

    // Check cache first
    const cacheKey = this.getCacheKey('single', this.cacheScope(currentSchoolId), id);
    const cached = await this.cacheManager.get<GradingScaleEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for grading scale: ${id}`);
      return cached;
    }

    // Validate existence
    await this.validationService.validateScaleExists(id);

    const scale = await this.repository.findById(id);
    const entity = this.mapToEntity(scale);

    // Cache the result
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.SINGLE_SCALE);

    return entity;
  }

  /**
   * Get default grading scale for school with caching
   */
  async getDefaultForSchool(schoolId: string): Promise<GradingScaleEntity | null> {
    this.logger.log(`Fetching default grading scale for school ${schoolId}`);

    // Check cache first
    const cacheKey = this.getCacheKey('default', schoolId);
    const cached = await this.cacheManager.get<GradingScaleEntity | null>(cacheKey);
    if (cached !== undefined) {
      this.logger.debug(`Cache hit for default scale: ${schoolId}`);
      return cached;
    }

    const defaultScale = await this.repository.findDefaultBySchool(schoolId);

    if (!defaultScale) {
      // Cache null result too (no default set)
      await this.cacheManager.set(cacheKey, null, this.CACHE_TTL.DEFAULT_SCALE);
      return null;
    }

    const entity = this.mapToEntity(defaultScale);

    // Cache the result
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.DEFAULT_SCALE);

    return entity;
  }

  /**
   * Calculate grade for a given score
   */
  async calculateGrade(
    scaleId: string,
    dto: CalculateGradeDto,
    currentSchoolId?: string | null,
  ): Promise<CalculateGradeResponse> {
    this.logger.log(`Calculating grade for score ${dto.score} in scale ${scaleId}`);
    await this.ensureScaleScope(scaleId, currentSchoolId);

    // Validate scale exists and score is in range
    await this.validationService.validateScaleExists(scaleId);

    const items = await this.repository.findGradeItemsByScale(scaleId);

    // Find matching grade (sorted by minScore descending for correct matching)
    const sortedItems = [...items].sort(
      (a, b) =>
        parseFloat(b.minScore?.toString() || '0') - parseFloat(a.minScore?.toString() || '0'),
    );

    const matchingGrade = sortedItems.find((grade) => {
      const min = parseFloat(grade.minScore?.toString() || '0');
      const max = parseFloat(grade.maxScore?.toString() || '0');
      return dto.score >= min && dto.score <= max;
    });

    if (!matchingGrade) {
      // This will throw BadRequestException
      await this.validationService.validateScoreInRange(scaleId, dto.score);
      // If we reach here (shouldn't happen), return empty response
      throw new InternalServerErrorException(
        'Unexpected state: no grade found after validation passed',
      );
    }

    return {
      grade: matchingGrade.grade || '',
      gradeAr: matchingGrade.gradeAr || undefined,
      gpaValue: matchingGrade.gpaValue ? parseFloat(matchingGrade.gpaValue.toString()) : undefined,
      passing: matchingGrade.passingGrade || false,
      score: dto.score,
      description: matchingGrade.description || undefined,
      descriptionAr: matchingGrade.descriptionAr || undefined,
    };
  }

  /**
   * Get all grading scales for a school
   */
  async findBySchool(schoolId: string): Promise<GradingScaleEntity[]> {
    this.logger.log(`Fetching grading scales for school: ${schoolId}`);

    const scales = await this.repository.findBySchool(schoolId);
    return scales.map((scale) => this.mapToEntity(scale));
  }
}
