import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { SubjectMaterialRepository } from '../repositories/subject-material.repository';
import { SubjectMaterialValidationService } from './subject-material-validation.service';
import { CreateSubjectMaterialDto, UpdateSubjectMaterialDto } from '../dto';
import { SubjectMaterialEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Write operations for Subject Materials (CQRS - Command side).
 * Handles create, update, delete with transaction support.
 */
@Injectable()
export class SubjectMaterialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly materialRepo: SubjectMaterialRepository,
    private readonly validation: SubjectMaterialValidationService,
    private readonly countersService: CountersService,
  ) {}

  // =========================================================================
  // CREATE
  // =========================================================================

  /**
   * Create a new subject material
   * Transaction ensures atomicity of validation + creation
   */
  async create(dto: CreateSubjectMaterialDto, userId: string, schoolId: string) {
    // Pre-transaction validations (to fail fast)
    await this.validation.validateSubjectBelongsToSchool(dto.subjectId, schoolId);
    const teacher = await this.validation.validateUserIsTeacher(userId, schoolId);

    // Validate teacher teaches this subject
    await this.validation.validateTeacherTeachesSubject(teacher.id, dto.subjectId, schoolId);

    // Validate URLs based on material type
    this.validation.validateMaterialUrls(dto.materialType, dto.fileUrl, dto.externalUrl);

    // Validate file extension
    if (dto.fileUrl) {
      this.validation.validateFileExtension(dto.materialType, dto.fileUrl);
    }

    // Validate file size
    if (dto.fileSize) {
      this.validation.validateFileSize(dto.fileSize);
    }

    // Create material in transaction
    const material = await this.prisma.$transaction(async (tx) => {
      const created = await this.materialRepo.create(
        {
          schoolId,
          subjectId: dto.subjectId,
          teacherId: teacher.id,
          title: dto.title,
          titleAr: dto.titleAr,
          description: dto.description,
          materialType: dto.materialType,
          fileUrl: dto.fileUrl,
          externalUrl: dto.externalUrl,
          fileSize: dto.fileSize,
          isVisible: dto.isVisible ?? true,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        schoolId,
        'subject-materials',
        {
          total: 1,
          [created.isVisible ? 'visible' : 'hidden']: 1,
        },
        'list',
        tx as any,
      );

      return created;
    });

    return this.mapToEntity(material);
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  /**
   * Update a subject material
   * Only owner or admin can update
   */
  async update(id: string, dto: UpdateSubjectMaterialDto, userId: string, schoolId: string) {
    // Validate user can update this material
    const existingMaterial = await this.validation.validateCanUpdate(id, userId);

    // Validate material belongs to school
    if (existingMaterial.schoolId !== schoolId) {
      throw new ForbiddenException('Material does not belong to this school');
    }

    // Validate URLs if type is being changed or URLs are provided
    if (dto.materialType || dto.fileUrl || dto.externalUrl) {
      const materialType = dto.materialType || existingMaterial.materialType;
      const fileUrl =
        dto.fileUrl !== undefined ? dto.fileUrl : existingMaterial.fileUrl || undefined;
      const externalUrl =
        dto.externalUrl !== undefined ? dto.externalUrl : existingMaterial.externalUrl || undefined;

      this.validation.validateMaterialUrls(materialType as any, fileUrl, externalUrl);

      // Validate file extension if file URL is present
      if (fileUrl) {
        this.validation.validateFileExtension(materialType as any, fileUrl);
      }
    }

    // Validate file size if provided
    if (dto.fileSize !== undefined) {
      this.validation.validateFileSize(dto.fileSize);
    }

    // Build update data (only include fields that are provided)
    const updateData: any = {};
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.titleAr !== undefined) updateData.titleAr = dto.titleAr;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.materialType !== undefined) updateData.materialType = dto.materialType;
    if (dto.fileUrl !== undefined) updateData.fileUrl = dto.fileUrl;
    if (dto.externalUrl !== undefined) updateData.externalUrl = dto.externalUrl;
    if (dto.fileSize !== undefined) updateData.fileSize = dto.fileSize;
    if (dto.isVisible !== undefined) updateData.isVisible = dto.isVisible;

    const updated = await this.prisma.$transaction(async (tx) => {
      const item = await this.materialRepo.update(id, updateData, tx as any);

      if (dto.isVisible !== undefined && existingMaterial.isVisible !== dto.isVisible) {
        await this.countersService.transitionStatus(
          schoolId,
          'subject-materials',
          existingMaterial.isVisible ? 'visible' : 'hidden',
          dto.isVisible ? 'visible' : 'hidden',
          'list',
          tx as any,
        );
      }

      return item;
    });
    return this.mapToEntity(updated);
  }

  // =========================================================================
  // DELETE
  // =========================================================================

  /**
   * Delete a subject material (hard delete)
   * Only owner or admin can delete
   */
  async delete(id: string, userId: string, schoolId: string): Promise<void> {
    // Validate user can delete this material
    const material = await this.validation.validateCanDelete(id, userId);

    // Validate material belongs to school
    if (material.schoolId !== schoolId) {
      throw new ForbiddenException('Material does not belong to this school');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.materialRepo.delete(id, tx as any);
      await this.countersService.incrementCounters(
        schoolId,
        'subject-materials',
        {
          total: -1,
          [material.isVisible ? 'visible' : 'hidden']: -1,
        },
        'list',
        tx as any,
      );
    });
  }

  // =========================================================================
  // VISIBILITY TOGGLE
  // =========================================================================

  /**
   * Toggle material visibility (show/hide from students)
   * Only owner or admin can toggle
   */
  async toggleVisibility(id: string, isVisible: boolean, userId: string, schoolId: string) {
    const material = await this.validation.validateCanUpdate(id, userId);

    // Validate material belongs to school
    if (material.schoolId !== schoolId) {
      throw new ForbiddenException('Material does not belong to this school');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const item = await this.materialRepo.update(id, { isVisible }, tx as any);
      if (material.isVisible !== isVisible) {
        await this.countersService.transitionStatus(
          schoolId,
          'subject-materials',
          material.isVisible ? 'visible' : 'hidden',
          isVisible ? 'visible' : 'hidden',
          'list',
          tx as any,
        );
      }
      return item;
    });
    return this.mapToEntity(updated);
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
