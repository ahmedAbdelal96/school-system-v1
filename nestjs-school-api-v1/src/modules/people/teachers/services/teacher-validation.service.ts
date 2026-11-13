import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TeacherRepository } from '../repositories/teacher.repository';

/**
 * ============================================================================
 * TEACHER VALIDATION SERVICE
 * ============================================================================
 *
 * **Purpose**: Centralized Business Rules & Validation Logic
 *
 * **Responsibilities**:
 * - Validate entity existence (User, School, Teacher)
 * - Enforce business rules (one teacher per user per school)
 * - Validate Teacher persona/role
 * - Check active assignments before deletion
 * - Validate bulk operations
 *
 * **Benefits**:
 * ✅ Single Source of Truth for business rules
 * ✅ Reusable across all services
 * ✅ Consistent error messages
 * ✅ Easy to test
 * ✅ Centralized validation logic
 *
 * **Design Pattern**: Validation Service Pattern
 *
 * ============================================================================
 */

@Injectable()
export class TeacherValidationService {
  private readonly logger = new Logger(TeacherValidationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TeacherRepository,
  ) {}

  // =========================================================================
  // ENTITY EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate that teacher exists
   *
   * @param id - Teacher UUID
   * @param includeDeleted - Include soft-deleted records
   * @throws NotFoundException if teacher not found
   * @returns Teacher entity
   */
  async validateExists(
    id: string,
    includeDeleted = false,
  ): Promise<{ id: string; userId: string | null; schoolId: string; isDeleted: boolean }> {
    this.logger.debug(`Validating teacher exists: ${id}`);

    const teacher = await this.repository.findById(id, includeDeleted);

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${id}" not found`);
    }

    return {
      id: teacher.id,
      userId: teacher.userId,
      schoolId: teacher.schoolId,
      isDeleted: teacher.isDeleted ?? false,
    };
  }

  /**
   * Validate that user exists
   *
   * @param userId - User UUID
   * @throws NotFoundException if user not found
   * @returns User data
   */
  async validateUserExists(userId: string): Promise<{
    id: string;
    fullName: string;
    email: string | null;
    isDeleted: boolean;
  }> {
    this.logger.debug(`Validating user exists: ${userId}`);

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        isDeleted: true,
      },
    });

    if (!user || user.isDeleted) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    return {
      ...user,
      isDeleted: user.isDeleted ?? false,
    };
  }

  /**
   * Validate that school exists
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school not found
   * @returns School data
   */
  async validateSchoolExists(schoolId: string): Promise<{
    id: string;
    name: string;
    isDeleted: boolean;
  }> {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        name: true,
        isDeleted: true,
      },
    });

    if (!school || school.isDeleted) {
      throw new NotFoundException(`School with ID "${schoolId}" not found`);
    }

    return school;
  }

  // =========================================================================
  // TEACHER PERSONA/ROLE VALIDATION
  // =========================================================================

  /**
   * Validate that user has Teacher persona/role
   *
   * **Business Rule**: Only users with Teacher role can be teachers
   *
   * @param userId - User UUID
   * @throws BadRequestException if user doesn't have Teacher role
   */
  async validateUserIsTeacher(userId: string): Promise<void> {
    this.logger.debug(`Validating user has Teacher role: ${userId}`);

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        isDeleted: true,
        roles: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!user || user.isDeleted) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    if (!user.roles || user.roles.name !== 'Teacher') {
      throw new BadRequestException(
        `User with ID "${userId}" does not have Teacher role. ` +
          `Current role: ${user.roles?.name || 'None'}. ` +
          `Please assign Teacher role before creating teacher record.`,
      );
    }
  }

  // =========================================================================
  // BUSINESS RULES VALIDATION
  // =========================================================================

  /**
   * Validate no duplicate teacher exists
   *
   * **Business Rule**: One teacher record per user per school
   *
   * @param userId - User UUID
   * @param schoolId - School UUID
   * @param excludeTeacherId - Teacher ID to exclude (for updates)
   * @throws ConflictException if duplicate found
   */
  async validateNoDuplicateTeacher(
    userId: string,
    schoolId: string,
    excludeTeacherId?: string,
  ): Promise<void> {
    this.logger.debug(`Validating no duplicate teacher for user: ${userId}, school: ${schoolId}`);

    const existing = await this.repository.findByUserAndSchool(
      userId,
      schoolId,
      false, // Don't include deleted
    );

    if (existing && existing.id !== excludeTeacherId) {
      throw new ConflictException(
        `User is already registered as a teacher at this school. ` + `Teacher ID: ${existing.id}`,
      );
    }
  }

  /**
   * Validate that multiple teachers exist
   *
   * Used for bulk operations
   *
   * @param ids - Array of teacher UUIDs
   * @returns Array of valid teacher IDs
   * @throws NotFoundException if any teacher not found
   */
  async validateMultipleExist(ids: string[]): Promise<string[]> {
    this.logger.debug(`Validating ${ids.length} teachers exist`);

    const teachers = await this.repository.findMany({
      id: { in: ids },
    });

    const foundIds = teachers.map((t) => t.id);
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      throw new NotFoundException(`Teachers not found: ${missingIds.join(', ')}`);
    }

    return foundIds;
  }

  // =========================================================================
  // DELETION VALIDATION
  // =========================================================================

  /**
   * Validate teacher can be deleted
   *
   * **Business Rule**: Cannot delete teacher with active assignments
   *
   * @param teacherId - Teacher UUID
   * @throws BadRequestException if teacher has active assignments
   */
  async validateCanDelete(teacherId: string): Promise<void> {
    this.logger.debug(`Validating teacher can be deleted: ${teacherId}`);

    const counts = await this.repository.getActiveAssignmentsCounts(teacherId);

    // Check if teacher has any active assignments
    const totalAssignments = counts.classSubjects + counts.homework + counts.timetables;

    if (totalAssignments > 0) {
      const errors: string[] = [];

      if (counts.classSubjects > 0) {
        errors.push(`${counts.classSubjects} class subject assignment(s)`);
      }
      if (counts.homework > 0) {
        errors.push(`${counts.homework} homework assignment(s)`);
      }
      if (counts.timetables > 0) {
        errors.push(`${counts.timetables} timetable entry/entries`);
      }

      throw new BadRequestException(
        `Cannot delete teacher. They have active assignments: ${errors.join(', ')}. ` +
          `Please reassign or remove these first.`,
      );
    }
  }

  /**
   * Validate teacher can be restored
   *
   * **Business Rules**:
   * - Teacher must be deleted
   * - User and School must still exist
   * - No conflict with existing active teacher
   *
   * @param teacherId - Teacher UUID
   * @throws NotFoundException if teacher not found
   * @throws BadRequestException if teacher not deleted or validation fails
   * @throws ConflictException if duplicate exists
   */
  async validateCanRestore(teacherId: string): Promise<void> {
    this.logger.debug(`Validating teacher can be restored: ${teacherId}`);

    // Find teacher (including deleted)
    const teacher = await this.repository.findById(teacherId, true);

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }

    if (!teacher.isDeleted) {
      throw new BadRequestException(`Teacher with ID "${teacherId}" is not deleted`);
    }

    // Validate user and school still exist
    await this.validateUserExists(teacher.userId);
    await this.validateSchoolExists(teacher.schoolId);

    // Check for conflicts with existing active teacher
    await this.validateNoDuplicateTeacher(
      teacher.userId,
      teacher.schoolId,
      teacherId, // Exclude current teacher
    );
  }

  // =========================================================================
  // CREATE VALIDATION (COMBINED)
  // =========================================================================

  /**
   * Validate complete teacher creation
   *
   * Combines all validations needed for creating a teacher:
   * 1. User exists
   * 2. User has Teacher role
   * 3. School exists
   * 4. No duplicate teacher
   *
   * @param userId - User UUID (required)
   * @param schoolId - School UUID
   * @throws Multiple exceptions based on validation failures
   */
  async validateCreate(userId: string, schoolId: string): Promise<void> {
    this.logger.debug(`Validating teacher creation for user: ${userId}, school: ${schoolId}`);

    // Run validations in parallel for performance
    await Promise.all([
      this.validateUserExists(userId),
      this.validateUserIsTeacher(userId),
      this.validateSchoolExists(schoolId),
    ]);

    // Check for duplicates
    await this.validateNoDuplicateTeacher(userId, schoolId);
  }

  // =========================================================================
  // BULK OPERATIONS VALIDATION
  // =========================================================================

  /**
   * Validate bulk delete operation
   *
   * @param teacherIds - Array of teacher UUIDs
   * @returns Object with eligible and failed teacher IDs
   */
  async validateBulkDelete(teacherIds: string[]): Promise<{
    eligible: string[];
    failed: Array<{ teacherId: string; reason: string }>;
  }> {
    this.logger.debug(`Validating bulk delete for ${teacherIds.length} teachers`);

    const eligible: string[] = [];
    const failed: Array<{ teacherId: string; reason: string }> = [];

    // Validate each teacher individually
    for (const teacherId of teacherIds) {
      try {
        await this.validateExists(teacherId);
        await this.validateCanDelete(teacherId);
        eligible.push(teacherId);
      } catch (error) {
        failed.push({
          teacherId,
          reason: error.message,
        });
      }
    }

    return { eligible, failed };
  }

  /**
   * Validate bulk restore operation
   *
   * @param teacherIds - Array of teacher UUIDs
   * @returns Object with eligible and failed teacher IDs
   */
  async validateBulkRestore(teacherIds: string[]): Promise<{
    eligible: string[];
    failed: Array<{ teacherId: string; reason: string }>;
  }> {
    this.logger.debug(`Validating bulk restore for ${teacherIds.length} teachers`);

    const eligible: string[] = [];
    const failed: Array<{ teacherId: string; reason: string }> = [];

    // Validate each teacher individually
    for (const teacherId of teacherIds) {
      try {
        await this.validateCanRestore(teacherId);
        eligible.push(teacherId);
      } catch (error) {
        failed.push({
          teacherId,
          reason: error.message,
        });
      }
    }

    return { eligible, failed };
  }

  // =========================================================================
  // ACCESS VALIDATION
  // =========================================================================

  /**
   * Validate teacher belongs to school
   *
   * Used for authorization checks
   *
   * @param teacherId - Teacher UUID
   * @param schoolId - School UUID
   * @throws NotFoundException if teacher not found
   * @throws BadRequestException if teacher doesn't belong to school
   */
  async validateTeacherBelongsToSchool(teacherId: string, schoolId: string): Promise<void> {
    this.logger.debug(`Validating teacher ${teacherId} belongs to school ${schoolId}`);

    const teacher = await this.repository.findById(teacherId);

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }

    if (teacher.schoolId !== schoolId) {
      throw new BadRequestException(
        `Teacher does not belong to this school. ` +
          `Expected school: ${schoolId}, Actual school: ${teacher.schoolId}`,
      );
    }
  }
}
