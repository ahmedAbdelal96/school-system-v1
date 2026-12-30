import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { SubjectMaterialRepository } from '../repositories/subject-material.repository';
import { SubjectMaterialStatsEntity, SubjectMaterialEntity } from '../entities';

/**
 * Analytics and statistics for Subject Materials.
 * Provides aggregated data for dashboards and reports with caching.
 */
@Injectable()
export class SubjectMaterialStatisticsService {
  // Cache TTL for statistics (5 minutes)
  private readonly CACHE_TTL_STATS = 300_000;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly materialRepo: SubjectMaterialRepository,
  ) {}

  // =========================================================================
  // SCHOOL STATISTICS
  // =========================================================================

  /**
   * Get comprehensive school-wide material statistics (with caching)
   */
  async getSchoolStats(schoolId: string): Promise<SubjectMaterialStatsEntity> {
    const cacheKey = `materials:stats:school:${schoolId}`;

    // Try cache first
    const cached = await this.cacheManager.get<SubjectMaterialStatsEntity>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fetch all stats in parallel
    const [aggregateStats, countByType, recentUploads, visibleCount, hiddenCount] =
      await Promise.all([
        this.materialRepo.getAggregateStats(schoolId),
        this.materialRepo.countByType(schoolId),
        this.materialRepo.getRecentUploads(schoolId, 5),
        this.materialRepo.count({ schoolId, isVisible: true }),
        this.materialRepo.count({ schoolId, isVisible: false }),
      ]);

    const stats: SubjectMaterialStatsEntity = {
      totalMaterials: aggregateStats._count || 0,
      visibleMaterials: visibleCount,
      hiddenMaterials: hiddenCount,
      totalViews: aggregateStats._sum.viewCount || 0,
      totalDownloads: aggregateStats._sum.downloadCount || 0,
      materialsByType: countByType.reduce(
        (acc, item) => {
          acc[item.materialType] = item._count;
          return acc;
        },
        {} as Record<string, number>,
      ),
      recentUploads: recentUploads.map((m) => this.mapToEntity(m)),
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, stats, this.CACHE_TTL_STATS);

    return stats;
  }

  // =========================================================================
  // TEACHER STATISTICS
  // =========================================================================

  /**
   * Get material statistics for a specific teacher (with caching)
   */
  async getTeacherStats(teacherId: string, schoolId: string) {
    const cacheKey = `materials:stats:teacher:${schoolId}:${teacherId}`;

    // Try cache first
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) {
      return cached;
    }

    const stats = await this.materialRepo.getTeacherStats(teacherId, schoolId);

    const result = {
      totalMaterials: stats._count || 0,
      totalViews: stats._sum.viewCount || 0,
      totalDownloads: stats._sum.downloadCount || 0,
      materialsByType: stats.byType.reduce(
        (acc, item) => {
          acc[item.materialType] = item._count;
          return acc;
        },
        {} as Record<string, number>,
      ),
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL_STATS);

    return result;
  }

  // =========================================================================
  // SUBJECT STATISTICS
  // =========================================================================

  /**
   * Get material statistics for a specific subject (with caching)
   */
  async getSubjectStats(subjectId: string, schoolId: string) {
    const cacheKey = `materials:stats:subject:${schoolId}:${subjectId}`;

    // Try cache first
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) {
      return cached;
    }

    const stats = await this.materialRepo.getSubjectStats(subjectId, schoolId);

    const result = {
      totalMaterials: stats._count || 0,
      totalViews: stats._sum.viewCount || 0,
      totalDownloads: stats._sum.downloadCount || 0,
      materialsByType: stats.byType.reduce(
        (acc, item) => {
          acc[item.materialType] = item._count;
          return acc;
        },
        {} as Record<string, number>,
      ),
    };

    // Cache the result
    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL_STATS);

    return result;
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
