import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradeLevelsRepository } from '../repositories/grade-levels.repository';

/**
 * ============================================================================
 * GRADE LEVELS VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business rule validation ONLY
 *
 * **Purpose**:
 * - Centralize all validation logic
 * - Provide clear, specific error messages
 * - Separate validation from business operations
 *
 * **Validation Rules**:
 * 1. School must exist before creating grade level
 * 2. Grade level must exist for operations
 * 3. Code must be unique per school
 * 4. Name must be unique per school
 * 5. Cannot delete grade level with active classes
 * 6. Cannot delete grade level with active students
 * 7. Reorder items must match existing grade levels
 *
 * ============================================================================
 */

@Injectable()
export class GradeLevelsValidationService {
  constructor(
    private readonly repository: GradeLevelsRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(GradeLevelsValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATIONS
  // =========================================================================

  /**
   * Validate that school exists
   * @throws NotFoundException if school not found
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    const exists = await this.repository.schoolExists(schoolId);
    if (!exists) {
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate that grade level exists
   * @throws NotFoundException if grade level not found
   */
  async validateGradeLevelExists(id: string, includeDeleted = false): Promise<void> {
    const exists = await this.repository.exists(id, includeDeleted);
    if (!exists) {
      throw new NotFoundException(`Grade level with ID ${id} not found`);
    }
  }

  /**
   * Validate that grade level is deleted (for restore operation)
   * @throws NotFoundException if grade level is not deleted
   */
  async validateGradeLevelIsDeleted(id: string): Promise<void> {
    const gradeLevel = await this.repository.findById(id, true);
    if (!gradeLevel) {
      throw new NotFoundException(`Grade level with ID ${id} not found`);
    }
    if (!gradeLevel.isDeleted) {
      throw new BadRequestException(`Grade level with ID ${id} is not deleted`);
    }
  }

  // =========================================================================
  // UNIQUENESS VALIDATIONS
  // =========================================================================

  /**
   * Validate code is unique within school
   * @throws ConflictException if code already exists
   */
  async validateCodeUnique(schoolId: string, code: string, excludeId?: string): Promise<void> {
    const existing = await this.repository.findBySchoolAndCode(schoolId, code, excludeId);
    if (existing) {
      throw new ConflictException(`Grade level with code "${code}" already exists for this school`);
    }
  }

  /**
   * Validate name is unique within school
   * @throws ConflictException if name already exists
   */
  async validateNameUnique(schoolId: string, name: string, excludeId?: string): Promise<void> {
    const existing = await this.repository.findBySchoolAndName(schoolId, name, excludeId);
    if (existing) {
      throw new ConflictException(`Grade level with name "${name}" already exists for this school`);
    }
  }

  /**
   * Validate both code and name are unique
   */
  async validateUniqueness(
    schoolId: string,
    code: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    await this.validateCodeUnique(schoolId, code, excludeId);
    await this.validateNameUnique(schoolId, name, excludeId);
  }

  // =========================================================================
  // BUSINESS RULE VALIDATIONS
  // =========================================================================

  /**
   * Validate that grade level can be deleted (no active dependencies)
   * @throws ConflictException if grade level has active classes or students
   */
  async validateCanDelete(id: string): Promise<void> {
    // Check for active classes
    const { hasClasses, count: classCount } = await this.repository.hasActiveClasses(id);
    if (hasClasses) {
      throw new ConflictException(
        `Cannot delete grade level: it has ${classCount} active class(es). Please reassign or delete the classes first.`,
      );
    }

    // Check for active students
    const { hasStudents, count: studentCount } = await this.repository.hasActiveStudents(id);
    if (hasStudents) {
      throw new ConflictException(
        `Cannot delete grade level: it has ${studentCount} active student(s). Please reassign or remove the students first.`,
      );
    }
  }

  /**
   * Validate reorder items
   * @throws BadRequestException if items are empty
   * @throws NotFoundException if some items don't exist
   */
  async validateReorderItems(
    schoolId: string,
    items: { id: string; order: number }[],
  ): Promise<void> {
    if (!items || items.length === 0) {
      throw new BadRequestException('Reorder items cannot be empty');
    }

    // Check for duplicate IDs
    const ids = items.map((item) => item.id);
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      throw new BadRequestException('Duplicate grade level IDs in reorder request');
    }

    // Check all items exist and belong to the school
    const existingLevels = await this.repository.findForReorder(schoolId, ids);
    if (existingLevels.length !== items.length) {
      const existingIds = new Set(existingLevels.map((g) => g.id));
      const missingIds = ids.filter((id) => !existingIds.has(id));
      throw new NotFoundException(
        `Grade level(s) not found or do not belong to this school: ${missingIds.join(', ')}`,
      );
    }
  }

  // =========================================================================
  // COMPOSITE VALIDATIONS
  // =========================================================================

  /**
   * Validate all requirements for creating a grade level
   */
  async validateCreate(schoolId: string, code: string, name: string): Promise<void> {
    await this.validateSchoolExists(schoolId);
    await this.validateUniqueness(schoolId, code, name);
  }

  /**
   * Validate all requirements for updating a grade level
   */
  async validateUpdate(id: string, schoolId: string, code?: string, name?: string): Promise<void> {
    await this.validateGradeLevelExists(id);

    if (code) {
      await this.validateCodeUnique(schoolId, code, id);
    }
    if (name) {
      await this.validateNameUnique(schoolId, name, id);
    }
  }

  /**
   * Validate all requirements for deleting a grade level
   */
  async validateDelete(id: string): Promise<void> {
    await this.validateGradeLevelExists(id);
    await this.validateCanDelete(id);
  }

  /**
   * Validate all requirements for restoring a grade level
   */
  async validateRestore(id: string): Promise<void> {
    await this.validateGradeLevelIsDeleted(id);
  }

  /**
   * Validate all requirements for reordering grade levels
   */
  async validateReorder(schoolId: string, items: { id: string; order: number }[]): Promise<void> {
    await this.validateSchoolExists(schoolId);
    await this.validateReorderItems(schoolId, items);
  }
}
