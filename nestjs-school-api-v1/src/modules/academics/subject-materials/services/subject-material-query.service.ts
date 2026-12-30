import { ForbiddenException, Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { SubjectMaterialRepository } from '../repositories/subject-material.repository';
import { SubjectMaterialValidationService } from './subject-material-validation.service';
import { QuerySubjectMaterialsDto } from '../dto';
import { Prisma } from '@prisma/client';
import { SubjectMaterialEntity, SubjectMaterialsListResponse } from '../entities';

/**
 * Read operations for Subject Materials (CQRS - Query side).
 * All read operations with intelligent caching strategy.
 *
 * Caching Strategy:
 * - Single Material: 2 minutes (content rarely changes)
 * - Materials List: 30 seconds (frequently updated)
 * - My Materials: 30 seconds (teacher uploads often)
 * - Class Materials: 1 minute (students view often)
 * - Top Viewed/Downloaded: 5 minutes (changes slowly)
 */
@Injectable()
export class SubjectMaterialQueryService {
  // Cache TTL constants (in milliseconds)
  private readonly CACHE_TTL_SINGLE = 120_000; // 2 minutes
  private readonly CACHE_TTL_LIST = 30_000; // 30 seconds
  private readonly CACHE_TTL_MY_MATERIALS = 30_000; // 30 seconds
  private readonly CACHE_TTL_CLASS_MATERIALS = 60_000; // 1 minute
  private readonly CACHE_TTL_TOP_MATERIALS = 300_000; // 5 minutes

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly materialRepo: SubjectMaterialRepository,
    private readonly validation: SubjectMaterialValidationService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // SINGLE MATERIAL
  // =========================================================================

  /**
   * Find material by ID (with caching + view count increment)
   */
  async findById(id: string, schoolId: string, incrementView = true) {
    const cacheKey = `material:${schoolId}:${id}`;

    // Try cache first
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) {
      // Increment view count asynchronously (fire and forget)
      if (incrementView) {
        this.materialRepo.incrementViewCount(id).catch(() => {
          // Silently ignore view count errors
        });
      }
      return this.mapToEntity(cached);
    }

    // Fetch from database
    const material = await this.validation.validateMaterialExists(id);

    // Validate belongs to school
    if (material.schoolId !== schoolId) {
      throw new ForbiddenException('Material does not belong to this school');
    }

    // Increment view count
    if (incrementView) {
      await this.materialRepo.incrementViewCount(id);
    }

    // Cache the result
    await this.cacheManager.set(cacheKey, material, this.CACHE_TTL_SINGLE);

    return this.mapToEntity(material);
  }

  // =========================================================================
  // LIST MATERIALS (with filters)
  // =========================================================================

  /**
   * Find all materials with pagination and filtering (with caching)
   */
  async findAll(
    query: QuerySubjectMaterialsDto,
    schoolId: string,
  ): Promise<SubjectMaterialsListResponse> {
    const {
      page = 1,
      limit = 10,
      subjectId,
      teacherId,
      materialType,
      search,
      isVisible,
      uploadedFrom,
      uploadedTo,
      sortBy = 'uploadedAt',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    // Build cache key from query parameters
    const cacheKey = `materials:school:${schoolId}:list:${JSON.stringify(query)}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialsListResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    // Build where clause
    const where: Prisma.SubjectMaterialsWhereInput = { schoolId };
    if (subjectId) where.subjectId = subjectId;
    if (teacherId) where.teacherId = teacherId;
    if (materialType) where.materialType = materialType;
    if (isVisible !== undefined) where.isVisible = isVisible;

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { subject: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { subject: { is: { nameAr: { contains: search, mode: 'insensitive' } } } },
        {
          teacher: {
            is: { users: { fullName: { contains: search, mode: 'insensitive' } } },
          },
        },
        {
          teacher: {
            is: { users: { nameAr: { contains: search, mode: 'insensitive' } } },
          },
        },
      ];
    }

    if (uploadedFrom || uploadedTo) {
      where.uploadedAt = {};
      if (uploadedFrom) where.uploadedAt.gte = new Date(uploadedFrom);
      if (uploadedTo) where.uploadedAt.lte = new Date(uploadedTo);
    }

    // Build order by
    const orderBy: any = {};
    orderBy[sortBy] = sortOrder;

    // Fetch data in parallel
    const [materials, total] = await Promise.all([
      this.materialRepo.findMany(where, { skip, take: limit, orderBy }),
      this.materialRepo.count(where),
    ]);

    const response: SubjectMaterialsListResponse = {
      data: materials.map((m) => this.mapToEntity(m)),
      total,
      page,
      limit,
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, response, this.CACHE_TTL_LIST);

    return response;
  }

  // =========================================================================
  // MY MATERIALS (Teacher's materials)
  // =========================================================================

  /**
   * Find materials created by the current teacher (with caching)
   */
  async findMyMaterials(
    userId: string,
    schoolId: string,
    query: QuerySubjectMaterialsDto = {},
  ): Promise<SubjectMaterialsListResponse> {
    const {
      page = 1,
      limit = 10,
      subjectId,
      materialType,
      search,
      isVisible,
      uploadedFrom,
      uploadedTo,
      sortBy = 'uploadedAt',
      sortOrder = 'desc',
    } = query;

    // Validate user is a teacher
    const teacher = await this.validation.validateUserIsTeacher(userId, schoolId);

    const skip = (page - 1) * limit;

    // Build cache key
    const cacheKey = `materials:teacher:${schoolId}:${teacher.id}:list:${JSON.stringify(query)}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialsListResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const where: Prisma.SubjectMaterialsWhereInput = {
      teacherId: teacher.id,
      schoolId,
      ...(subjectId && { subjectId }),
      ...(materialType && { materialType }),
      ...(isVisible !== undefined && { isVisible }),
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { subject: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { subject: { is: { nameAr: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    if (uploadedFrom || uploadedTo) {
      where.uploadedAt = {};
      if (uploadedFrom) where.uploadedAt.gte = new Date(uploadedFrom);
      if (uploadedTo) where.uploadedAt.lte = new Date(uploadedTo);
    }

    const orderBy: Prisma.SubjectMaterialsOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [materials, total] = await Promise.all([
      this.materialRepo.findMany(where, { skip, take: limit, orderBy }),
      this.materialRepo.count(where),
    ]);

    const response: SubjectMaterialsListResponse = {
      data: materials.map((m) => this.mapToEntity(m)),
      total,
      page,
      limit,
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, response, this.CACHE_TTL_MY_MATERIALS);

    return response;
  }

  // =========================================================================
  // CLASS MATERIALS (for students)
  // =========================================================================

  /**
   * Find materials for a specific class (via ClassSubjects)
   * Only visible materials are returned
   */
  async findByClass(
    classId: string,
    schoolId: string,
    page = 1,
    limit = 10,
  ): Promise<SubjectMaterialsListResponse> {
    const skip = (page - 1) * limit;

    // Build cache key
    const cacheKey = `materials:class:${schoolId}:${classId}:page:${page}:limit:${limit}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialsListResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fetch materials (repository handles the ClassSubjects join)
    const materials = await this.materialRepo.findByClass(classId, schoolId, {
      skip,
      take: limit,
    });

    // Count total (we need to do this separately)
    const classSubjects = await this.materialRepo['prisma'].classSubjects.findMany({
      where: { classId, schoolId },
      select: { subjectId: true },
    });
    const subjectIds = classSubjects.map((cs) => cs.subjectId);

    const total =
      subjectIds.length > 0
        ? await this.materialRepo.count({
            subjectId: { in: subjectIds },
            schoolId,
            isVisible: true,
          })
        : 0;

    const response: SubjectMaterialsListResponse = {
      data: materials.map((m) => this.mapToEntity(m)),
      total,
      page,
      limit,
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, response, this.CACHE_TTL_CLASS_MATERIALS);

    return response;
  }

  // =========================================================================
  // TOP MATERIALS (Analytics)
  // =========================================================================

  /**
   * Get top viewed materials (with caching)
   */
  async getTopViewed(schoolId: string, limit = 10) {
    const cacheKey = `materials:top-viewed:${schoolId}:limit:${limit}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialEntity[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const materials = await this.materialRepo.getTopViewed(schoolId, limit);
    const result = materials.map((m) => this.mapToEntity(m));

    // Cache the result
    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL_TOP_MATERIALS);

    return result;
  }

  /**
   * Get top downloaded materials (with caching)
   */
  async getTopDownloaded(schoolId: string, limit = 10) {
    const cacheKey = `materials:top-downloaded:${schoolId}:limit:${limit}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialEntity[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const materials = await this.materialRepo.getTopDownloaded(schoolId, limit);
    const result = materials.map((m) => this.mapToEntity(m));

    // Cache the result
    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL_TOP_MATERIALS);

    return result;
  }

  // =========================================================================
  // DOWNLOAD TRACKING
  // =========================================================================

  /**
   * Increment download count (no caching, direct write)
   */
  async incrementDownloadCount(id: string): Promise<void> {
    await this.materialRepo.incrementDownloadCount(id);

    // Invalidate single material cache
    const cacheKey = `material:${this.cacheScope()}:${id}`;
    await this.cacheManager.del(cacheKey);
  }

  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  /**
   * Map Prisma model to Entity
   */
  private mapToEntity(material: any): SubjectMaterialEntity {
    return new SubjectMaterialEntity({
      id: material.id,
      schoolId: material.schoolId,
      subjectId: material.subjectId,
      teacherId: material.teacherId,
      title: material.title,
      titleAr: material.titleAr,
      description: material.description,
      materialType: material.materialType,
      fileUrl: material.fileUrl,
      externalUrl: material.externalUrl,
      fileSize: material.fileSize,
      viewCount: material.viewCount,
      downloadCount: material.downloadCount,
      isVisible: material.isVisible,
      uploadedAt: material.uploadedAt,
      createdAt: material.createdAt,
      updatedAt: material.updatedAt,
      subjectName: material.subject?.name,
      subjectNameAr: material.subject?.nameAr,
      teacherName: material.teacher?.users?.fullName,
      teacherNameAr: material.teacher?.users?.nameAr,
    });
  }
}
