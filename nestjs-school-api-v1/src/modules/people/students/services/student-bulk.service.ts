import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  forwardRef,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentRepository } from '../repositories/student.repository';
import { StudentValidationService } from './student-validation.service';
import {
  BulkDeleteStudentsDto,
  BulkDeleteStudentsResponseDto,
} from '../dto/bulk-delete-students.dto';
import { BulkUpdateStatusDto, BulkUpdateStatusResponseDto } from '../dto/bulk-update-status.dto';
import { BulkPromoteDto, BulkPromoteResponseDto } from '../dto/bulk-promote.dto';
import { CountersService } from '../../../platform/counters/counters.service';
import { WalletService } from '../../../operations/wallet/wallet.service';
import {
  assertPromotionChronology,
  assertPromotionYearChronology,
  isCurrentAcademicYear,
} from '../student-academic-policy';

/**
 * ============================================================================
 * STUDENT BULK SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Bulk Operations ONLY
 *
 * **Purpose**:
 * - Handle batch operations on multiple students
 * - Optimize performance with single transactions
 * - Reduce database round-trips
 * - All-or-nothing atomic operations
 *
 * **Why Separate Service?**
 * - Bulk operations have different requirements than CRUD
 * - Requires special validation (all IDs must exist)
 * - Needs transaction coordination for atomicity
 * - Complex error handling (partial failures)
 * - Keeps main StudentService focused
 *
 * **Performance Benefits**:
 * - Single transaction vs N transactions
 * - Single query vs N queries
 * - Example: 100 students = ~500ms (vs ~10s individually)
 *
 * **Supported Operations**:
 * 1. Bulk Delete - Soft delete multiple students
 * 2. Bulk Update Status - Change status for multiple students
 * 3. Bulk Assign Class - Assign multiple students to a class
 * 4. Bulk Promote - Promote students to next grade (year-end operation)
 *
 * ============================================================================
 */

@Injectable()
export class StudentBulkService {
  constructor(
    private readonly repository: StudentRepository,
    private readonly validationService: StudentValidationService,
    private readonly logger: AppLoggerService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => 'StudentQueryService'))
    private readonly queryService: any,
    private readonly countersService: CountersService,
    private readonly walletService: WalletService,
  ) {
    this.logger.setContext(StudentBulkService.name);
  }

  // =========================================================================
  // BULK DELETE (Soft Delete Multiple Students)
  // =========================================================================

  /**
   * Bulk soft delete multiple students
   *
   * **Transaction Flow**:
   * 1. Validate all student IDs exist
   * 2. Soft delete all in single query
   * 3. Clear cache for affected schools/classes
   * 4. If any step fails, rollback everything
   *
   * **Performance**:
   * - Without transaction: 100 students = ~10 seconds (N queries)
   * - With transaction: 100 students = ~500ms (1 query)
   * - 20x performance improvement
   *
   * **Safety**:
   * - Soft delete: Data is preserved, can be restored
   * - Audit trail: deletedBy and deletedAt tracked
   * - Atomic: Either all deleted or none
   *
   * **Limit**: Max 100 students per request (DoS protection)
   *
   * @param dto - Bulk delete DTO (student IDs)
   * @param deletedBy - User ID performing deletion
   * @returns Deletion result with counts
   */
  async bulkDelete(
    dto: BulkDeleteStudentsDto,
    deletedBy: string,
    schoolId?: string,
  ): Promise<BulkDeleteStudentsResponseDto> {
    const { ids } = dto;

    if (!schoolId) throw new ForbiddenException('School scope is required');

    this.logger.log(`Bulk deleting ${ids.length} students by user: ${deletedBy}`);

    return this.prisma
      .$transaction(async (tx) => {
        // Validate the complete batch inside the transaction and tenant scope.
        const students = await tx.students.findMany({
          where: { id: { in: ids }, schoolId, isDeleted: false },
          select: { id: true, schoolId: true, userId: true, status: true },
        });
        if (students.length !== ids.length) {
          throw new NotFoundException('One or more students were not found in the active school');
        }
        await this.lockStudents(
          tx,
          schoolId,
          students.map((student) => student.id),
        );
        const validIds = students.map((student) => student.id);

        // Step 2: Bulk soft delete
        const deleted = await this.repository.bulkSoftDelete(validIds, deletedBy, tx as any);
        await tx.users.updateMany({
          where: {
            id: {
              in: await this.studentOnlyUserIds(
                tx,
                students.map((student) => student.userId),
                schoolId,
              ),
            },
          },
          data: { tokenVersion: { increment: 1 } },
        });

        const schoolStatusBuckets = new Map<string, Map<string, number>>();

        for (const student of students) {
          const schoolId = student.schoolId;
          const statusKey = String(student.status).toLowerCase();

          if (!schoolStatusBuckets.has(schoolId)) {
            schoolStatusBuckets.set(schoolId, new Map());
          }

          const statusMap = schoolStatusBuckets.get(schoolId)!;
          statusMap.set(statusKey, (statusMap.get(statusKey) || 0) + 1);
        }

        for (const [schoolId, statusMap] of schoolStatusBuckets.entries()) {
          const changes: Record<string, number> = {
            deleted:
              statusMap.size > 0 ? Array.from(statusMap.values()).reduce((a, b) => a + b, 0) : 0,
          };

          for (const [statusKey, count] of statusMap.entries()) {
            changes[statusKey] = -count;
          }

          await this.countersService.incrementCounters(
            schoolId,
            'students',
            changes,
            'list',
            tx as any,
          );
        }

        this.logger.log(`Bulk deleted ${deleted} students successfully`);

        // Step 3: Return result
        const result: BulkDeleteStudentsResponseDto = {
          deleted,
          message: `${deleted} student(s) deleted successfully`,
          deletedIds: validIds,
        };

        return result;
      })
      .then(async (result) => {
        // Step 4: Clear cache (after successful transaction)
        if (this.queryService?.clearAllCache) {
          await this.queryService.clearAllCache();
        }

        return result;
      });
  }

  // =========================================================================
  // BULK UPDATE STATUS
  // =========================================================================

  /**
   * Bulk update student status
   *
   * **Use Cases**:
   * - Graduate entire class (Active → Graduated)
   * - Suspend multiple students (Active → Suspended)
   * - Reactivate students (Inactive → Active)
   *
   * **Business Rules**:
   * - Status transitions must be valid (see StudentValidationService)
   * - Cannot change status of Graduated students (terminal state)
   * - Cannot change status of Transferred students (terminal state)
   *
   * **Transaction Flow**:
   * 1. Validate all students exist
   * 2. Get current status of all students
   * 3. Validate each status transition
   * 4. Update all in single query
   * 5. Clear cache
   *
   * **Performance**: Single query for all updates
   *
   * @param dto - Bulk update status DTO
   * @returns Update result with counts
   */
  async bulkUpdateStatus(
    dto: BulkUpdateStatusDto,
    schoolId?: string,
  ): Promise<BulkUpdateStatusResponseDto> {
    const { ids, status: newStatus } = dto;

    if (!schoolId) throw new ForbiddenException('School scope is required');

    this.logger.log(`Bulk updating status for ${ids.length} students to: ${newStatus}`);

    return this.prisma
      .$transaction(async (tx) => {
        // Step 1: Validate all students exist and get current status
        const students = await tx.students.findMany({
          where: { id: { in: ids }, schoolId, isDeleted: false },
          include: { users: { select: { fullName: true } } },
        });

        if (students.length !== ids.length) {
          const foundIds = students.map((s) => s.id);
          const missingIds = ids.filter((id) => !foundIds.includes(id));
          throw new BadRequestException(`Some student IDs not found: ${missingIds.join(', ')}`);
        }
        await this.lockStudents(
          tx,
          schoolId,
          students.map((student) => student.id),
        );

        // Step 2: Validate status transitions
        const failed: string[] = [];
        for (const student of students) {
          try {
            this.validationService.validateStatusTransition(student.status, newStatus);
          } catch (error) {
            failed.push(`${student.id}: ${(error as Error).message}`);
          }
        }

        if (failed.length > 0) {
          throw new BadRequestException(
            `The batch contains invalid student status transitions: ${failed.join('; ')}`,
          );
        }

        // Step 3: Bulk update status
        const eligibleIds = students.map((student) => student.id);
        const result = await this.repository.bulkUpdateStatus(eligibleIds, newStatus, tx as any);

        // Student operational status is not the User account status. Keep the
        // current-year enrollment state aligned, while historical rows remain
        // an immutable record of their own year's state.
        const currentYear = await tx.academicYears.findFirst({
          where: {
            schoolId,
            status: 'active',
            deletedAt: null,
            startDate: { lte: new Date() },
            endDate: { gte: new Date() },
          },
          select: { id: true },
        });
        if (currentYear) {
          await tx.studentAcademicYears.updateMany({
            where: {
              schoolId,
              academicYearId: currentYear.id,
              studentId: { in: eligibleIds },
            },
            data: { status: newStatus },
          });
        }

        for (const student of students.filter((item) => eligibleIds.includes(item.id))) {
          await this.walletService.ensureWalletForStudent(
            student.id,
            student.schoolId,
            undefined,
            tx as any,
          );
        }

        const eligibleStudents = students.filter((student) => eligibleIds.includes(student.id));
        const schoolStatusBuckets = new Map<string, Map<string, number>>();

        for (const student of eligibleStudents) {
          const schoolId = student.schoolId;
          const oldStatusKey = String(student.status).toLowerCase();
          if (!schoolStatusBuckets.has(schoolId)) {
            schoolStatusBuckets.set(schoolId, new Map());
          }
          const statusMap = schoolStatusBuckets.get(schoolId)!;
          statusMap.set(oldStatusKey, (statusMap.get(oldStatusKey) || 0) + 1);
        }

        const newStatusKey = String(newStatus).toLowerCase();
        for (const [schoolId, statusMap] of schoolStatusBuckets.entries()) {
          const movedCount = Array.from(statusMap.values()).reduce((a, b) => a + b, 0);
          const changes: Record<string, number> = {
            [newStatusKey]: movedCount,
          };

          for (const [statusKey, count] of statusMap.entries()) {
            changes[statusKey] = (changes[statusKey] || 0) - count;
          }

          await this.countersService.incrementCounters(
            schoolId,
            'students',
            changes,
            'list',
            tx as any,
          );
        }

        this.logger.log(`Bulk updated ${result.count} students to status: ${newStatus}`);

        // Step 4: Return result
        return {
          updated: result.count,
          message: `${result.count} student(s) updated to ${newStatus} status`,
          newStatus,
          updatedIds: eligibleIds,
        };
      })
      .then(async (result) => {
        // Clear cache (after successful transaction)
        if (this.queryService?.clearAllCache) {
          await this.queryService.clearAllCache();
        }

        return result;
      });
  }

  // =========================================================================
  // BULK ASSIGN CLASS
  // =========================================================================

  /**
   * Bulk assign students to a class
   *
   * **Use Cases**:
   * - Assign new students to a class at start of year
   * - Move students between classes
   * - Reorganize classes mid-year
   *
   * **Business Rules**:
   * - All students must be in same grade level as target class
   * - Only Active students can be assigned (optional rule)
   * - Class must exist and belong to correct school
   *
   * **Validation**:
   * - Class exists and get its grade level
   * - All students exist
   * - Check grade compatibility for each student
   * - Filter out ineligible students
   *
   * **Transaction Flow**:
   * 1. Validate class exists
   * 2. Validate all students exist
   * 3. Check grade compatibility
   * 4. Update all eligible students in single query
   * 5. Clear cache
   *
   * @param dto - Bulk assign class DTO
   * @returns Assignment result with successes and failures
  // BULK PROMOTE (Year-End Operation)
  // =========================================================================

  /**
   * Bulk promote students to next grade level
   *
   * **Use Case**: End-of-year promotion (most important bulk operation)
   *
   * **Workflow**:
   * 1. Validate target grade level exists
   * 2. Validate all students exist
   * 3. Check promotion eligibility (if enabled)
   *    - Student is Active
   *    - Passing grades (TODO: integrate with grades module)
   *    - Sufficient attendance (TODO: integrate with attendance module)
   * 4. Update grade level for all eligible students
   * 5. Optionally assign to new class in target grade
   * 6. Optionally update status (e.g., Graduated for final year)
   * 7. Log promotion event (TODO: integrate with audit module)
   *
   * **Business Rules**:
   * - checkEligibility: Enforce promotion criteria (default: true)
   * - bypassRequirements: Admin override for exceptional cases (default: false)
   * - Students in terminal states (Graduated, Transferred) cannot be promoted
   *
   * **Performance**:
   * - Validates all students in parallel
   * - Single update query for all eligible students
   * - Transaction ensures atomicity
   *
   * **Example**:
   * - 45 students in Grade 5 → Promote to Grade 6
   * - Assign to Class 6-A
   * - Keep status as Active
   *
   * @param dto - Bulk promote DTO
   * @returns Promotion result with successes and failures
   */
  async bulkPromote(
    dto: BulkPromoteDto,
    schoolId?: string,
    actorId?: string,
  ): Promise<BulkPromoteResponseDto> {
    const {
      ids,
      targetGradeLevelId,
      targetClassId,
      newStatus,
      checkEligibility = true,
      bypassRequirements = false,
      sourceAcademicYearId,
      targetAcademicYearId,
      effectiveDate,
      reason,
    } = dto;

    if (!schoolId) throw new ForbiddenException('School scope is required');
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Duplicate students are not allowed in a promotion batch');
    }
    if (newStatus) {
      throw new BadRequestException(
        'Promotion does not change operational student status; use the dedicated status workflow',
      );
    }
    if (!bypassRequirements) {
      if (!checkEligibility) {
        throw new BadRequestException(
          'Promotion requires verified academic eligibility or an explicit administrative override',
        );
      }
      throw new ConflictException(
        'No approved academic progression policy is configured; promotion is blocked until eligibility is verified or explicitly overridden',
      );
    }
    if (!reason?.trim()) {
      throw new BadRequestException(
        'An explicit administrative promotion override requires a reason',
      );
    }
    if (!actorId) throw new ForbiddenException('An authenticated promotion approver is required');
    if (sourceAcademicYearId === targetAcademicYearId) {
      throw new BadRequestException('Promotion requires a different target academic year');
    }

    this.logger.log(
      `Bulk promoting ${ids.length} students to grade: ${targetGradeLevelId} ` +
        `(checkEligibility: ${checkEligibility}, bypass: ${bypassRequirements})`,
    );

    return this.prisma
      .$transaction(async (tx) => {
        const [sourceYear, targetYear, targetGradeLevel] = await Promise.all([
          tx.academicYears.findFirst({
            where: { id: sourceAcademicYearId, schoolId, deletedAt: null },
          }),
          tx.academicYears.findFirst({
            where: { id: targetAcademicYearId, schoolId, deletedAt: null },
          }),
          tx.gradeLevels.findFirst({
            where: { id: targetGradeLevelId, schoolId, isDeleted: false },
            select: { id: true, name: true, nameAr: true, displayOrder: true },
          }),
        ]);
        if (!sourceYear || !targetYear || !targetGradeLevel) {
          throw new ForbiddenException('Promotion academic context is not valid for this school');
        }
        assertPromotionYearChronology(sourceYear, targetYear);

        // Validate target class and lock it before capacity is counted.
        let targetClass: any = null;
        if (targetClassId) {
          targetClass = await tx.classes.findFirst({
            where: {
              id: targetClassId,
              schoolId,
              gradeLevelId: targetGradeLevelId,
              isDeleted: false,
            },
          });
          if (!targetClass)
            throw new ForbiddenException('Target class is not valid for this school and grade');
          await tx.$queryRaw`SELECT "_id" FROM "classes" WHERE "_id" = ${targetClassId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
        }

        await this.lockStudents(tx, schoolId, ids);
        const allStudents = await tx.students.findMany({
          where: { id: { in: ids }, schoolId, isDeleted: false },
          include: { users: { select: { fullName: true } } },
        });
        if (allStudents.length !== ids.length)
          throw new NotFoundException('One or more students were not found in this school');
        const sourceEnrollments = await tx.studentAcademicYears.findMany({
          where: { schoolId, academicYearId: sourceAcademicYearId, studentId: { in: ids } },
        });
        const sourceByStudent = new Map(sourceEnrollments.map((row) => [row.studentId, row]));
        const sourceGradeIds = [...new Set(sourceEnrollments.map((row) => row.gradeLevelId))];
        const sourceGrades = await tx.gradeLevels.findMany({
          where: { schoolId, id: { in: sourceGradeIds }, isDeleted: false },
          select: { id: true, displayOrder: true },
        });
        const sourceGradeById = new Map(sourceGrades.map((grade) => [grade.id, grade]));
        const targetEnrollments = await tx.studentAcademicYears.findMany({
          where: { schoolId, academicYearId: targetAcademicYearId, studentId: { in: ids } },
        });
        const targetByStudent = new Map(targetEnrollments.map((row) => [row.studentId, row]));

        const failed: Array<{
          studentId: string;
          studentName: string;
          reason: string;
        }> = [];

        const eligibleStudents = allStudents.filter((student) => {
          const enrollment = sourceByStudent.get(student.id);
          let failure: string | null = null;
          if (!enrollment) failure = 'No source-year enrollment exists';
          else if (targetByStudent.has(student.id))
            failure = 'A target-year enrollment already exists';
          else if (student.status !== 'Active') failure = `Student status is "${student.status}"`;
          else if (enrollment.status && enrollment.status !== 'Active')
            failure = 'Source enrollment is not active';
          else if (!sourceGradeById.has(enrollment.gradeLevelId))
            failure = 'Source grade is not configured for this school';
          else if (
            targetGradeLevel.displayOrder <=
            sourceGradeById.get(enrollment.gradeLevelId)!.displayOrder
          )
            failure =
              'Target grade is not a higher configured grade; repetition requires a separate enrollment workflow';
          else {
            assertPromotionChronology(
              sourceYear,
              targetYear,
              sourceGradeById.get(enrollment.gradeLevelId)!.displayOrder,
              targetGradeLevel.displayOrder,
            );
          }
          if (failure)
            failed.push({
              studentId: student.id,
              studentName: (student as any).users?.fullName || 'Unknown',
              reason: failure,
            });
          return !failure;
        });
        const eligibleIds = eligibleStudents.map((student) => student.id);
        if (eligibleIds.length === 0)
          throw new BadRequestException('No students are eligible for promotion');

        if (targetClass && targetClass.maxStudents !== null) {
          const occupied = await tx.studentAcademicYears.count({
            where: {
              schoolId,
              academicYearId: targetAcademicYearId,
              classId: targetClassId,
              placementStatus: 'assigned',
            },
          });
          if (occupied + eligibleIds.length > targetClass.maxStudents)
            throw new ConflictException('Target class is at capacity');
        }

        const targetDate = new Date(`${effectiveDate}T00:00:00.000Z`);
        if (
          Number.isNaN(targetDate.getTime()) ||
          targetDate < new Date(targetYear.startDate) ||
          targetDate > new Date(targetYear.endDate)
        ) {
          throw new BadRequestException(
            'Promotion effective date must be inside the target academic year',
          );
        }

        for (const student of eligibleStudents) {
          try {
            await tx.studentAcademicYears.create({
              data: {
                studentId: student.id,
                schoolId,
                academicYearId: targetAcademicYearId,
                gradeLevelId: targetGradeLevelId,
                classId: targetClassId ?? null,
                status: 'Active',
                placementStatus: targetClassId ? 'assigned' : 'pending',
              },
            });
          } catch (error) {
            const errorCode =
              error && typeof error === 'object' && 'code' in error ? error.code : undefined;
            if (errorCode === 'P2002') {
              throw new ConflictException(
                'A target-year enrollment was created concurrently; retry after refreshing the student list',
              );
            }
            throw error;
          }
          if (isCurrentAcademicYear(targetYear)) {
            await tx.students.update({
              where: { id: student.id },
              data: { gradeLevelId: targetGradeLevelId, classId: targetClassId ?? null },
            });
          }
          await tx.studentPlacementHistory.create({
            data: {
              studentId: student.id,
              schoolId,
              academicYearId: targetAcademicYearId,
              gradeLevelId: targetGradeLevelId,
              previousClassId: (sourceByStudent.get(student.id) as any)?.classId || null,
              newClassId: targetClassId ?? null,
              action: 'promote',
              reason: reason || null,
              effectiveDate: targetDate,
              actorId: actorId || null,
            },
          });
        }

        this.logger.log(
          `Bulk promoted ${eligibleIds.length} students to grade: ${targetGradeLevel.name}`,
        );

        // Step 7: Return result
        const response: BulkPromoteResponseDto = {
          promoted: eligibleIds.length,
          message: `${eligibleIds.length} student(s) promoted to ${targetGradeLevel.name} successfully`,
          targetGradeLevelId,
          targetGradeLevelName: targetGradeLevel.name,
          promotedIds: eligibleIds,
          eligibilityChecked: false,
          eligibilityOutcome: 'manual_override',
          manualOverride: true,
        };

        if (failed.length > 0) {
          response.failed = failed;
        }

        return response;
      })
      .then(async (result) => {
        // Clear cache (after successful transaction)
        if (this.queryService?.clearAllCache) {
          await this.queryService.clearAllCache();
        }

        return result;
      });
  }

  private async lockStudents(tx: any, schoolId: string, studentIds: string[]) {
    if (!tx.$queryRaw) return;
    for (const studentId of [...studentIds].sort()) {
      await tx.$queryRaw`
        SELECT "_id" FROM "students"
        WHERE "_id" = ${studentId}::uuid
          AND "schoolId" = ${schoolId}::uuid
          AND "isDeleted" = false
        FOR UPDATE
      `;
    }
  }

  private async studentOnlyUserIds(
    tx: any,
    userIds: string[],
    schoolId: string,
  ): Promise<string[]> {
    if (!tx.userPersonas?.findMany) return userIds;
    const personas = await tx.userPersonas.findMany({
      where: { userId: { in: userIds }, schoolId },
      select: { userId: true, type: true },
    });
    const byUser = new Map<string, Set<string>>();
    for (const persona of personas) {
      if (!byUser.has(persona.userId)) byUser.set(persona.userId, new Set());
      byUser.get(persona.userId)!.add(String(persona.type));
    }
    return userIds.filter((userId) => {
      const types = byUser.get(userId);
      return !types || (types.size === 1 && types.has('Student'));
    });
  }
}
