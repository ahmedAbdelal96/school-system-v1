import {
  Injectable,
  forwardRef,
  Inject,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentRepository } from '../repositories/student.repository';
import { StudentValidationService } from './student-validation.service';
import { UpdateStudentDto } from '../dto';
import { StudentEntity } from '../entities/student.entity';
import { CountersService } from '../../../platform/counters/counters.service';
import { WalletService } from '../../../operations/wallet/wallet.service';

/**
 * ============================================================================
 * STUDENT SERVICE (CRUD Operations)
 * ============================================================================
 *
 * **Single Responsibility**: Write Operations (Create, Update, Delete) ONLY
 *
 * **Responsibilities**:
 * - Create student (with transaction + validation)
 * - Update student (with transaction + validation)
 * - Soft delete student (with audit trail)
 * - Restore soft-deleted student
 * - Hard delete student (admin only, with warnings)
 * - Cache invalidation after mutations
 *
 * **NOT Responsible For**:
 * - ❌ Queries/Search → StudentQueryService
 * - ❌ Validation Logic → StudentValidationService
 * - ❌ Database Access → StudentRepository
 * - ❌ Bulk Operations → StudentBulkService
 * - ❌ Statistics → StudentStatisticsService
 *
 * **Key Features**:
 * ✅ Transaction Support - All writes run in transactions
 * ✅ Soft Delete - Data safety with full audit trail
 * ✅ Rollback Safety - If validation fails, transaction rolls back
 * ✅ Cache Invalidation - Clears cache after mutations
 * ✅ Comprehensive Logging - Track all operations
 *
 * **Benefits**:
 * - Focused on write operations only (~250 lines vs 1165 lines)
 * - Data integrity via transactions
 * - Data safety via soft delete
 * - Easy to test
 * - Clear separation of concerns
 *
 * ============================================================================
 */

@Injectable()
export class StudentService {
  constructor(
    private readonly repository: StudentRepository,
    private readonly validationService: StudentValidationService,
    private readonly logger: AppLoggerService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => 'StudentQueryService'))
    private readonly queryService: any, // Use any to avoid circular dependency
    private readonly walletService: WalletService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(StudentService.name);
  }

  // =========================================================================
  // CREATE OPERATION
  // =========================================================================

  /**
   * Create a new student
   *
   * **Business Rules**:
   * - userId is REQUIRED (every student must have a user account)
   * - User must exist and have Student role
   * - School must exist
   * - Grade level must exist
   * - Class is optional
   *
   * **Transaction Flow**:
   * 1. Validate all requirements (user, school, grade exist, no duplicate)
   * 2. Create student in database
   * 3. Invalidate cache for the school
   * 4. If any step fails, nothing is saved (automatic rollback)
   *
   * @param createDto - Student creation data (userId is required)
   * @returns Created student entity
   */
  /**
   * Create a student WITH a new user account in one transaction
   *
   * **Use Case**:
   * When admin wants to create a student AND give them system access.
   * This is the preferred method for older students who need login access.
   *
   * **Password Behavior**:
   * - If password provided → use it, mustChangePassword = false
   * - If password NOT provided → auto-generate secure password, mustChangePassword = true
   * - Generated password returned in response (one-time)
   *
   * **Notification Behavior**:
   * - If dto.notification.sendNotification = true → send password via selected channels
   * - Channels: SMS, Email, WhatsApp (in priority order)
   *
   * **Transaction Flow**:
   * 1. Validate all requirements (school, grade exist)
   * 2. Generate password if not provided
   * 3. Create User account with credentials (mustChangePassword if auto-generated)
   * 4. Create Student profile linked to the new User
   * 5. If any step fails, both user and student are rolled back
   * 6. Send notification (after transaction completes)
   *
   * @param dto - Student + User creation data
   * @param createdBy - ID of user creating this record
   * @returns Created student entity + generated password (if auto-generated)
   */
  // =========================================================================
  // UPDATE OPERATION
  // =========================================================================

  /**
   * Update a student
   *
   * **Transaction Flow**:
   * 1. Validate student exists and all update requirements
   * 2. Update student in database
   * 3. Invalidate cache
   * 4. If any step fails, changes are rolled back
   *
   * **Why Transaction?**
   * - Prevents partial updates if validation fails mid-operation
   * - Ensures data consistency
   * - If update fails after validation, database stays unchanged
   *
   * **Validation**:
   * - Validates existence of student and all related entities
   * - Checks for duplicate if changing user/school
   * - Validates class-grade compatibility if changing class
   * - Validates status transition if changing status
   *
   * @param id - Student UUID
   * @param updateDto - Update data
   * @returns Updated student entity
   */
  async update(id: string, updateDto: UpdateStudentDto, schoolId?: string): Promise<StudentEntity> {
    this.logger.log(`Updating student: ${id}`);

    if (!schoolId) throw new ForbiddenException('School scope is required');

    const result = await this.prisma.$transaction(async (tx) => {
      const currentStudent = await tx.students.findFirst({
        where: { id, schoolId, isDeleted: false },
        select: {
          id: true,
          schoolId: true,
          status: true,
          isDeleted: true,
        },
      });

      if (!currentStudent) {
        throw new NotFoundException(`Student with ID "${id}" not found`);
      }

      const updateData = {
        ...(updateDto.birthDate !== undefined && { birthDate: new Date(updateDto.birthDate) }),
        ...(updateDto.gender !== undefined && { gender: updateDto.gender }),
        ...(updateDto.nationality !== undefined && { nationality: updateDto.nationality }),
        ...(updateDto.address !== undefined && { address: updateDto.address }),
        ...(updateDto.nationalId !== undefined && { nationalId: updateDto.nationalId }),
      };

      const updatedStudent = await this.repository.update(id, updateData, tx as any);
      await this.walletService.ensureWalletForStudent(
        updatedStudent.id,
        updatedStudent.schoolId,
        undefined,
        tx as any,
      );

      this.logger.log(`Student updated successfully: ${id}`);

      return this.toEntity(updatedStudent);
    });

    // Step 4: Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.schoolId);
    }

    return result;
  }

  // =========================================================================
  // SOFT DELETE OPERATION
  // =========================================================================

  /**
   * Soft delete a student
   *
   * **IMPORTANT**: This does NOT permanently delete the record
   * - Sets isDeleted = true
   * - Sets deletedAt = current timestamp
   * - Sets deletedBy = user who performed deletion
   *
   * **Benefits**:
   * - Data recovery possible (restore endpoint)
   * - Audit trail maintained (who deleted, when)
   * - Compliance with data retention policies
   * - No cascading deletes (related data stays intact)
   *
   * **Audit Trail**:
   * - Who: deletedBy field stores user ID
   * - When: deletedAt field stores timestamp
   * - What: Student record marked as deleted
   *
   * **Use Case**:
   * - Student transferred to another school
   * - Accidental enrollment
   * - End of academic year cleanup
   *
   * @param id - Student UUID
   * @param deletedBy - User ID who performed deletion
   * @returns Success message
   */
  async remove(id: string, deletedBy: string, schoolId?: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting student: ${id} by user: ${deletedBy}`);

    if (!schoolId) throw new ForbiddenException('School scope is required');

    const result = await this.prisma.$transaction(async (tx) => {
      if (tx.$queryRaw) {
        await tx.$queryRaw`
          SELECT "_id" FROM "students"
          WHERE "_id" = ${id}::uuid
            AND "schoolId" = ${schoolId}::uuid
            AND "isDeleted" = false
          FOR UPDATE
        `;
      }
      const student = await tx.students.findFirst({
        where: { id, schoolId, isDeleted: false },
        select: { id: true, schoolId: true, userId: true, status: true },
      });
      if (!student) throw new NotFoundException(`Student with ID "${id}" not found`);

      await this.repository.softDelete(id, deletedBy, tx as any);
      if (await this.shouldRevokeStudentOnlySession(tx, student.userId, schoolId)) {
        await tx.users.update({
          where: { id: student.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      }
      await this.countersService.incrementCounters(
        schoolId,
        'students',
        {
          deleted: 1,
          [String(student.status).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );

      this.logger.log(`Student soft deleted successfully: ${id}`);

      return { message: 'Student deleted successfully' };
    });

    // Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, schoolId);
    }

    return result;
  }

  /**
   * tokenVersion is user-wide. A student profile mutation must not log out a
   * legitimate parent/employee persona sharing the same user account.
   */
  private async shouldRevokeStudentOnlySession(
    tx: any,
    userId: string,
    schoolId: string,
  ): Promise<boolean> {
    if (!tx.userPersonas?.findMany) return true;
    const personas = await tx.userPersonas.findMany({
      where: { userId, schoolId },
      select: { type: true },
    });
    return (
      personas.length === 0 || personas.every((persona: any) => String(persona.type) === 'Student')
    );
  }

  // =========================================================================
  // RESTORE OPERATION
  // =========================================================================

  /**
   * Restore a soft-deleted student
   *
   * **Admin Feature**: Recover accidentally deleted students
   *
   * **Validation**:
   * - Student must exist (including in deleted records)
   * - Student must be deleted (isDeleted = true)
   *
   * **Clears**:
   * - isDeleted → false
   * - deletedAt → null
   * - deletedBy → null
   *
   * **Transaction**: Ensures atomic restore operation
   *
   * @param id - Student UUID
   * @returns Restored student entity
   */
  async restore(id: string, schoolId: string): Promise<StudentEntity> {
    this.logger.log(`Restoring student: ${id}`);

    const result = await this.prisma.$transaction(async (tx) => {
      const student = await tx.students.findFirst({
        where: { id, schoolId, isDeleted: true },
      });
      if (!student) throw new NotFoundException(`Student with ID "${id}" not found`);

      const restored = await this.repository.restore(id, tx as any);
      if (restored.userId) {
        await tx.users.update({
          where: { id: restored.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      }
      await this.walletService.ensureWalletForStudent(
        restored.id,
        restored.schoolId,
        undefined,
        tx as any,
      );
      await this.countersService.incrementCounters(
        student.schoolId,
        'students',
        {
          deleted: -1,
          [String(student.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      this.logger.log(`Student restored successfully: ${id}`);

      return this.toEntity(restored);
    });

    // Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.schoolId);
    }

    return result;
  }

  // =========================================================================
  // HARD DELETE OPERATION (⚠️ DANGEROUS - ADMIN ONLY)
  // =========================================================================

  /**
   * PERMANENTLY delete a student record
   *
   * **⚠️ WARNING**: This action is IRREVERSIBLE
   *
   * **Use Cases** (ONLY):
   * - GDPR compliance (right to be forgotten)
   * - Data cleanup in development/staging environments
   * - Explicit user request with legal basis
   * - Remove duplicate/test records
   *
   * **DO NOT USE** for normal deletions - use remove() instead
   *
   * **Cascading Effects**:
   * - Related attendance records may be deleted (check schema)
   * - Related grades may be deleted (check schema)
   * - Parent-student relationships may be affected
   *
   * **Audit**:
   * - Operation is logged with WARNING level
   * - deletedBy user is logged for accountability
   *
   * @param id - Student UUID
   * @param deletedBy - User ID performing hard delete (for logging)
   * @returns Success message
   */
  async hardDelete(id: string, deletedBy: string): Promise<{ message: string }> {
    this.logger.warn(`⚠️ HARD DELETE requested for student: ${id} by user: ${deletedBy}`);

    // Get student before deletion (for cache invalidation)
    const student = await this.validationService.validateExists(id, true); // Include deleted
    const schoolId = student.schoolId;

    const result = await this.prisma.$transaction(async (tx) => {
      // Hard delete
      await this.repository.hardDelete(id, tx as any);
      await this.countersService.incrementCounters(
        schoolId,
        'students',
        {
          total: -1,
          [String(student.status).toLowerCase()]: student.isDeleted ? 0 : -1,
          deleted: student.isDeleted ? -1 : 0,
        },
        'list',
        tx as any,
      );

      this.logger.warn(`⚠️ Student PERMANENTLY deleted: ${id}`);

      return { message: 'Student permanently deleted' };
    });

    // Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, schoolId);
    }

    return result;
  }

  // =========================================================================
  // ENTITY MAPPING
  // =========================================================================

  /**
   * Map Prisma model to Entity
   *
   * **Purpose**: Presentation layer transformation
   * - Adds computed fields (schoolName, className, etc.)
   * - Hides internal fields
   * - Type-safe entity for API responses
   *
   * **Why Not in Repository?**
   * - Repository returns raw Prisma models
   * - Service layer transforms to business entities
   * - Allows different entity shapes for different use cases
   *
   * @param student - Prisma student model with relations
   * @returns Student entity for API response
   */
  private toEntity(student: any): StudentEntity {
    return new StudentEntity({
      ...student,
      user: student.users,
      school: student.schools,
      class: student.classes,
      gradeLevel: student.gradeLevels,
    });
  }
}
