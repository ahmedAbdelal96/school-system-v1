import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradeLevelsRepository } from '../repositories/grade-levels.repository';
import { GradeLevelsValidationService } from './grade-levels-validation.service';
import { CreateGradeLevelDto, UpdateGradeLevelDto, GradeLevelOrderDto } from '../dto';
import { GradeLevelEntity } from '../entities/grade-level.entity';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * GRADE LEVELS SERVICE (Command Operations - CRUD)
 * ============================================================================
 *
 * **Single Responsibility**: Write operations ONLY
 *
 * **Purpose**:
 * - Handle create, update, delete operations
 * - Coordinate validation and repository calls
 * - Manage transactions for complex operations
 * - Handle display order management
 *
 * **Design Pattern**: Service Layer with CQRS
 * - Commands (writes) separated from Queries (reads)
 * - Repository handles data access
 * - Validation service handles business rules
 *
 * ============================================================================
 */

@Injectable()
export class GradeLevelsService {
  constructor(
    private readonly repository: GradeLevelsRepository,
    private readonly validationService: GradeLevelsValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(GradeLevelsService.name);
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
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new grade level
   */
  async create(dto: CreateGradeLevelDto): Promise<GradeLevelEntity> {
    this.logger.log(`Creating grade level: ${dto.name} for school ${dto.schoolId}`);

    // Validate before creation
    await this.validationService.validateCreate(dto.schoolId, dto.code, dto.name);

    // Get next display order
    const maxOrder = await this.repository.getMaxDisplayOrder(dto.schoolId);
    const displayOrder = maxOrder + 1;

    // Create grade level
    const gradeLevel = await this.repository.create({
      schools: { connect: { id: dto.schoolId } },
      name: dto.name,
      nameAr: dto.nameAr ?? '',
      code: dto.code,
      stage: dto.stage,
      description: dto.description,
      displayOrder,
    });
    await this.countersService.incrementCounters(
      dto.schoolId,
      'grade-levels',
      {
        total: 1,
        active: 1,
      },
      'list',
    );

    this.logger.log(`Grade level created successfully: ${gradeLevel.id}`);
    return this.mapToEntity(gradeLevel);
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update a grade level
   */
  async update(id: string, dto: UpdateGradeLevelDto): Promise<GradeLevelEntity> {
    this.logger.log(`Updating grade level: ${id}`);

    // Get existing to validate and get schoolId
    const existing = await this.repository.findById(id);
    if (!existing) {
      await this.validationService.validateGradeLevelExists(id);
    }

    // Validate uniqueness if code or name changed
    if (dto.code || dto.name) {
      await this.validationService.validateUpdate(id, existing!.schoolId, dto.code, dto.name);
    }

    // Build update data
    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.nameAr !== undefined) updateData.nameAr = dto.nameAr;
    if (dto.code !== undefined) updateData.code = dto.code;
    if (dto.stage !== undefined) updateData.stage = dto.stage;
    if (dto.description !== undefined) updateData.description = dto.description;

    const updated = await this.repository.update(id, updateData);

    this.logger.log(`Grade level updated successfully: ${id}`);
    return this.mapToEntity(updated);
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete a grade level
   */
  async remove(id: string, deletedBy?: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting grade level: ${id}`);

    // Validate before deletion (checks for active classes/students)
    await this.validationService.validateDelete(id);

    // Get existing to get schoolId for reordering
    const existing = await this.repository.findById(id);

    await this.repository.executeTransaction(async (tx) => {
      // Soft delete
      await this.repository.softDelete(id, deletedBy, tx);
      await this.countersService.incrementCounters(
        existing!.schoolId,
        'grade-levels',
        {
          deleted: 1,
          active: -1,
        },
        'list',
        tx,
      );

      // Normalize display order after deletion
      if (existing) {
        await this.normalizeDisplayOrder(existing.schoolId, tx);
      }
    });

    this.logger.log(`Grade level soft deleted successfully: ${id}`);
    return { message: 'Grade level deleted successfully' };
  }

  /**
   * Restore a soft-deleted grade level
   */
  async restore(id: string): Promise<GradeLevelEntity> {
    this.logger.log(`Restoring grade level: ${id}`);

    // Validate grade level is deleted
    await this.validationService.validateRestore(id);

    // Get existing to get schoolId
    const existing = await this.repository.findById(id, true);

    // Get next display order (restored item goes to the end)
    const maxOrder = await this.repository.getMaxDisplayOrder(existing!.schoolId);
    const displayOrder = maxOrder + 1;

    const restored = await this.repository.restore(id, displayOrder);
    await this.countersService.incrementCounters(
      existing!.schoolId,
      'grade-levels',
      {
        deleted: -1,
        active: 1,
      },
      'list',
    );

    this.logger.log(`Grade level restored successfully: ${id}`);
    return this.mapToEntity(restored);
  }

  // =========================================================================
  // REORDER OPERATIONS
  // =========================================================================

  /**
   * Reorder grade levels within a school
   */
  async reorder(schoolId: string, items: GradeLevelOrderDto[]): Promise<{ message: string }> {
    this.logger.log(`Reordering grade levels for school ${schoolId}`);

    // Validate reorder items
    await this.validationService.validateReorder(schoolId, items);

    await this.repository.executeTransaction(async (tx) => {
      // Update each item's display order
      await this.repository.bulkUpdateDisplayOrder(
        items.map((item) => ({ id: item.id, order: item.order })),
        tx,
      );

      // Normalize to ensure sequential ordering
      await this.normalizeDisplayOrder(schoolId, tx);
    });

    this.logger.log(`Grade levels reordered successfully for school ${schoolId}`);
    return { message: 'Grade levels reordered successfully' };
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Normalize display order to ensure sequential numbering (1, 2, 3, ...)
   */
  private async normalizeDisplayOrder(schoolId: string, tx?: any): Promise<void> {
    const gradeLevels = await this.repository.findAllForNormalization(schoolId);

    const updates: { id: string; order: number }[] = [];

    gradeLevels.forEach((gradeLevel, index) => {
      const desiredOrder = index + 1;
      if (gradeLevel.displayOrder !== desiredOrder) {
        updates.push({ id: gradeLevel.id, order: desiredOrder });
      }
    });

    if (updates.length > 0) {
      await this.repository.bulkUpdateDisplayOrder(updates, tx);
    }
  }
}
