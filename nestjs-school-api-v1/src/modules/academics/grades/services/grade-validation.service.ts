import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { GradeRepository } from '../repositories/grade.repository';
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';

/**
 * ============================================================================
 * GRADE VALIDATION SERVICE (BUSINESS RULES)
 * ============================================================================
 *
 * **Purpose**: Centralize all business rules and validation logic
 *
 * **Responsibilities**:
 * - Validate grade dependencies (student, subject, exam, etc.)
 * - Enforce business rules
 * - Prevent duplicate grades
 * - Validate score ranges
 * - Check approval workflow states
 * - Validate grade locking
 * - School access validation (multi-tenancy)
 *
 * **Benefits**:
 * ✅ Reusable validation logic across services
 * ✅ Consistent business rules enforcement
 * ✅ Single source of truth for validation
 * ✅ Easy to test business rules
 * ✅ Clear error messages for users
 *
 * **Design Pattern**: Service Layer Pattern
 * - Separates validation from CRUD operations
 * - Makes code more maintainable and testable
 *
 * **Business Rules Enforced** (15 rules):
 * 1. Grade must have valid student
 * 2. Grade must have valid subject
 * 3. Grade must have valid class
 * 4. Grade must have valid academic year
 * 5. Grade must have valid teacher
 * 6. Exam must exist (if provided)
 * 7. Grading scale must exist (if provided)
 * 8. Score must be within valid range (0 to maxScore)
 * 9. No duplicate grades (student + subject + academicYear + examType)
 * 10. Cannot modify locked grades
 * 11. Cannot approve already approved grades
 * 12. Cannot modify grades after approval (unless unlocked)
 * 13. School access validation (multi-tenancy)
 * 14. Status transitions must be valid
 * 15. Bulk delete validation
 *
 * ============================================================================
 */

@Injectable()
export class GradeValidationService {
  private readonly logger = new Logger(GradeValidationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: GradeRepository,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
  ) {}

  // =========================================================================
  // DEPENDENCY VALIDATION
  // =========================================================================

  /**
   * Validate that grade exists
   *
   * @param id - Grade UUID
   * @param includeDeleted - Include soft-deleted grades
   * @throws NotFoundException if grade doesn't exist
   */
  async validateExists(id: string, includeDeleted = false): Promise<void> {
    const grade = await this.repository.findById(id, includeDeleted);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${id}" not found`);
    }
  }

  /**
   * Validate that student exists
   *
   * @param studentId - Student UUID
   * @throws NotFoundException if student doesn't exist
   */
  async validateStudentExists(studentId: string): Promise<void> {
    const student = await this.prisma.students.findUnique({
      where: { id: studentId },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }
  }

  /**
   * Validate that subject exists
   *
   * @param subjectId - Subject UUID
   * @throws NotFoundException if subject doesn't exist
   */
  async validateSubjectExists(subjectId: string): Promise<void> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }
  }

  /**
   * Validate that class exists
   *
   * @param classId - Class UUID
   * @throws NotFoundException if class doesn't exist
   */
  async validateClassExists(classId: string): Promise<void> {
    const classEntity = await this.prisma.classes.findUnique({
      where: { id: classId },
    });

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }
  }

  /**
   * Validate that academic year exists
   *
   * @param academicYearId - Academic Year UUID
   * @throws NotFoundException if academic year doesn't exist
   */
  async validateAcademicYearExists(academicYearId: string): Promise<void> {
    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id: academicYearId },
    });

    if (!academicYear) {
      throw new NotFoundException(`Academic Year with ID "${academicYearId}" not found`);
    }
  }

  /**
   * Validate that teacher exists
   *
   * @param teacherId - Teacher UUID
   * @throws NotFoundException if teacher doesn't exist
   */
  async validateTeacherExists(teacherId: string): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId: teacherId, isDeleted: false },
      select: { id: true },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${teacherId}" not found`);
    }
  }

  /**
   * Validate the authenticated teacher record exists in the current school.
   */
  async validateTeacherRecord(teacherUserId: string, schoolId?: string): Promise<void> {
    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId: teacherUserId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher record not found for current user in this school`);
    }
  }

  /**
   * Validate that the authenticated teacher owns a class in the current school.
   */
  async validateTeacherOwnsClass(
    teacherUserId: string,
    classId: string,
    schoolId?: string,
  ): Promise<void> {
    await this.validateTeacherRecord(teacherUserId, schoolId);

    const classEntity = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!classEntity) {
      throw new NotFoundException(`Class with ID "${classId}" not found`);
    }

    const assignment = await this.prisma.classSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        classId,
        ...(schoolId && { schoolId }),
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException('Access denied: class is not assigned to this teacher');
    }
  }

  /**
   * Validate that the authenticated teacher owns a subject in the current school.
   */
  async validateTeacherOwnsSubject(
    teacherUserId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<void> {
    await this.validateTeacherRecord(teacherUserId, schoolId);

    const subject = await this.prisma.subjects.findFirst({
      where: {
        id: subjectId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID "${subjectId}" not found`);
    }

    const assignment = await this.prisma.teacherSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        subjectId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException('Access denied: subject is not assigned to this teacher');
    }
  }

  /**
   * Validate that the student belongs to a class assigned to the teacher.
   */
  async validateTeacherOwnsStudent(
    teacherUserId: string,
    studentId: string,
    schoolId?: string,
  ): Promise<void> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true, classId: true, schoolId: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }

    const currentClassId = this.currentPlacement
      ? (await this.currentPlacement.getForStudent(student.id, student.schoolId))?.classId
      : student.classId;

    if (!currentClassId) {
      throw new ForbiddenException('Access denied: student is not assigned to a class');
    }

    await this.validateTeacherOwnsClass(teacherUserId, currentClassId, schoolId);
  }

  /**
   * Validate that the student belongs to a specific class assigned to the teacher.
   */
  async validateTeacherStudentInClass(
    teacherUserId: string,
    studentId: string,
    classId: string,
    schoolId?: string,
  ): Promise<void> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        ...(schoolId && { schoolId }),
        isDeleted: false,
      },
      select: { id: true, classId: true, schoolId: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID "${studentId}" not found`);
    }

    const currentClassId = this.currentPlacement
      ? (await this.currentPlacement.getForStudent(student.id, student.schoolId))?.classId
      : student.classId;

    if (currentClassId !== classId) {
      throw new ForbiddenException('Access denied: student is not enrolled in the selected class');
    }

    await this.validateTeacherOwnsClass(teacherUserId, classId, schoolId);
  }

  /**
   * Validate that the teacher owns the class/subject pair used for grade entry or filtering.
   */
  async validateTeacherClassSubjectPair(
    teacherUserId: string,
    classId: string,
    subjectId: string,
    schoolId?: string,
  ): Promise<void> {
    await this.validateTeacherOwnsClass(teacherUserId, classId, schoolId);
    await this.validateTeacherOwnsSubject(teacherUserId, subjectId, schoolId);

    const assignment = await this.prisma.classSubjects.findFirst({
      where: {
        teacherId: teacherUserId,
        classId,
        subjectId,
        ...(schoolId && { schoolId }),
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new ForbiddenException(
        'Access denied: subject is not assigned to this teacher for the selected class',
      );
    }
  }

  /**
   * Validate that the grade belongs to the authenticated teacher.
   */
  async validateTeacherGradeOwnership(
    teacherUserId: string,
    gradeId: string,
    schoolId?: string,
  ): Promise<void> {
    const grade = await this.repository.findByIdWithRelations(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (schoolId && grade.students?.schoolId && grade.students.schoolId !== schoolId) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.teacherId !== teacherUserId) {
      throw new ForbiddenException('Access denied: grade is not owned by this teacher');
    }
  }

  /**
   * Validate teacher-scoped grade listing filters.
   */
  async validateTeacherGradeQueryScope(
    teacherUserId: string,
    query: {
      classId?: string;
      subjectId?: string;
      studentId?: string;
      schoolId?: string;
    },
    schoolId?: string,
  ): Promise<void> {
    const effectiveSchoolId = schoolId ?? query.schoolId;

    if (query.classId && query.subjectId) {
      await this.validateTeacherClassSubjectPair(
        teacherUserId,
        query.classId,
        query.subjectId,
        effectiveSchoolId,
      );
    } else if (query.classId) {
      await this.validateTeacherOwnsClass(teacherUserId, query.classId, effectiveSchoolId);
    } else if (query.subjectId) {
      await this.validateTeacherOwnsSubject(teacherUserId, query.subjectId, effectiveSchoolId);
    }

    if (query.studentId) {
      if (query.classId) {
        await this.validateTeacherStudentInClass(
          teacherUserId,
          query.studentId,
          query.classId,
          effectiveSchoolId,
        );
      } else {
        await this.validateTeacherOwnsStudent(teacherUserId, query.studentId, effectiveSchoolId);
      }
    }
  }

  /**
   * Validate teacher-scoped grade write payload.
   */
  async validateTeacherGradeCreateScope(
    teacherUserId: string,
    createDto: {
      studentId: string;
      subjectId: string;
      classId: string;
      academicYearId: string;
      examId?: string;
      gradingScaleId?: string;
      score: number;
      maxScore?: number;
      gpaValue?: number;
      gradeType: string;
    },
    schoolId?: string,
  ): Promise<void> {
    await this.validateTeacherClassSubjectPair(
      teacherUserId,
      createDto.classId,
      createDto.subjectId,
      schoolId,
    );
    await this.validateTeacherStudentInClass(
      teacherUserId,
      createDto.studentId,
      createDto.classId,
      schoolId,
    );
    await this.validateAllDependencies(
      createDto.studentId,
      createDto.subjectId,
      createDto.classId,
      createDto.academicYearId,
      teacherUserId,
      createDto.examId,
      createDto.gradingScaleId,
    );
    this.validateScoreRange(createDto.score, createDto.maxScore || 100);
    if (createDto.gpaValue !== undefined && createDto.gpaValue !== null) {
      this.validateGpaValue(createDto.gpaValue);
    }
    await this.validateNoDuplicate(
      createDto.studentId,
      createDto.subjectId,
      createDto.academicYearId,
      createDto.gradeType,
    );
  }

  /**
   * Validate that exam exists (optional)
   *
   * @param examId - Exam UUID
   * @throws NotFoundException if exam doesn't exist
   */
  async validateExamExists(examId: string): Promise<void> {
    const exam = await this.prisma.exams.findUnique({
      where: { id: examId },
    });

    if (!exam) {
      throw new NotFoundException(`Exam with ID "${examId}" not found`);
    }
  }

  /**
   * Validate that grading scale exists (optional)
   *
   * @param gradingScaleId - Grading Scale UUID
   * @throws NotFoundException if grading scale doesn't exist
   */
  async validateGradingScaleExists(gradingScaleId: string): Promise<void> {
    const gradingScale = await this.prisma.gradingScales.findUnique({
      where: { id: gradingScaleId },
      include: {
        gradingScaleItems: true,
      },
    });

    if (!gradingScale) {
      throw new NotFoundException(`Grading Scale with ID "${gradingScaleId}" not found`);
    }

    if (gradingScale.gradingScaleItems.length === 0) {
      throw new BadRequestException(
        `Grading Scale "${gradingScale.name}" has no grade items configured`,
      );
    }
  }

  /**
   * Validate all dependencies for grade creation
   *
   * **Performance**: Runs validations in parallel for speed
   *
   * @param studentId - Student UUID
   * @param subjectId - Subject UUID
   * @param classId - Class UUID
   * @param academicYearId - Academic Year UUID
   * @param teacherId - Teacher UUID
   * @param examId - Exam UUID (optional)
   * @param gradingScaleId - Grading Scale UUID (optional)
   */
  async validateAllDependencies(
    studentId: string,
    subjectId: string,
    classId: string,
    academicYearId: string,
    teacherId: string,
    examId?: string,
    gradingScaleId?: string,
  ): Promise<void> {
    // Run validations in parallel for performance
    const validations = [
      this.validateStudentExists(studentId),
      this.validateSubjectExists(subjectId),
      this.validateClassExists(classId),
      this.validateAcademicYearExists(academicYearId),
      this.validateTeacherExists(teacherId),
    ];

    if (examId) {
      validations.push(this.validateExamExists(examId));
    }

    if (gradingScaleId) {
      validations.push(this.validateGradingScaleExists(gradingScaleId));
    }

    await Promise.all(validations);

    this.logger.debug('All dependencies validated successfully');
  }

  // =========================================================================
  // BUSINESS RULES VALIDATION
  // =========================================================================

  /**
   * Validate score range
   *
   * **Business Rule**: Score must be between 0 and maxScore
   *
   * @param score - Score value
   * @param maxScore - Maximum score allowed
   * @throws BadRequestException if score is invalid
   */
  validateScoreRange(score: number, maxScore: number): void {
    if (score < 0) {
      throw new BadRequestException('Score cannot be negative');
    }

    if (score > maxScore) {
      throw new BadRequestException(`Score (${score}) cannot exceed maximum score (${maxScore})`);
    }
  }

  /**
   * Validate GPA value
   *
   * **Business Rule**: GPA must be between 0 and 4.0 (US standard)
   *
   * @param gpaValue - GPA value
   * @throws BadRequestException if GPA is invalid
   */
  validateGpaValue(gpaValue: number): void {
    if (gpaValue < 0 || gpaValue > 4.0) {
      throw new BadRequestException('GPA value must be between 0 and 4.0');
    }
  }

  /**
   * Check for duplicate grade
   *
   * **Business Rule**: One grade per student per subject per exam type per academic year
   *
   * @param studentId - Student UUID
   * @param subjectId - Subject UUID
   * @param academicYearId - Academic Year UUID
   * @param examType - Exam type
   * @param excludeId - Exclude this ID from check (for updates)
   * @throws ConflictException if duplicate exists
   */
  async validateNoDuplicate(
    studentId: string,
    subjectId: string,
    academicYearId: string,
    examType: string,
    excludeId?: string,
  ): Promise<void> {
    const isDuplicate = await this.repository.checkDuplicate(
      studentId,
      subjectId,
      academicYearId,
      examType,
      excludeId,
    );

    if (isDuplicate) {
      throw new ConflictException(
        `A grade for this student in this subject with exam type "${examType}" already exists for the academic year`,
      );
    }
  }

  /**
   * Validate grade is not locked
   *
   * **Business Rule**: Cannot modify locked grades
   *
   * @param gradeId - Grade UUID
   * @throws BadRequestException if grade is locked
   */
  async validateNotLocked(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.isLocked) {
      throw new BadRequestException(`Cannot modify grade: It is locked. Unlock the grade first.`);
    }
  }

  /**
   * Validate status transition
   *
   * **Valid Transitions**:
   * - draft → pending_approval
   * - draft → approved (for admins)
   * - pending_approval → approved
   * - pending_approval → rejected
   * - rejected → pending_approval (resubmit)
   *
   * **Invalid Transitions**:
   * - approved → draft
   * - approved → pending_approval
   *
   * @param currentStatus - Current grade status
   * @param newStatus - Desired new status
   * @throws BadRequestException if transition is invalid
   */
  validateStatusTransition(currentStatus: string, newStatus: string): void {
    const validTransitions: Record<string, string[]> = {
      draft: ['pending_approval', 'approved', 'rejected'],
      pending_approval: ['approved', 'rejected', 'draft'],
      rejected: ['pending_approval', 'draft'],
      // Approved is not yet visible to families; only publish releases it.
      // Editing an approved/published grade sends it back to draft.
      approved: ['published', 'draft'],
      published: ['draft'],
    };

    const allowedStatuses = validTransitions[currentStatus] || [];

    if (!allowedStatuses.includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition: Cannot change from "${currentStatus}" to "${newStatus}"`,
      );
    }
  }

  /**
   * Validate user has access to grade (school-level access)
   *
   * **Multi-Tenancy Rule**: Users can only access grades in their school
   *
   * @param gradeId - Grade UUID
   * @param userSchoolId - User's school ID
   * @throws ForbiddenException if access denied
   */
  async validateSchoolAccess(gradeId: string, userSchoolId: string): Promise<void> {
    const grade = await this.repository.findByIdWithRelations(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.students?.schoolId !== userSchoolId) {
      throw new ForbiddenException('Access denied: Grade belongs to a different school');
    }
  }

  // =========================================================================
  // COMPOSITE VALIDATIONS (FOR CREATE/UPDATE)
  // =========================================================================

  /**
   * Validate grade creation
   *
   * **Runs All Validations**:
   * 1. All dependencies exist
   * 2. Score is valid
   * 3. GPA is valid (if provided)
   * 4. No duplicate grade
   *
   * @param createDto - Grade creation DTO
   */
  async validateCreate(createDto: {
    studentId: string;
    subjectId: string;
    classId: string;
    academicYearId: string;
    teacherId: string;
    examId?: string;
    gradingScaleId?: string;
    score: number;
    maxScore?: number;
    gpaValue?: number;
    gradeType: string;
  }): Promise<void> {
    this.logger.debug('Validating grade creation');

    // Validate all dependencies
    await this.validateAllDependencies(
      createDto.studentId,
      createDto.subjectId,
      createDto.classId,
      createDto.academicYearId,
      createDto.teacherId,
      createDto.examId,
      createDto.gradingScaleId,
    );

    // Validate score range
    const maxScore = createDto.maxScore || 100;
    this.validateScoreRange(createDto.score, maxScore);

    // Validate GPA if provided
    if (createDto.gpaValue !== undefined && createDto.gpaValue !== null) {
      this.validateGpaValue(createDto.gpaValue);
    }

    // Check for duplicate grade
    await this.validateNoDuplicate(
      createDto.studentId,
      createDto.subjectId,
      createDto.academicYearId,
      createDto.gradeType,
    );

    this.logger.debug('Grade creation validation passed');
  }

  /**
   * Validate grade update
   *
   * **Runs All Validations**:
   * 1. Grade exists
   * 2. Grade is not locked
   * 3. Score is valid (if provided)
   * 4. GPA is valid (if provided)
   * 5. No duplicate (if changing key fields)
   *
   * @param gradeId - Grade UUID
   * @param updateDto - Grade update DTO
   */
  async validateUpdate(
    gradeId: string,
    updateDto: {
      score?: number;
      maxScore?: number;
      gpaValue?: number;
      subjectId?: string;
      academicYearId?: string;
      gradeType?: string;
    },
  ): Promise<void> {
    this.logger.debug(`Validating grade update for ID: ${gradeId}`);

    // Validate grade exists
    await this.validateExists(gradeId);

    // Validate grade is not locked
    await this.validateNotLocked(gradeId);

    // Validate score if provided
    if (updateDto.score !== undefined) {
      const maxScore = updateDto.maxScore || 100;
      this.validateScoreRange(updateDto.score, maxScore);
    }

    // Validate GPA if provided
    if (updateDto.gpaValue !== undefined && updateDto.gpaValue !== null) {
      this.validateGpaValue(updateDto.gpaValue);
    }

    // Check for duplicate if key fields changed
    if (updateDto.subjectId || updateDto.academicYearId || updateDto.gradeType) {
      const currentGrade = await this.repository.findById(gradeId);

      if (currentGrade) {
        await this.validateNoDuplicate(
          currentGrade.studentId!,
          updateDto.subjectId || currentGrade.subjectId!,
          updateDto.academicYearId || currentGrade.academicYearId!,
          updateDto.gradeType || currentGrade.gradeType!,
          gradeId,
        );
      }
    }

    this.logger.debug('Grade update validation passed');
  }

  /**
   * Validate grade deletion
   *
   * **Business Rule**: Can always soft delete (audit trail)
   *
   * @param gradeId - Grade UUID
   */
  async validateDelete(gradeId: string): Promise<void> {
    this.logger.debug(`Validating grade deletion for ID: ${gradeId}`);

    // Only validate that grade exists
    await this.validateExists(gradeId);

    this.logger.debug('Grade deletion validation passed');
  }

  /**
   * Validate grade restoration
   *
   * **Business Rule**: Can only restore if dependencies still exist
   *
   * @param gradeId - Grade UUID
   */
  async validateRestore(gradeId: string): Promise<void> {
    this.logger.debug(`Validating grade restoration for ID: ${gradeId}`);

    // Validate grade exists (including deleted)
    await this.validateExists(gradeId, true);

    const grade = await this.repository.findById(gradeId, true);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (!grade.isDeleted) {
      throw new BadRequestException('Grade is not deleted');
    }

    // Validate dependencies still exist
    await this.validateAllDependencies(
      grade.studentId!,
      grade.subjectId!,
      grade.classId!,
      grade.academicYearId!,
      grade.teacherId!,
      grade.examId || undefined,
      grade.gradingScaleId || undefined,
    );

    this.logger.debug('Grade restoration validation passed');
  }

  /**
   * Validate bulk delete
   *
   * **Returns**: List of eligible and ineligible grade IDs
   *
   * @param gradeIds - Array of grade UUIDs
   * @returns Object with eligible and ineligible arrays
   */
  async validateBulkDelete(gradeIds: string[]): Promise<{
    eligible: string[];
    ineligible: Array<{ id: string; reason: string }>;
  }> {
    this.logger.debug(`Validating bulk delete for ${gradeIds.length} grades`);

    const eligible: string[] = [];
    const ineligible: Array<{ id: string; reason: string }> = [];

    for (const id of gradeIds) {
      try {
        await this.validateDelete(id);
        eligible.push(id);
      } catch (error: any) {
        ineligible.push({
          id,
          reason: error.message || 'Validation failed',
        });
      }
    }

    this.logger.debug(
      `Bulk delete validation: ${eligible.length} eligible, ${ineligible.length} ineligible`,
    );

    return { eligible, ineligible };
  }

  /**
   * Validate grade approval
   *
   * @param gradeId - Grade UUID
   * @throws BadRequestException if already approved or invalid status
   */
  async validateApproval(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.status === 'approved') {
      throw new BadRequestException('Grade is already approved');
    }

    if (grade.status !== 'pending_approval' && grade.status !== 'draft') {
      throw new BadRequestException(`Cannot approve grade with status "${grade.status}"`);
    }
  }

  /**
   * Validate grade rejection
   *
   * @param gradeId - Grade UUID
   * @param rejectionReason - Reason for rejection
   * @throws BadRequestException if invalid status
   */
  async validateRejection(gradeId: string, rejectionReason: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.status !== 'pending_approval' && grade.status !== 'draft') {
      throw new BadRequestException(`Cannot reject grade with status "${grade.status}"`);
    }

    if (!rejectionReason || rejectionReason.trim().length === 0) {
      throw new BadRequestException('Rejection reason is required');
    }
  }

  /**
   * Validate grade locking
   *
   * @param gradeId - Grade UUID
   * @throws BadRequestException if already locked or not approved
   */
  async validateLock(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.isLocked) {
      throw new BadRequestException('Grade is already locked');
    }

    if (grade.status !== 'published') {
      throw new BadRequestException('Only published grades can be locked');
    }
  }

  /**
   * Validate grade unlocking
   *
   * @param gradeId - Grade UUID
   * @throws BadRequestException if not locked
   */
  async validateUnlock(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (!grade.isLocked) {
      throw new BadRequestException('Grade is not locked');
    }
  }

  /**
   * Validate grade publishing.
   *
   * **Business Rule**: Only an approved grade can be published; publishing is
   * the moment the grade becomes visible to the parent/student and the only
   * moment a family notification is sent.
   */
  async validatePublish(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.status === 'published') {
      throw new BadRequestException('Grade is already published');
    }

    if (grade.status !== 'approved') {
      throw new BadRequestException(
        `Cannot publish grade with status "${grade.status}"; approve it first`,
      );
    }
  }

  /**
   * Validate submitting a grade for approval (draft/rejected → pending).
   */
  async validateSubmit(gradeId: string): Promise<void> {
    const grade = await this.repository.findById(gradeId);

    if (!grade) {
      throw new NotFoundException(`Grade with ID "${gradeId}" not found`);
    }

    if (grade.isLocked) {
      throw new BadRequestException('Cannot submit a locked grade');
    }

    if (grade.status !== 'draft' && grade.status !== 'rejected') {
      throw new BadRequestException(`Cannot submit grade with status "${grade.status}"`);
    }
  }
}
