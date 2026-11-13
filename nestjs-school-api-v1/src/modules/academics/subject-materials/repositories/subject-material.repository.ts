import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';

/** Reusable transaction client type */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * Data access layer for Subject Materials.
 * All database operations go through this repository.
 *
 * Note: Hard delete only (schema has no soft delete fields)
 */
@Injectable()
export class SubjectMaterialRepository {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  /**
   * Standard includes for material queries (subject + teacher info)
   */
  private defaultIncludes() {
    return {
      subject: {
        select: { id: true, name: true, nameAr: true },
      },
      teacher: {
        select: {
          id: true,
          users: {
            select: { id: true, fullName: true, nameAr: true },
          },
        },
      },
    };
  }

  /**
   * Create a new material
   */
  async create(data: Prisma.SubjectMaterialsUncheckedCreateInput, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.subjectMaterials.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Find material by ID with full details
   */
  async findById(id: string) {
    return this.prisma.subjectMaterials.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Find material by ID (raw, no relations) - for validation
   */
  async findByIdRaw(id: string) {
    return this.prisma.subjectMaterials.findUnique({
      where: { id },
    });
  }

  /**
   * Find many materials with filters, pagination, and sorting
   */
  async findMany(
    where: Prisma.SubjectMaterialsWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.SubjectMaterialsOrderByWithRelationInput;
    },
  ) {
    return this.prisma.subjectMaterials.findMany({
      where,
      include: this.defaultIncludes(),
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { uploadedAt: 'desc' },
    });
  }

  /**
   * Count materials matching filters
   */
  async count(where: Prisma.SubjectMaterialsWhereInput) {
    return this.prisma.subjectMaterials.count({ where });
  }

  /**
   * Update a material
   */
  async update(
    id: string,
    data: Prisma.SubjectMaterialsUncheckedUpdateInput,
    tx?: PrismaTransaction,
  ) {
    const client = tx || this.prisma;
    return client.subjectMaterials.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Delete a material (hard delete - no soft delete fields in schema)
   */
  async delete(id: string, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.subjectMaterials.delete({
      where: { id },
    });
  }

  // =========================================================================
  // QUERY OPERATIONS
  // =========================================================================

  /**
   * Find materials by teacher ID
   */
  async findByTeacher(
    teacherId: string,
    schoolId: string,
    options?: {
      skip?: number;
      take?: number;
      isVisible?: boolean;
    },
  ) {
    const where: Prisma.SubjectMaterialsWhereInput = {
      teacherId,
      schoolId,
      ...(options?.isVisible !== undefined && { isVisible: options.isVisible }),
    };

    return this.findMany(where, {
      skip: options?.skip,
      take: options?.take,
    });
  }

  /**
   * Find materials by subject ID
   */
  async findBySubject(
    subjectId: string,
    schoolId: string,
    options?: {
      skip?: number;
      take?: number;
      visibleOnly?: boolean;
    },
  ) {
    const where: Prisma.SubjectMaterialsWhereInput = {
      subjectId,
      schoolId,
      ...(options?.visibleOnly && { isVisible: true }),
    };

    return this.findMany(where, {
      skip: options?.skip,
      take: options?.take,
    });
  }

  /**
   * Find visible materials for a class (via TeacherSubjects + ClassSubjects)
   * This queries materials for subjects taught in a specific class
   */
  async findByClass(
    classId: string,
    schoolId: string,
    options?: {
      skip?: number;
      take?: number;
    },
  ) {
    // First get subject IDs for this class
    const classSubjects = await this.prisma.classSubjects.findMany({
      where: { classId, schoolId },
      select: { subjectId: true },
    });

    const subjectIds = classSubjects.map((cs) => cs.subjectId);

    if (subjectIds.length === 0) {
      return [];
    }

    return this.findMany(
      {
        subjectId: { in: subjectIds },
        schoolId,
        isVisible: true,
      },
      {
        skip: options?.skip,
        take: options?.take,
      },
    );
  }

  // =========================================================================
  // VIEW & DOWNLOAD TRACKING
  // =========================================================================

  /**
   * Increment view count (atomic operation)
   */
  async incrementViewCount(id: string) {
    return this.prisma.subjectMaterials.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });
  }

  /**
   * Increment download count (atomic operation)
   */
  async incrementDownloadCount(id: string) {
    return this.prisma.subjectMaterials.update({
      where: { id },
      data: { downloadCount: { increment: 1 } },
    });
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk create materials (for teacher batch uploads)
   */
  async createMany(data: Prisma.SubjectMaterialsUncheckedCreateInput[], tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.subjectMaterials.createMany({
      data,
      skipDuplicates: true,
    });
  }

  /**
   * Bulk delete materials by IDs
   */
  async deleteMany(ids: string[], tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.subjectMaterials.deleteMany({
      where: { id: { in: ids } },
    });
  }

  /**
   * Bulk toggle visibility
   */
  async updateManyVisibility(ids: string[], isVisible: boolean, tx?: PrismaTransaction) {
    const client = tx || this.prisma;
    return client.subjectMaterials.updateMany({
      where: { id: { in: ids } },
      data: { isVisible },
    });
  }

  // =========================================================================
  // STATISTICS & ANALYTICS
  // =========================================================================

  /**
   * Get top viewed materials
   */
  async getTopViewed(schoolId: string, limit = 10) {
    return this.prisma.subjectMaterials.findMany({
      where: { schoolId, isVisible: true },
      orderBy: { viewCount: 'desc' },
      take: limit,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Get top downloaded materials
   */
  async getTopDownloaded(schoolId: string, limit = 10) {
    return this.prisma.subjectMaterials.findMany({
      where: { schoolId, isVisible: true },
      orderBy: { downloadCount: 'desc' },
      take: limit,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Count materials by type for a school
   */
  async countByType(schoolId: string) {
    return this.prisma.subjectMaterials.groupBy({
      by: ['materialType'],
      where: { schoolId },
      _count: true,
    });
  }

  /**
   * Get aggregate stats (total views, downloads)
   */
  async getAggregateStats(schoolId: string) {
    return this.prisma.subjectMaterials.aggregate({
      where: { schoolId },
      _sum: {
        viewCount: true,
        downloadCount: true,
      },
      _count: true,
    });
  }

  /**
   * Get recently uploaded materials
   */
  async getRecentUploads(schoolId: string, limit = 5) {
    return this.prisma.subjectMaterials.findMany({
      where: { schoolId },
      orderBy: { uploadedAt: 'desc' },
      take: limit,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Get teacher's material statistics
   */
  async getTeacherStats(teacherId: string, schoolId: string) {
    const materials = await this.prisma.subjectMaterials.aggregate({
      where: { teacherId, schoolId },
      _sum: {
        viewCount: true,
        downloadCount: true,
      },
      _count: true,
    });

    const byType = await this.prisma.subjectMaterials.groupBy({
      by: ['materialType'],
      where: { teacherId, schoolId },
      _count: true,
    });

    return { ...materials, byType };
  }

  /**
   * Get subject's material statistics
   */
  async getSubjectStats(subjectId: string, schoolId: string) {
    const materials = await this.prisma.subjectMaterials.aggregate({
      where: { subjectId, schoolId },
      _sum: {
        viewCount: true,
        downloadCount: true,
      },
      _count: true,
    });

    const byType = await this.prisma.subjectMaterials.groupBy({
      by: ['materialType'],
      where: { subjectId, schoolId },
      _count: true,
    });

    return { ...materials, byType };
  }
}
