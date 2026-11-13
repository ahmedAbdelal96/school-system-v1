import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { SubjectMaterialRepository } from '../repositories/subject-material.repository';
import { SubjectMaterialValidationService } from './subject-material-validation.service';
import { CreateSubjectMaterialDto } from '../dto';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Bulk operations for Subject Materials.
 * Handles batch creates, deletes, and visibility toggles with error reporting.
 */
@Injectable()
export class SubjectMaterialBulkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly materialRepo: SubjectMaterialRepository,
    private readonly validation: SubjectMaterialValidationService,
    private readonly countersService: CountersService,
  ) {}

  // =========================================================================
  // BULK CREATE
  // =========================================================================

  /**
   * Bulk create materials (max 100 per batch)
   * Returns results with per-item error reporting
   */
  async bulkCreate(materials: CreateSubjectMaterialDto[], userId: string, schoolId: string) {
    // Validate bulk size
    this.validation.validateBulkSize(materials);

    // Pre-validation: user must be a teacher
    const teacher = await this.validation.validateUserIsTeacher(userId, schoolId);

    const results = {
      created: 0,
      failed: 0,
      errors: [] as Array<{ index: number; error: string; material: any }>,
    };

    // Process each material
    for (let i = 0; i < materials.length; i++) {
      const dto = materials[i];

      try {
        // Validate subject
        await this.validation.validateSubjectBelongsToSchool(dto.subjectId, schoolId);

        // Validate teacher teaches this subject
        await this.validation.validateTeacherTeachesSubject(teacher.id, dto.subjectId, schoolId);

        // Validate URLs
        this.validation.validateMaterialUrls(dto.materialType, dto.fileUrl, dto.externalUrl);

        // Validate file extension
        if (dto.fileUrl) {
          this.validation.validateFileExtension(dto.materialType, dto.fileUrl);
        }

        // Validate file size
        if (dto.fileSize) {
          this.validation.validateFileSize(dto.fileSize);
        }

        // Create material
        await this.materialRepo.create({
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
        });

        results.created++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          index: i,
          error: error.message,
          material: { title: dto.title, subjectId: dto.subjectId },
        });
      }
    }

    if (results.created > 0) {
      await this.countersService.incrementCounters(
        schoolId,
        'subject-materials',
        { total: results.created, visible: results.created },
        'list',
      );
    }

    return results;
  }

  // =========================================================================
  // BULK DELETE
  // =========================================================================

  /**
   * Bulk delete materials (admin only)
   * Returns results with per-item error reporting
   */
  async bulkDelete(ids: string[], userId: string, schoolId: string) {
    // Validate bulk size
    this.validation.validateBulkSize(ids);

    // Validate no duplicate IDs
    this.validation.validateNoDuplicateIds(ids);

    const results = {
      deleted: 0,
      failed: 0,
      errors: [] as Array<{ id: string; error: string }>,
    };
    let visibleDeleted = 0;
    let hiddenDeleted = 0;

    // Process each ID
    for (const id of ids) {
      try {
        // Validate user can delete
        const material = await this.validation.validateCanDelete(id, userId);

        // Validate belongs to school
        if (material.schoolId !== schoolId) {
          throw new ForbiddenException('Material does not belong to this school');
        }

        // Delete
        await this.materialRepo.delete(id);
        if (material.isVisible) {
          visibleDeleted++;
        } else {
          hiddenDeleted++;
        }

        results.deleted++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          id,
          error: error.message,
        });
      }
    }

    if (results.deleted > 0) {
      await this.countersService.incrementCounters(
        schoolId,
        'subject-materials',
        {
          total: -results.deleted,
          visible: -visibleDeleted,
          hidden: -hiddenDeleted,
        },
        'list',
      );
    }

    return results;
  }

  // =========================================================================
  // BULK TOGGLE VISIBILITY
  // =========================================================================

  /**
   * Bulk toggle visibility (show/hide materials)
   * Only owner or admin can toggle
   */
  async bulkToggleVisibility(ids: string[], isVisible: boolean, userId: string, schoolId: string) {
    // Validate bulk size
    this.validation.validateBulkSize(ids);

    // Validate no duplicate IDs
    this.validation.validateNoDuplicateIds(ids);

    const results = {
      updated: 0,
      failed: 0,
      errors: [] as Array<{ id: string; error: string }>,
    };
    let fromVisibleToHidden = 0;
    let fromHiddenToVisible = 0;

    // Process each ID
    for (const id of ids) {
      try {
        // Validate user can update
        const material = await this.validation.validateCanUpdate(id, userId);

        // Validate belongs to school
        if (material.schoolId !== schoolId) {
          throw new ForbiddenException('Material does not belong to this school');
        }

        // Update visibility
        await this.materialRepo.update(id, { isVisible });
        if (material.isVisible !== isVisible) {
          if (material.isVisible) {
            fromVisibleToHidden++;
          } else {
            fromHiddenToVisible++;
          }
        }

        results.updated++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          id,
          error: error.message,
        });
      }
    }

    if (fromVisibleToHidden > 0 || fromHiddenToVisible > 0) {
      await this.countersService.incrementCounters(
        schoolId,
        'subject-materials',
        {
          visible: -fromVisibleToHidden + fromHiddenToVisible,
          hidden: fromVisibleToHidden - fromHiddenToVisible,
        },
        'list',
      );
    }

    return results;
  }
}
