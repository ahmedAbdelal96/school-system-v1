import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentRepository } from '../repositories/student.repository';
import { StudentStatus } from '@prisma/client';

/**
 * ============================================================================
 * STUDENT VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business Rules & Validation Logic ONLY
 *
 * **Purpose**:
 * - Validate existence of related entities (User, School, Grade, Class)
 * - Enforce business rules (no duplicate students, grade compatibility)
 * - Validate status transitions
 * - Centralize validation logic for reuse
 *
 * **Why Separate Service?**
 * - Reusable across CRUD, Bulk, and Query services
 * - Easy to test validation logic in isolation
 * - Single place to modify business rules
 * - Keeps other services focused and small
 *
 * **Design Pattern**: Validation Service Pattern
 * - Throws exceptions on validation failure
 * - Returns validated entity on success
 * - No database mutations (read-only)
 *
 * ============================================================================
 */

@Injectable()
export class StudentValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: StudentRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(StudentValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate student exists and return it
   *
   * **Use Case**: All operations that require student to exist
   *
   * **Why Return Entity?**
   * - Avoid duplicate queries in calling code
   * - Validate and fetch in one call
   *
   * @param id - Student UUID
   * @param includeDeleted - Include soft-deleted students
   * @returns Student entity
   * @throws NotFoundException if student not found
   */
  async validateExists(id: string, includeDeleted = false) {
    this.logger.debug(`Validating student exists: ${id}`);

    const student = await this.repository.findById(id, includeDeleted);

    if (!student) {
      this.logger.error(`Student not found: ${id}`);
      throw new NotFoundException(`Student with ID ${id} not found`);
    }

    return student;
  }

  /**
   * Validate user exists
   *
   * **Business Rule**: User must exist before creating student
   *
   * @param userId - User UUID
   * @throws NotFoundException if user not found
   */
  async validateUserExists(userId: string): Promise<void> {
    this.logger.debug(`Validating user exists: ${userId}`);

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      this.logger.error(`User not found: ${userId}`);
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
  }

  /**
   * Validate school exists
   *
   * **Multi-Tenant Rule**: All student operations require valid school
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school not found
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      this.logger.error(`School not found: ${schoolId}`);
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate grade level exists
   *
   * **Business Rule**: Grade level must be configured for school
   *
   * @param gradeLevelId - Grade Level UUID
   * @throws NotFoundException if grade level not found
   */
  async validateGradeLevelExists(gradeLevelId: string): Promise<void> {
    this.logger.debug(`Validating grade level exists: ${gradeLevelId}`);

    const gradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id: gradeLevelId },
    });

    if (!gradeLevel) {
      this.logger.error(`Grade level not found: ${gradeLevelId}`);
      throw new NotFoundException(`Grade level with ID ${gradeLevelId} not found`);
    }
  }

  /**
   * Validate class exists and return it
   *
   * **Why Return?** We need class data to validate grade compatibility
   *
   * @param classId - Class UUID
   * @returns Class entity
   * @throws NotFoundException if class not found
   */
  async validateClassExists(classId: string) {
    this.logger.debug(`Validating class exists: ${classId}`);

    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: {
        id: true,
        name: true,
        gradeLevelId: true,
      },
    });

    if (!classEntity) {
      this.logger.error(`Class not found: ${classId}`);
      throw new NotFoundException(`Class with ID ${classId} not found`);
    }

    return classEntity;
  }

  // =========================================================================
  // BUSINESS RULES VALIDATION
  // =========================================================================

  /**
   * Validate no duplicate student (same user in same school)
   *
   * **Business Rule**: One user can only be a student ONCE per school
   *
   * **Why?**
   * - Data integrity
   * - Prevents accidental duplicate enrollments
   * - Simplifies parent-student relationships
   *
   * @param userId - User UUID
   * @param schoolId - School UUID
   * @param excludeStudentId - Optional: Exclude specific student (for updates)
   * @throws ConflictException if duplicate found
   */
  async validateNoDuplicateStudent(
    userId: string,
    schoolId: string,
    excludeStudentId?: string,
  ): Promise<void> {
    this.logger.debug(`Validating no duplicate student: user=${userId}, school=${schoolId}`);

    const existingStudent = await this.repository.findByUserAndSchool(userId, schoolId);

    // If found and it's not the student we're updating, throw error
    if (existingStudent && existingStudent.id !== excludeStudentId) {
      this.logger.error(
        `Duplicate student detected: user=${userId}, school=${schoolId}, existing=${existingStudent.id}`,
      );
      throw new ConflictException(
        `This user is already registered as a student in this school (Student ID: ${existingStudent.id})`,
      );
    }
  }

  /**
   * Validate class-grade compatibility
   *
   * **Business Rule**: Student's grade level must match class's grade level
   *
   * **Example**:
   * - Student in Grade 5 → Can only join Grade 5 classes
   * - Prevents enrollment mistakes
   *
   * @param classId - Class UUID
   * @param gradeLevelId - Student's grade level UUID
   * @throws BadRequestException if incompatible
   */
  async validateClassGradeCompatibility(classId: string, gradeLevelId: string): Promise<void> {
    this.logger.debug(
      `Validating class-grade compatibility: class=${classId}, grade=${gradeLevelId}`,
    );

    const classEntity = await this.validateClassExists(classId);

    if (classEntity.gradeLevelId !== gradeLevelId) {
      this.logger.error(
        `Class-grade mismatch: class=${classId} (grade: ${classEntity.gradeLevelId}) vs student grade=${gradeLevelId}`,
      );
      throw new BadRequestException(
        `Class "${classEntity.name}" is for a different grade level. ` +
          `Student's grade does not match class's grade.`,
      );
    }
  }

  /**
   * Validate multiple students exist
   *
   * **Bulk Operations Support**: Validate all IDs before processing
   *
   * **Performance**: Single query with IN clause
   *
   * @param ids - Array of student UUIDs
   * @returns Array of valid student IDs
   * @throws NotFoundException if any ID is invalid
   */
  async validateMultipleExist(ids: string[]): Promise<string[]> {
    this.logger.debug(`Validating ${ids.length} students exist`);

    const students = await this.repository.findMany({
      id: { in: ids },
    });

    const foundIds = students.map((s) => s.id);
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      this.logger.error(`Students not found: ${missingIds.join(', ')}`);
      throw new NotFoundException(
        `The following student IDs were not found: ${missingIds.join(', ')}`,
      );
    }

    return foundIds;
  }

  // =========================================================================
  // STATUS VALIDATION
  // =========================================================================

  /**
   * Valid status transitions matrix
   *
   * **Business Rules**:
   * - Active can go to: Inactive, Suspended, Graduated, Transferred
   * - Inactive can go to: Active, Graduated, Transferred
   * - Suspended can go to: Active, Inactive, Transferred
   * - Graduated/Transferred are terminal (cannot change)
   *
   * **Why Terminal States?**
   * - Data integrity
   * - Prevent accidental status changes
   * - Maintain historical accuracy
   */
  private readonly VALID_STATUS_TRANSITIONS: Record<StudentStatus, StudentStatus[]> = {
    [StudentStatus.Active]: [
      StudentStatus.Inactive,
      StudentStatus.Suspended,
      StudentStatus.Graduated,
      StudentStatus.Transferred,
    ],
    [StudentStatus.Inactive]: [
      StudentStatus.Active,
      StudentStatus.Graduated,
      StudentStatus.Transferred,
    ],
    [StudentStatus.Suspended]: [
      StudentStatus.Active,
      StudentStatus.Inactive,
      StudentStatus.Transferred,
    ],
    [StudentStatus.Graduated]: [], // Terminal state
    [StudentStatus.Transferred]: [], // Terminal state
  };

  /**
   * Validate status transition is allowed
   *
   * **Use Case**: Prevent invalid status changes
   *
   * @param currentStatus - Current student status
   * @param newStatus - Desired new status
   * @throws BadRequestException if transition invalid
   */
  validateStatusTransition(currentStatus: StudentStatus, newStatus: StudentStatus): void {
    this.logger.debug(`Validating status transition: ${currentStatus} → ${newStatus}`);

    // If status unchanged, allow it (idempotent operation)
    if (currentStatus === newStatus) {
      return;
    }

    const allowedTransitions = this.VALID_STATUS_TRANSITIONS[currentStatus];

    if (!allowedTransitions.includes(newStatus)) {
      this.logger.error(`Invalid status transition: ${currentStatus} → ${newStatus}`);
      throw new BadRequestException(
        `Cannot change student status from "${currentStatus}" to "${newStatus}". ` +
          `Allowed transitions: ${allowedTransitions.join(', ') || 'None (terminal state)'}`,
      );
    }
  }

  /**
   * Validate student can be deleted
   *
   * **Business Rules** (Optional - can be customized):
   * - Cannot delete graduated students (preserve records)
   * - Cannot delete if has pending fees
   * - Cannot delete if has ongoing exams
   *
   * **Current Implementation**: Allow all deletions (soft delete is safe)
   *
   * @param studentId - Student UUID
   * @throws BadRequestException if deletion not allowed
   */
  async validateCanDelete(studentId: string): Promise<void> {
    this.logger.debug(`Validating student can be deleted: ${studentId}`);

    await this.validateExists(studentId);

    // Example rule: Cannot delete graduated students
    // Uncomment if needed:
    // if (student.status === StudentStatus.Graduated) {
    //   throw new BadRequestException(
    //     'Cannot delete graduated students. Contact administrator for permanent deletion.'
    //   );
    // }

    // Add more custom rules here as needed
  }

  /**
   * Validate student can be restored
   *
   * **Business Rule**: Only soft-deleted students can be restored
   *
   * @param studentId - Student UUID
   * @returns Soft-deleted student entity
   * @throws NotFoundException if student not found
   * @throws BadRequestException if student is not deleted
   */
  async validateCanRestore(studentId: string) {
    this.logger.debug(`Validating student can be restored: ${studentId}`);

    const student = await this.repository.findById(studentId, true); // Include deleted

    if (!student) {
      this.logger.error(`Student not found for restoration: ${studentId}`);
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    if (!student.isDeleted) {
      this.logger.error(`Student is not deleted: ${studentId}`);
      throw new BadRequestException(
        `Student with ID ${studentId} is not deleted and cannot be restored`,
      );
    }

    return student;
  }

  // =========================================================================
  // BULK OPERATIONS VALIDATION
  // =========================================================================

  /**
   * Validate bulk promotion eligibility
   *
   * **Business Rules** (Optional - can be customized):
   * - Student must be Active
   * - Student must have passing grades (if checkEligibility enabled)
   * - Student must not have excessive absences (if checkEligibility enabled)
   *
   * **Current Implementation**: Basic status check only
   *
   * @param studentIds - Array of student UUIDs
   * @param checkEligibility - Whether to enforce strict eligibility rules
   * @returns Array of eligible student IDs
   */
  async validateBulkPromotionEligibility(
    studentIds: string[],
    checkEligibility = false,
  ): Promise<string[]> {
    this.logger.debug(
      `Validating bulk promotion eligibility for ${studentIds.length} students (checkEligibility: ${checkEligibility})`,
    );

    const students = await this.repository.findMany({
      id: { in: studentIds },
    });

    if (!checkEligibility) {
      // Basic validation: Just ensure students exist
      return students.map((s) => s.id);
    }

    // Strict eligibility check
    const eligible = students.filter((student) => {
      // Rule 1: Must be Active
      if (student.status !== StudentStatus.Active) {
        this.logger.warn(`Student ${student.id} is not Active (${student.status})`);
        return false;
      }

      // TODO: Add more eligibility rules here:
      // - Minimum grade requirement
      // - Maximum absence days
      // - Completed required subjects
      // - No outstanding fees

      return true;
    });

    if (eligible.length === 0) {
      throw new BadRequestException(
        `None of the selected students meet the promotion eligibility criteria`,
      );
    }

    this.logger.log(
      `Promotion eligibility: ${eligible.length}/${students.length} students eligible`,
    );

    return eligible.map((s) => s.id);
  }

  /**
   * Validate bulk class assignment eligibility
   *
   * **Business Rule**: All students must be in same grade as target class
   *
   * @param studentIds - Array of student UUIDs
   * @param classId - Target class UUID
   * @returns Array of eligible student IDs and failed students
   */
  async validateBulkClassAssignment(
    studentIds: string[],
    classId: string,
  ): Promise<{
    eligible: string[];
    failed: Array<{ studentId: string; reason: string }>;
  }> {
    this.logger.debug(
      `Validating bulk class assignment for ${studentIds.length} students to class ${classId}`,
    );

    // Validate class exists and get its grade level
    const classEntity = await this.validateClassExists(classId);

    // Get all students
    const students = await this.repository.findMany({
      id: { in: studentIds },
    });

    const eligible: string[] = [];
    const failed: Array<{ studentId: string; reason: string }> = [];

    for (const student of students) {
      // Check grade compatibility
      if (student.gradeLevelId !== classEntity.gradeLevelId) {
        failed.push({
          studentId: student.id,
          reason: `Student is in a different grade level than class "${classEntity.name}"`,
        });
        continue;
      }

      // Check student is active (optional rule)
      if (student.status !== StudentStatus.Active) {
        failed.push({
          studentId: student.id,
          reason: `Student status is "${student.status}" (only Active students can be assigned)`,
        });
        continue;
      }

      eligible.push(student.id);
    }

    if (eligible.length === 0) {
      throw new BadRequestException(
        `None of the selected students are eligible for class "${classEntity.name}". ` +
          `Ensure students are in the correct grade level and have Active status.`,
      );
    }

    this.logger.log(
      `Class assignment eligibility: ${eligible.length}/${students.length} students eligible`,
    );

    return { eligible, failed };
  }

  // =========================================================================
  // COMBINED VALIDATION (For Create/Update)
  // =========================================================================

  /**
   * Validate all requirements for creating a student
   *
   * **All-in-One Validation**: Checks everything needed for student creation
   *
   * **Checks**:
   * 1. User exists
   * 2. School exists
   * 3. Grade level exists
   * 4. No duplicate student (user not already enrolled in school)
   * 5. Class exists (if provided)
   * 6. Class-grade compatibility (if class provided)
   *
   * **Note**: userId is now OPTIONAL - students can exist without user accounts.
   *
   * @param userId - User UUID (optional - students can exist without user account)
   * @param schoolId - School UUID
   * @param gradeLevelId - Grade Level UUID
   * @param classId - Optional Class UUID
   */
  /**
   * Validate all requirements for updating a student
   *
   * **Checks**:
   * 1. Student exists
   * 2. School exists (if changing school)
   * 3. Grade level exists (if changing grade)
   * 4. No duplicate student (if changing user or school)
   * 5. Class-grade compatibility (if changing class)
   * 6. Status transition validity (if changing status)
   *
   * @param studentId - Student UUID
   * @param updates - Fields being updated
   */
  async validateUpdate(
    studentId: string,
    updates: {
      userId?: string;
      schoolId?: string;
      gradeLevelId?: string;
      classId?: string;
      status?: StudentStatus;
    },
  ): Promise<void> {
    this.logger.debug(`Validating student update: ${studentId}`);

    // Get current student data
    const student = await this.validateExists(studentId);

    // Validate related entities if being changed
    const validations: Promise<any>[] = [];

    if (updates.userId) {
      validations.push(this.validateUserExists(updates.userId));
    }

    if (updates.schoolId) {
      validations.push(this.validateSchoolExists(updates.schoolId));
    }

    if (updates.gradeLevelId) {
      validations.push(this.validateGradeLevelExists(updates.gradeLevelId));
    }

    await Promise.all(validations);

    // Check for duplicate if user or school is changing
    if (updates.userId || updates.schoolId) {
      await this.validateNoDuplicateStudent(
        updates.userId || student.userId,
        updates.schoolId || student.schoolId,
        studentId, // Exclude current student from duplicate check
      );
    }

    // Validate class-grade compatibility if changing class
    if (updates.classId) {
      const targetGradeId = updates.gradeLevelId || student.gradeLevelId;
      if (!targetGradeId)
        throw new BadRequestException('A grade level is required for class placement');
      await this.validateClassGradeCompatibility(updates.classId, targetGradeId);
    }

    // Validate status transition if changing status
    if (updates.status) {
      this.validateStatusTransition(student.status, updates.status);
    }

    this.logger.debug('Student update validation passed');
  }
}
