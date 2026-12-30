import {
  Injectable,
  Logger,
  Inject,
  forwardRef,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { GradeRepository } from '../repositories/grade.repository';
import { GradeValidationService } from './grade-validation.service';
import { GradeQueryService } from './grade-query.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { CreateGradeDto, UpdateGradeDto } from '../dto';
import { GradeEntity } from '../entities';
import { Grades } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * GRADE SERVICE (CRUD OPERATIONS)
 * ============================================================================
 *
 * **Purpose**: Handle CREATE, UPDATE, DELETE, RESTORE operations
 *
 * **Responsibilities**:
 * - Create grade with automatic GPA calculation
 * - Update grade
 * - Soft delete grade (audit trail)
 * - Restore soft-deleted grade
 * - Approve/Reject grades (workflow)
 * - Lock/Unlock grades
 * - Cache invalidation after mutations
 *
 * **Benefits**:
 * ✅ Transaction support (all-or-nothing operations)
 * ✅ Automatic cache invalidation
 * ✅ GPA auto-calculation from grading scales
 * ✅ Audit trail (soft delete with deletedBy)
 * ✅ Approval workflow support
 * ✅ Grade locking for data integrity
 *
 * **Design Pattern**: CQRS Command Side (Writes only)
 *
 * **Performance**:
 * - All mutations in Prisma transactions
 * - Automatic rollback on errors
 * - Cache cleared after successful mutations
 *
 * ============================================================================
 */

@Injectable()
export class GradeService {
  private readonly logger = new Logger(GradeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: GradeRepository,
    private readonly validationService: GradeValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly countersService: CountersService,
    @Inject(forwardRef(() => GradeQueryService))
    private readonly queryService?: GradeQueryService,
  ) {}

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new grade with automatic GPA calculation
   *
   * **Transaction Flow**:
   * 1. Validate all dependencies
   * 2. Calculate grade label and GPA from grading scale
   * 3. Create grade in database
   * 4. Clear cache
   *
   * @param createDto - Grade creation data
   * @param currentUserId - User creating the grade
   * @returns Created grade entity
   */
  async create(createDto: CreateGradeDto, currentUserId: string): Promise<GradeEntity> {
    this.logger.log(`Creating grade for student ${createDto.studentId}`, 'create');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate all dependencies and business rules
      await this.validationService.validateCreate(createDto);

      // Calculate grade label and GPA if grading scale is provided
      let gradeLabel = createDto.gradeLabel;
      let gradeLabelAr = createDto.gradeLabelAr;
      let gpaValue = createDto.gpaValue;

      if (createDto.gradingScaleId) {
        const gradeInfo = await this.calculateGradeFromScale(
          createDto.score,
          createDto.gradingScaleId,
        );
        gradeLabel = gradeInfo.gradeLabel;
        gradeLabelAr = gradeInfo.gradeLabelAr;
        gpaValue = gradeInfo.gpaValue;
      }

      // Create the grade
      const grade = await this.repository.create(
        {
          students: { connect: { id: createDto.studentId } },
          subjects: { connect: { id: createDto.subjectId } },
          classes: { connect: { id: createDto.classId } },
          academicYears: { connect: { id: createDto.academicYearId } },
          users: { connect: { id: createDto.teacherId } },
          ...(createDto.examId && {
            exams: { connect: { id: createDto.examId } },
          }),
          ...(createDto.gradingScaleId && {
            gradingScales: { connect: { id: createDto.gradingScaleId } },
          }),
          gradeType: createDto.gradeType,
          gradeTypeAr: createDto.gradeTypeAr,
          score: new Decimal(createDto.score),
          maxScore: new Decimal(createDto.maxScore || 100),
          gradeLabel,
          gradeLabelAr,
          gpaValue: gpaValue ? new Decimal(gpaValue) : null,
          remarks: createDto.remarks,
          remarksAr: createDto.remarksAr,
          // Grades are born draft: invisible to parents/students and no
          // notification until approved AND published.
          status: 'draft',
        },
        tx as any,
      );
      await this.countersService.incrementCounters(
        grade.schoolId!,
        'grades',
        {
          total: 1,
          [String(grade.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      return grade;
    });

    this.logger.log(`Grade created successfully: ${result.id}`, 'create');

    // Clear cache after successful creation
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    // No notification on creation: a draft grade must not reach the
    // student or parents. Families are notified only on publish.

    return this.toEntity(result);
  }

  /**
   * Send grade published notification to student and parents.
   * Called only from publish() — never on create or approve.
   */
  private async sendGradePublishedNotification(grade: Grades): Promise<void> {
    // Fetch student and subject info
    const [student, subject] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: grade.studentId! },
        include: { users: { select: { id: true, fullName: true } } },
      }),
      this.prisma.subjects.findUnique({
        where: { id: grade.subjectId! },
        select: { name: true },
      }),
    ]);

    if (student?.users && subject) {
      await this.notificationEvents.onGradePublished({
        studentId: student.id,
        studentUserId: student.users.id,
        studentName: student.users.fullName || 'Student',
        subjectName: subject.name || 'Subject',
        gradeType: grade.gradeType || 'Assessment',
        score: grade.score?.toNumber() || 0,
        maxScore: grade.maxScore?.toNumber() || 100,
        gradeLabel: grade.gradeLabel || undefined,
        gradeId: grade.id,
      });
    }
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update an existing grade
   *
   * **Transaction Flow**:
   * 1. Validate grade exists and not locked
   * 2. Recalculate GPA if score or grading scale changed
   * 3. Update grade in database
   * 4. Clear cache
   *
   * @param id - Grade UUID
   * @param updateDto - Update data
   * @returns Updated grade entity
   */
  async update(id: string, updateDto: UpdateGradeDto): Promise<GradeEntity> {
    this.logger.log(`Updating grade ${id}`, 'update');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate update
      await this.validationService.validateUpdate(id, updateDto);

      // Get current grade
      const currentGrade = await this.repository.findById(id);

      if (!currentGrade) {
        throw new NotFoundException(`Grade with ID ${id} not found`);
      }

      // Calculate grade label and GPA if needed
      let gradeLabel = updateDto.gradeLabel ?? currentGrade.gradeLabel;
      let gradeLabelAr = updateDto.gradeLabelAr ?? currentGrade.gradeLabelAr;
      let gpaValue = updateDto.gpaValue ?? currentGrade.gpaValue?.toNumber();

      if (updateDto.gradingScaleId || currentGrade.gradingScaleId) {
        const gradingScaleId = updateDto.gradingScaleId || currentGrade.gradingScaleId;
        const score = updateDto.score ?? currentGrade.score?.toNumber();

        if (gradingScaleId && score !== null && score !== undefined) {
          const gradeInfo = await this.calculateGradeFromScale(score, gradingScaleId);
          gradeLabel = gradeInfo.gradeLabel;
          gradeLabelAr = gradeInfo.gradeLabelAr;
          gpaValue = gradeInfo.gpaValue;
        }
      }

      // Build update data
      const updateData: any = {};

      if (updateDto.subjectId) {
        updateData.subjects = { connect: { id: updateDto.subjectId } };
      }
      if (updateDto.classId) {
        updateData.classes = { connect: { id: updateDto.classId } };
      }
      if (updateDto.examId !== undefined) {
        updateData.exams = updateDto.examId
          ? { connect: { id: updateDto.examId } }
          : { disconnect: true };
      }
      if (updateDto.academicYearId) {
        updateData.academicYears = {
          connect: { id: updateDto.academicYearId },
        };
      }
      if (updateDto.teacherId) {
        updateData.users = { connect: { id: updateDto.teacherId } };
      }
      if (updateDto.gradingScaleId !== undefined) {
        updateData.gradingScales = updateDto.gradingScaleId
          ? { connect: { id: updateDto.gradingScaleId } }
          : { disconnect: true };
      }
      if (updateDto.gradeType) {
        updateData.gradeType = updateDto.gradeType;
      }
      if (updateDto.gradeTypeAr !== undefined) {
        updateData.gradeTypeAr = updateDto.gradeTypeAr;
      }
      if (updateDto.score !== undefined) {
        updateData.score = new Decimal(updateDto.score);
      }
      if (updateDto.maxScore !== undefined) {
        updateData.maxScore = new Decimal(updateDto.maxScore);
      }
      if (gradeLabel !== undefined) {
        updateData.gradeLabel = gradeLabel;
      }
      if (gradeLabelAr !== undefined) {
        updateData.gradeLabelAr = gradeLabelAr;
      }
      if (gpaValue !== undefined) {
        updateData.gpaValue = gpaValue ? new Decimal(gpaValue) : null;
      }
      if (updateDto.remarks !== undefined) {
        updateData.remarks = updateDto.remarks;
      }
      if (updateDto.remarksAr !== undefined) {
        updateData.remarksAr = updateDto.remarksAr;
      }

      // Editing a grade that already passed approval (or was rejected)
      // invalidates that decision: it returns to draft, unpublished and
      // invisible to families, until it is approved and published again.
      if (['approved', 'published', 'rejected'].includes(String(currentGrade.status))) {
        updateData.status = 'draft';
        updateData.approvedBy = null;
        updateData.approvedAt = null;
        updateData.publishedBy = null;
        updateData.publishedAt = null;
        updateData.rejectionReason = null;
      }

      // Update grade
      const updated = await this.repository.update(id, updateData, tx as any);

      if (
        updateData.status &&
        String(updateData.status).toLowerCase() !== String(currentGrade.status).toLowerCase()
      ) {
        await this.countersService.transitionStatus(
          currentGrade.schoolId!,
          'grades',
          String(currentGrade.status),
          String(updateData.status),
          'list',
          tx as any,
        );
      }

      return updated;
    });

    this.logger.log(`Grade updated successfully: ${result.id}`, 'update');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  // =========================================================================
  // DELETE OPERATIONS (SOFT DELETE)
  // =========================================================================

  /**
   * Soft delete grade
   *
   * **Audit Trail**: Records who deleted and when
   *
   * @param id - Grade UUID
   * @param deletedBy - User ID performing deletion
   * @returns Success message
   */
  async remove(id: string, deletedBy: string): Promise<{ message: string }> {
    this.logger.log(`Deleting grade ${id}`, 'remove');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate deletion
      await this.validationService.validateDelete(id);

      // Get grade before deletion (for cache clearing)
      const grade = await this.repository.findById(id);

      if (!grade) {
        throw new NotFoundException(`Grade with ID ${id} not found`);
      }

      // Soft delete
      await this.repository.softDelete(id, deletedBy, tx as any);
      await this.countersService.incrementCounters(
        grade.schoolId!,
        'grades',
        {
          deleted: 1,
          [String(grade.status).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );

      return { grade };
    });

    this.logger.log(`Grade deleted successfully: ${id}`, 'remove');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(id, result.grade.studentId!);
    }

    return { message: 'Grade deleted successfully' };
  }

  /**
   * Restore soft-deleted grade
   *
   * @param id - Grade UUID
   * @returns Restored grade entity
   */
  async restore(id: string): Promise<GradeEntity> {
    this.logger.log(`Restoring grade ${id}`, 'restore');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate restoration
      await this.validationService.validateRestore(id);

      // Restore grade
      const restored = await this.repository.restore(id, tx as any);
      await this.countersService.incrementCounters(
        restored.schoolId!,
        'grades',
        {
          deleted: -1,
          [String(restored.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      return restored;
    });

    this.logger.log(`Grade restored successfully: ${result.id}`, 'restore');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  // =========================================================================
  // APPROVAL WORKFLOW OPERATIONS
  // =========================================================================

  /**
   * Approve grade
   *
   * @param id - Grade UUID
   * @param approvedBy - User ID approving the grade
   * @returns Updated grade entity
   */
  async approve(id: string, approvedBy: string): Promise<GradeEntity> {
    this.logger.log(`Approving grade ${id}`, 'approve');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate approval
      await this.validationService.validateApproval(id);
      const currentGrade = await tx.grades.findUnique({
        where: { id },
        select: { status: true },
      });

      // Update status to approved
      const approved = await this.repository.updateStatus(
        id,
        'approved',
        approvedBy,
        undefined,
        tx as any,
      );
      await this.countersService.transitionStatus(
        approved.schoolId!,
        'grades',
        String(currentGrade?.status || 'pending_approval'),
        'approved',
        'list',
        tx as any,
      );

      return approved;
    });

    this.logger.log(`Grade approved successfully: ${result.id}`, 'approve');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    // No notification on approval either: approval is an internal step.
    // Families are notified only when the grade is published.

    return this.toEntity(result);
  }

  /**
   * Publish an approved grade: the moment it becomes visible to the
   * parent/student, and the only moment a family notification is sent.
   *
   * @param id - Grade UUID
   * @param publishedBy - User ID publishing the grade
   * @returns Updated grade entity
   */
  async publish(id: string, publishedBy: string): Promise<GradeEntity> {
    this.logger.log(`Publishing grade ${id}`, 'publish');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.validationService.validatePublish(id);

      const published = await this.repository.updateStatus(
        id,
        'published',
        publishedBy,
        undefined,
        tx as any,
      );
      await this.countersService.transitionStatus(
        published.schoolId!,
        'grades',
        'approved',
        'published',
        'list',
        tx as any,
      );

      return published;
    });

    this.logger.log(`Grade published successfully: ${result.id}`, 'publish');

    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    // The single family-facing grade notification (non-blocking).
    this.sendGradePublishedNotification(result).catch((error) => {
      this.logger.warn(`Failed to send grade publish notification: ${error.message}`, 'publish');
    });

    return this.toEntity(result);
  }

  /**
   * Submit a draft/rejected grade for approval.
   *
   * @param id - Grade UUID
   * @returns Updated grade entity
   */
  async submit(id: string, submittedBy: string): Promise<GradeEntity> {
    this.logger.log(`Submitting grade ${id} for approval`, 'submit');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.validationService.validateSubmit(id);
      const currentGrade = await tx.grades.findUnique({
        where: { id },
        select: { status: true },
      });

      const submitted = await this.repository.updateStatus(
        id,
        'pending_approval',
        submittedBy,
        undefined,
        tx as any,
      );
      await this.countersService.transitionStatus(
        submitted.schoolId!,
        'grades',
        String(currentGrade?.status || 'draft'),
        'pending_approval',
        'list',
        tx as any,
      );

      return submitted;
    });

    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  /**
   * Reject grade
   *
   * @param id - Grade UUID
   * @param rejectedBy - User ID rejecting the grade
   * @param rejectionReason - Reason for rejection
   * @returns Updated grade entity
   */
  async reject(id: string, rejectedBy: string, rejectionReason: string): Promise<GradeEntity> {
    this.logger.log(`Rejecting grade ${id}`, 'reject');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate rejection
      await this.validationService.validateRejection(id, rejectionReason);
      const currentGrade = await tx.grades.findUnique({
        where: { id },
        select: { status: true },
      });

      // Update status to rejected
      const rejected = await this.repository.updateStatus(
        id,
        'rejected',
        rejectedBy,
        rejectionReason,
        tx as any,
      );
      await this.countersService.transitionStatus(
        rejected.schoolId!,
        'grades',
        String(currentGrade?.status || 'approved'),
        'rejected',
        'list',
        tx as any,
      );

      return rejected;
    });

    this.logger.log(`Grade rejected successfully: ${result.id}`, 'reject');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  // =========================================================================
  // GRADE LOCKING OPERATIONS
  // =========================================================================

  /**
   * Lock grade (prevent modifications)
   *
   * @param id - Grade UUID
   * @param lockedBy - User ID locking the grade
   * @returns Updated grade entity
   */
  async lock(id: string, lockedBy: string): Promise<GradeEntity> {
    this.logger.log(`Locking grade ${id}`, 'lock');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate locking
      await this.validationService.validateLock(id);

      // Lock grade
      const locked = await this.repository.lock(id, lockedBy, tx as any);
      await this.countersService.incrementCounters(
        locked.schoolId!,
        'grades',
        { locked: 1 },
        'list',
        tx as any,
      );

      return locked;
    });

    this.logger.log(`Grade locked successfully: ${result.id}`, 'lock');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  /**
   * Unlock grade
   *
   * @param id - Grade UUID
   * @returns Updated grade entity
   */
  async unlock(id: string): Promise<GradeEntity> {
    this.logger.log(`Unlocking grade ${id}`, 'unlock');

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate unlocking
      await this.validationService.validateUnlock(id);

      // Unlock grade
      const unlocked = await this.repository.unlock(id, tx as any);
      await this.countersService.incrementCounters(
        unlocked.schoolId!,
        'grades',
        { locked: -1 },
        'list',
        tx as any,
      );

      return unlocked;
    });

    this.logger.log(`Grade unlocked successfully: ${result.id}`, 'unlock');

    // Clear cache
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.studentId!);
    }

    return this.toEntity(result);
  }

  // =========================================================================
  // HELPER METHODS
  // =========================================================================

  /**
   * Calculate grade label and GPA from grading scale
   *
   * **Business Logic**: Maps score to grade letter (A, B, C, etc.) and GPA value
   *
   * @param score - Student's score
   * @param gradingScaleId - Grading scale UUID
   * @returns Grade info (label, labelAr, gpaValue)
   */
  private async calculateGradeFromScale(
    score: number,
    gradingScaleId: string,
  ): Promise<{ gradeLabel: string; gradeLabelAr: string; gpaValue: number }> {
    const gradingScale = await this.prisma.gradingScales.findUnique({
      where: { id: gradingScaleId },
      include: {
        gradingScaleItems: true,
      },
    });

    if (!gradingScale || gradingScale.gradingScaleItems.length === 0) {
      throw new BadRequestException('Invalid grading scale');
    }

    // Find the appropriate grade item
    const gradeItem = gradingScale.gradingScaleItems.find(
      (item) => score >= item.minScore.toNumber() && score <= item.maxScore.toNumber(),
    );

    if (!gradeItem) {
      throw new BadRequestException('Score does not fit any grade range in the scale');
    }

    return {
      gradeLabel: gradeItem.grade,
      gradeLabelAr: gradeItem.gradeAr || gradeItem.grade,
      gpaValue: gradeItem.gpaValue?.toNumber() || 0,
    };
  }

  /**
   * Convert Prisma Grades to GradeEntity
   *
   * @param grade - Prisma Grades object
   * @returns GradeEntity
   */
  private toEntity(grade: Grades): GradeEntity {
    return new GradeEntity({
      id: grade.id,
      studentId: grade.studentId,
      subjectId: grade.subjectId,
      classId: grade.classId,
      examId: grade.examId,
      academicYearId: grade.academicYearId,
      teacherId: grade.teacherId,
      gradingScaleId: grade.gradingScaleId,
      gradeType: grade.gradeType,
      gradeTypeAr: grade.gradeTypeAr,
      score: grade.score?.toNumber(),
      maxScore: grade.maxScore?.toNumber(),
      gradeLabel: grade.gradeLabel,
      gradeLabelAr: grade.gradeLabelAr,
      gpaValue: grade.gpaValue?.toNumber(),
      remarks: grade.remarks,
      remarksAr: grade.remarksAr,
      status: grade.status,
      approvedBy: grade.approvedBy,
      approvedAt: grade.approvedAt,
      publishedBy: grade.publishedBy,
      publishedAt: grade.publishedAt,
      rejectionReason: grade.rejectionReason,
      isLocked: grade.isLocked,
      lockedAt: grade.lockedAt,
      lockedBy: grade.lockedBy,
      isDeleted: grade.isDeleted,
      deletedAt: grade.deletedAt,
      deletedBy: grade.deletedBy,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    });
  }
}
