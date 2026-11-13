import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ClassRepository } from '../repositories/class.repository';

/**
 * ============================================================================
 * CLASS VALIDATION SERVICE (BUSINESS RULES)
 * ============================================================================
 *
 * **Purpose**: Centralize all business rules and validation logic
 *
 * **Responsibilities**:
 * - Validate class exists
 * - Validate school exists
 * - Validate grade level exists and belongs to school
 * - Validate class name uniqueness
 * - Validate capacity constraints
 * - Validate deletion rules (no active students)
 * - Validate restoration rules
 * - Validate bulk operations
 *
 * **Benefits**:
 * ✅ Single source of truth for business rules
 * ✅ Reusable validation logic
 * ✅ Consistent error messages
 * ✅ Easy to test
 * ✅ Separates validation from data access
 *
 * **Design Pattern**: Service Layer Pattern
 *
 * **Business Rules** (from documentation):
 * 1. Class must belong to exactly one school
 * 2. Class must belong to exactly one grade level
 * 3. Grade level must belong to the same school as class
 * 4. Class name must be unique per school
 * 5. maxStudents ≥ 1
 * 6. minStudents ≥ 0
 * 7. minStudents ≤ maxStudents
 * 8. maxStudents cannot be reduced below current student count
 * 9. Cannot delete class with active students
 * 10. Can only restore if grade level still exists
 * 11. Can only restore if name doesn't conflict
 *
 * ============================================================================
 */

@Injectable()
export class ClassValidationService {
  private readonly logger = new Logger(ClassValidationService.name);

  constructor(private readonly repository: ClassRepository) {}

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate class exists
   *
   * **Throws**: NotFoundException if class not found
   *
   * @param id - Class UUID
   * @param includeDeleted - Include soft-deleted records
   */
  async validateExists(id: string, includeDeleted = false): Promise<void> {
    this.logger.debug(`Validating class exists: ${id}`);

    const classEntity = await this.repository.findById(id, includeDeleted);

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }

    if (!includeDeleted && classEntity.isDeleted) {
      throw new NotFoundException(`Class with ID "${id}" not found`);
    }
  }

  /**
   * Validate school exists
   *
   * **Throws**: NotFoundException if school not found
   *
   * @param schoolId - School UUID
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const exists = await this.repository.schoolExists(schoolId);

    if (!exists) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }
  }

  /**
   * Validate grade level exists
   *
   * **Throws**: NotFoundException if grade level not found
   *
   * @param gradeLevelId - GradeLevel UUID
   */
  async validateGradeLevelExists(gradeLevelId: string): Promise<void> {
    this.logger.debug(`Validating grade level exists: ${gradeLevelId}`);

    const exists = await this.repository.gradeLevelExists(gradeLevelId);

    if (!exists) {
      throw new NotFoundException(`Grade level with ID "${gradeLevelId}" not found`);
    }
  }

  // =========================================================================
  // BUSINESS RULE VALIDATION
  // =========================================================================

  /**
   * Validate grade level belongs to school
   *
   * **Business Rule**: Grade level must belong to the same school as class
   *
   * **Throws**:
   * - NotFoundException if grade level not found
   * - BadRequestException if grade level doesn't belong to school
   *
   * @param gradeLevelId - GradeLevel UUID
   * @param schoolId - School UUID
   */
  async validateGradeLevelBelongsToSchool(gradeLevelId: string, schoolId: string): Promise<void> {
    this.logger.debug(`Validating grade level ${gradeLevelId} belongs to school ${schoolId}`);

    const gradeLevel = await this.repository.getGradeLevel(gradeLevelId);

    if (!gradeLevel || gradeLevel.isDeleted) {
      throw new NotFoundException(`Grade level with ID "${gradeLevelId}" not found`);
    }

    if (gradeLevel.schoolId !== schoolId) {
      throw new BadRequestException(
        `Grade level "${gradeLevelId}" does not belong to school "${schoolId}"`,
      );
    }
  }

  /**
   * Validate class name is unique
   *
   * **Business Rule**: Class name must be unique per school
   *
   * **Throws**: ConflictException if name already exists
   *
   * @param schoolId - School UUID
   * @param name - Class name
   * @param excludeId - Exclude this class ID (for updates)
   */
  async validateNameUnique(schoolId: string, name: string, excludeId?: string): Promise<void> {
    this.logger.debug(`Validating name uniqueness: "${name}" in school ${schoolId}`);

    const existing = await this.repository.findByNameAndSchool(schoolId, name, excludeId);

    if (existing) {
      throw new ConflictException(`Class with name "${name}" already exists in this school`);
    }
  }

  /**
   * Validate capacity constraints
   *
   * **Business Rules**:
   * - maxStudents ≥ 1
   * - minStudents ≥ 0
   * - minStudents ≤ maxStudents
   *
   * **Throws**: BadRequestException if constraints violated
   *
   * @param maxStudents - Maximum students
   * @param minStudents - Minimum students
   */
  validateCapacityConstraints(maxStudents?: number | null, minStudents?: number | null): void {
    this.logger.debug(`Validating capacity constraints: max=${maxStudents}, min=${minStudents}`);

    // maxStudents ≥ 1
    if (maxStudents !== undefined && maxStudents !== null && maxStudents < 1) {
      throw new BadRequestException('Maximum students must be at least 1');
    }

    // minStudents ≥ 0
    if (minStudents !== undefined && minStudents !== null && minStudents < 0) {
      throw new BadRequestException('Minimum students cannot be negative');
    }

    // minStudents ≤ maxStudents
    if (
      maxStudents !== undefined &&
      maxStudents !== null &&
      minStudents !== undefined &&
      minStudents !== null &&
      minStudents > maxStudents
    ) {
      throw new BadRequestException('Minimum students cannot be greater than maximum students');
    }
  }

  /**
   * Validate max capacity not exceeded by current student count
   *
   * **Business Rule**: maxStudents cannot be reduced below current student count
   *
   * **Throws**: BadRequestException if current students > new max
   *
   * @param classId - Class UUID
   * @param newMaxStudents - New maximum students
   */
  async validateMaxCapacityNotExceeded(classId: string, newMaxStudents: number): Promise<void> {
    this.logger.debug(`Validating max capacity not exceeded for class ${classId}`);

    const currentStudents = await this.repository.getStudentCount(classId);

    if (currentStudents > newMaxStudents) {
      throw new BadRequestException(
        `Cannot set max capacity to ${newMaxStudents}. Class currently has ${currentStudents} students.`,
      );
    }
  }

  // =========================================================================
  // DELETION VALIDATION
  // =========================================================================

  /**
   * Validate class can be deleted
   *
   * **Business Rule**: Cannot delete class with active students
   *
   * **Throws**: BadRequestException if class has active students
   *
   * @param classId - Class UUID
   */
  async validateCanDelete(classId: string): Promise<void> {
    this.logger.debug(`Validating can delete class: ${classId}`);

    const studentCount = await this.repository.getStudentCount(classId);

    if (studentCount > 0) {
      throw new BadRequestException(
        `Cannot delete class. It has ${studentCount} enrolled student(s). Please reassign students first.`,
      );
    }
  }

  // =========================================================================
  // RESTORATION VALIDATION
  // =========================================================================

  /**
   * Validate class can be restored
   *
   * **Business Rules**:
   * - Class must be soft-deleted
   * - Grade level must still exist
   * - Name must not conflict with existing classes
   *
   * **Throws**:
   * - BadRequestException if class is not deleted
   * - NotFoundException if grade level no longer exists
   * - ConflictException if name conflicts
   *
   * @param classId - Class UUID
   */
  async validateCanRestore(classId: string): Promise<void> {
    this.logger.debug(`Validating can restore class: ${classId}`);

    // Get class (including deleted)
    const classEntity = await this.repository.findById(classId, true);

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    if (!classEntity.isDeleted) {
      throw new BadRequestException(`Class with ID "${classId}" is not deleted`);
    }

    // Verify grade level still exists
    await this.validateGradeLevelExists(classEntity.gradeLevelId);

    // Check for name conflicts
    await this.validateNameUnique(classEntity.schoolId, classEntity.name, classId);
  }

  // =========================================================================
  // BULK OPERATIONS VALIDATION
  // =========================================================================

  /**
   * Validate bulk create
   *
   * **Validates**:
   * - All schools exist
   * - All grade levels exist and belong to respective schools
   * - All names are unique per school
   * - All capacity constraints valid
   *
   * @param data - Array of create DTOs
   */
  async validateBulkCreate(
    data: Array<{
      schoolId: string;
      gradeLevelId: string;
      name: string;
      maxStudents?: number;
      minStudents?: number;
    }>,
  ): Promise<void> {
    this.logger.debug(`Validating bulk create for ${data.length} classes`);

    // Validate each class
    for (const dto of data) {
      await this.validateSchoolExists(dto.schoolId);
      await this.validateGradeLevelBelongsToSchool(dto.gradeLevelId, dto.schoolId);
      await this.validateNameUnique(dto.schoolId, dto.name);
      this.validateCapacityConstraints(dto.maxStudents, dto.minStudents);
    }
  }

  /**
   * Validate bulk delete
   *
   * **Returns**: Object with eligible and ineligible classes
   *
   * **Eligible**: Classes with no active students
   * **Ineligible**: Classes with active students
   *
   * @param classIds - Array of class IDs
   * @returns Validation result with eligible/ineligible lists
   */
  async validateBulkDelete(classIds: string[]): Promise<{
    eligible: string[];
    ineligible: Array<{ id: string; reason: string }>;
  }> {
    this.logger.debug(`Validating bulk delete for ${classIds.length} classes`);

    const eligible: string[] = [];
    const ineligible: Array<{ id: string; reason: string }> = [];

    for (const id of classIds) {
      try {
        // Check if class exists
        await this.validateExists(id);

        // Check if class has students
        const studentCount = await this.repository.getStudentCount(id);

        if (studentCount > 0) {
          ineligible.push({
            id,
            reason: `Class has ${studentCount} enrolled student(s)`,
          });
        } else {
          eligible.push(id);
        }
      } catch (error) {
        ineligible.push({
          id,
          reason: error instanceof Error ? error.message : 'Class not found',
        });
      }
    }

    return { eligible, ineligible };
  }

  /**
   * Validate bulk restore
   *
   * **Returns**: Object with eligible and ineligible classes
   *
   * @param classIds - Array of class IDs
   * @returns Validation result
   */
  async validateBulkRestore(classIds: string[]): Promise<{
    eligible: string[];
    ineligible: Array<{ id: string; reason: string }>;
  }> {
    this.logger.debug(`Validating bulk restore for ${classIds.length} classes`);

    const eligible: string[] = [];
    const ineligible: Array<{ id: string; reason: string }> = [];

    for (const id of classIds) {
      try {
        await this.validateCanRestore(id);
        eligible.push(id);
      } catch (error) {
        ineligible.push({
          id,
          reason: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return { eligible, ineligible };
  }

  // =========================================================================
  // COMPOSITE VALIDATION (FOR CRUD OPERATIONS)
  // =========================================================================

  /**
   * Validate create operation
   *
   * **Validates all business rules for creation**:
   * - School exists
   * - Grade level exists and belongs to school
   * - Name is unique
   * - Capacity constraints valid
   *
   * @param schoolId - School UUID
   * @param gradeLevelId - GradeLevel UUID
   * @param name - Class name
   * @param maxStudents - Maximum students
   * @param minStudents - Minimum students
   */
  async validateCreate(
    schoolId: string,
    gradeLevelId: string,
    name: string,
    maxStudents?: number,
    minStudents?: number,
  ): Promise<void> {
    this.logger.debug(`Validating create operation for class "${name}"`);

    await this.validateSchoolExists(schoolId);
    await this.validateGradeLevelBelongsToSchool(gradeLevelId, schoolId);
    await this.validateNameUnique(schoolId, name);
    this.validateCapacityConstraints(maxStudents, minStudents);
  }

  /**
   * Validate update operation
   *
   * **Validates all business rules for updates**:
   * - Class exists
   * - Name uniqueness (if changed)
   * - Grade level belongs to school (if changed)
   * - Capacity constraints (if changed)
   * - Max capacity not exceeded by current students
   *
   * @param classId - Class UUID
   * @param updates - Updates to apply
   */
  async validateUpdate(
    classId: string,
    updates: {
      name?: string;
      gradeLevelId?: string;
      maxStudents?: number;
      minStudents?: number;
    },
  ): Promise<void> {
    this.logger.debug(`Validating update operation for class ${classId}`);

    // Validate class exists
    await this.validateExists(classId);

    // Get current class
    const classEntity = await this.repository.findById(classId);
    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    // Validate name uniqueness (if changed)
    if (updates.name && updates.name !== classEntity.name) {
      await this.validateNameUnique(classEntity.schoolId, updates.name, classId);
    }

    // Validate grade level (if changed)
    if (updates.gradeLevelId && updates.gradeLevelId !== classEntity.gradeLevelId) {
      await this.validateGradeLevelBelongsToSchool(updates.gradeLevelId, classEntity.schoolId);
    }

    // Validate capacity constraints (if changed)
    if (updates.maxStudents !== undefined || updates.minStudents !== undefined) {
      const maxStudents = updates.maxStudents ?? classEntity.maxStudents;
      const minStudents = updates.minStudents ?? classEntity.minStudents;
      this.validateCapacityConstraints(maxStudents, minStudents);

      // Check if new max would violate current student count
      if (updates.maxStudents !== undefined) {
        await this.validateMaxCapacityNotExceeded(classId, updates.maxStudents);
      }
    }
  }
}
