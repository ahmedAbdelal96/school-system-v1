import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradingScalesRepository } from '../repositories/grading-scales.repository';
import { GradingScalesValidationService } from './grading-scales-validation.service';
import {
  CreateGradingScaleDto,
  UpdateGradingScaleDto,
  CreateGradeItemDto,
  UpdateGradeItemDto,
} from '../dto';
import { GradingScaleEntity, GradeItemEntity } from '../entities/grading-scale.entity';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * GRADING SCALES SERVICE (Command Operations - CRUD)
 * ============================================================================
 *
 * **Single Responsibility**: Write operations ONLY
 *
 * **Purpose**:
 * - Handle create, update, delete operations
 * - Coordinate validation and repository calls
 * - Manage transactions for complex operations
 *
 * **Design Pattern**: Service Layer with CQRS
 * - Commands (writes) separated from Queries (reads)
 * - Repository handles data access
 * - Validation service handles business rules
 *
 * ============================================================================
 */

@Injectable()
export class GradingScalesService {
  constructor(
    private readonly repository: GradingScalesRepository,
    private readonly validationService: GradingScalesValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(GradingScalesService.name);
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

  private mapGradeItemToEntity(item: any): GradeItemEntity {
    return new GradeItemEntity({
      id: item.id,
      gradingScaleId: item.gradingScaleId || '',
      grade: item.grade || '',
      gradeAr: item.gradeAr || undefined,
      minScore: parseFloat(item.minScore?.toString() || '0'),
      maxScore: parseFloat(item.maxScore?.toString() || '0'),
      gpaValue: item.gpaValue ? parseFloat(item.gpaValue.toString()) : undefined,
      description: item.description || undefined,
      descriptionAr: item.descriptionAr || undefined,
      passingGrade: item.passingGrade || false,
      order: item.order ?? undefined,
      createdAt: item.createdAt || new Date(),
      updatedAt: item.updatedAt || new Date(),
    });
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new grading scale with optional grade items
   */
  async create(createDto: CreateGradingScaleDto): Promise<GradingScaleEntity> {
    this.logger.log(`Creating grading scale: ${createDto.name}`);
    if (!createDto.schoolId) {
      throw new BadRequestException('schoolId is required');
    }
    const schoolId = createDto.schoolId;

    // Validate before creation
    await this.validationService.validateCreate(schoolId, createDto.grades);

    // Use transaction to ensure atomicity
    const result = await this.repository.executeTransaction(async (tx) => {
      // If this is set as default, unset other defaults for this school
      if (createDto.isDefault) {
        await this.repository.unsetDefaultForSchool(schoolId, tx);
      }

      // Keep relation key out of checked Prisma create input.
      // Prisma expects school relation via `schools.connect` here.
      const { grades, schoolId: _schoolId, ...scaleData } = createDto;

      const gradingScale = await this.repository.create(
        {
          ...scaleData,
          isDefault: createDto.isDefault || false,
          schools: {
            connect: { id: schoolId },
          },
          gradingScaleItems: grades
            ? {
                create: grades.map((grade, index) => ({
                  grade: grade.grade,
                  gradeLabel: grade.gradeLabel,
                  gradeAr: grade.gradeAr,
                  minScore: grade.minScore,
                  maxScore: grade.maxScore,
                  gpaValue: grade.gpaValue,
                  description: grade.description,
                  descriptionAr: grade.descriptionAr,
                  passingGrade: grade.passingGrade,
                  order: grade.order !== undefined ? grade.order : index,
                })),
              }
            : undefined,
        },
        tx,
      );

      return gradingScale;
    });
    await this.countersService.incrementCounters(
      schoolId,
      'grading-scales',
      {
        total: 1,
        active: 1,
      },
      'list',
    );

    this.logger.log(`Grading scale created successfully: ${result.id}`);
    return this.mapToEntity(result);
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update grading scale (not including grade items - managed separately)
   */
  async update(
    id: string,
    updateDto: UpdateGradingScaleDto,
    currentSchoolId?: string | null,
  ): Promise<GradingScaleEntity> {
    this.logger.log(`Updating grading scale: ${id}`);

    // Validate before update
    await this.validationService.validateUpdate(id);
    await this.ensureScaleScope(id, currentSchoolId);

    const result = await this.repository.executeTransaction(async (tx) => {
      // Get existing scale to check schoolId
      const existing = await this.repository.findById(id);

      // If setting as default, unset other defaults for this school
      if (updateDto.isDefault && existing?.schoolId) {
        await this.repository.unsetDefaultExcept(existing.schoolId, id, tx);
      }

      // Update (excluding grades - they should be managed separately)
      const { grades, ...updateData } = updateDto;

      return this.repository.update(id, updateData, tx);
    });

    this.logger.log(`Grading scale updated successfully: ${id}`);
    return this.mapToEntity(result);
  }

  /**
   * Set grading scale as default for its school
   */
  async setDefault(id: string, currentSchoolId?: string | null): Promise<GradingScaleEntity> {
    this.logger.log(`Setting grading scale ${id} as default`);

    await this.validationService.validateScaleExists(id);
    await this.ensureScaleScope(id, currentSchoolId);

    const result = await this.repository.executeTransaction(async (tx) => {
      const scale = await this.repository.findById(id);

      if (scale?.schoolId) {
        // Unset other defaults for this school
        await this.repository.unsetDefaultExcept(scale.schoolId, id, tx);
      }

      // Set this as default
      return this.repository.update(id, { isDefault: true }, tx);
    });

    this.logger.log(`Grading scale ${id} set as default`);
    return this.mapToEntity(result);
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Delete grading scale (only if not in use)
   */
  async remove(id: string, currentSchoolId?: string | null): Promise<{ message: string }> {
    this.logger.log(`Deleting grading scale: ${id}`);

    // Validate before deletion (checks if in use)
    await this.validationService.validateDelete(id);
    await this.ensureScaleScope(id, currentSchoolId);

    const existing = await this.repository.findById(id);
    await this.repository.delete(id);
    if (existing?.schoolId) {
      await this.countersService.incrementCounters(
        existing.schoolId,
        'grading-scales',
        {
          total: -1,
          active: -1,
        },
        'list',
      );
    }

    this.logger.log(`Grading scale deleted successfully: ${id}`);
    return { message: 'Grading scale deleted successfully' };
  }

  // =========================================================================
  // GRADE ITEM OPERATIONS
  // =========================================================================

  /**
   * Add grade item to grading scale
   */
  async addGradeItem(
    scaleId: string,
    createDto: CreateGradeItemDto,
    currentSchoolId?: string | null,
  ): Promise<GradeItemEntity> {
    this.logger.log(`Adding grade item to scale ${scaleId}`);
    await this.ensureScaleScope(scaleId, currentSchoolId);

    // Validate before adding
    await this.validationService.validateAddGradeItem(scaleId, createDto);

    // Get existing items count to determine order
    const existingItems = await this.repository.findGradeItemsByScale(scaleId);

    const gradeItem = await this.repository.createGradeItem({
      gradingScales: {
        connect: { id: scaleId },
      },
      grade: createDto.grade,
      gradeLabel: createDto.gradeLabel,
      gradeAr: createDto.gradeAr,
      minScore: createDto.minScore,
      maxScore: createDto.maxScore,
      gpaValue: createDto.gpaValue,
      description: createDto.description,
      descriptionAr: createDto.descriptionAr,
      passingGrade: createDto.passingGrade,
      order: createDto.order !== undefined ? createDto.order : existingItems.length,
    });

    this.logger.log(`Grade item created successfully: ${gradeItem.id}`);
    return this.mapGradeItemToEntity(gradeItem);
  }

  /**
   * Update grade item
   */
  async updateGradeItem(
    scaleId: string,
    gradeId: string,
    updateDto: UpdateGradeItemDto,
    currentSchoolId?: string | null,
  ): Promise<GradeItemEntity> {
    this.logger.log(`Updating grade item ${gradeId} in scale ${scaleId}`);
    await this.ensureScaleScope(scaleId, currentSchoolId);

    // Validate before updating
    await this.validationService.validateUpdateGradeItem(
      scaleId,
      gradeId,
      updateDto.minScore,
      updateDto.maxScore,
    );

    const updated = await this.repository.updateGradeItem(gradeId, updateDto);

    this.logger.log(`Grade item updated successfully: ${gradeId}`);
    return this.mapGradeItemToEntity(updated);
  }

  /**
   * Remove grade item from grading scale
   */
  async removeGradeItem(
    scaleId: string,
    gradeId: string,
    currentSchoolId?: string | null,
  ): Promise<{ message: string }> {
    this.logger.log(`Removing grade item ${gradeId} from scale ${scaleId}`);
    await this.ensureScaleScope(scaleId, currentSchoolId);

    // Validate before removing
    await this.validationService.validateRemoveGradeItem(scaleId, gradeId);

    await this.repository.deleteGradeItem(gradeId);

    this.logger.log(`Grade item removed successfully: ${gradeId}`);
    return { message: 'Grade item removed successfully' };
  }
}
