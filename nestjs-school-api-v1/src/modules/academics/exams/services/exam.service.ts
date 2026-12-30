import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ExamRepository, ExamWithRelations } from '../repositories/exam.repository';
import { ExamValidationService } from './exam-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { CreateExamDto, UpdateExamDto } from '../dto';
import { ExamEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';
import { GradeFlowService } from '../../assessment/services/grade-flow.service';

@Injectable()
export class ExamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly examRepository: ExamRepository,
    private readonly validationService: ExamValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly countersService: CountersService,
    @Optional() gradeFlow?: GradeFlowService,
  ) {
    this.logger.setContext(ExamService.name);
    this.gradeFlow = gradeFlow ?? new GradeFlowService(prisma);
  }

  private readonly gradeFlow: GradeFlowService;

  /**
   * Create a new exam
   */
  async create(
    createDto: CreateExamDto,
    currentUserId: string,
    currentUserSchoolId: string,
  ): Promise<ExamEntity> {
    this.logger.log(`Creating new exam: ${createDto.name}`, 'create');

    const schoolId = currentUserSchoolId;

    // Validate marks
    this.validationService.validateMarks(createDto.passingMarks, createDto.totalMarks);

    // Validate subject and class exist
    await Promise.all([
      this.validationService.validateSubjectExists(createDto.subjectId, schoolId),
      this.validationService.validateClassExists(createDto.classId, schoolId),
    ]);

    // Validate grading scale if provided
    if (createDto.gradingScaleId) {
      await this.validationService.validateGradingScaleExists(createDto.gradingScaleId, schoolId);
    }

    // Get academic year ID
    let academicYearId = createDto.academicYearId;
    if (!academicYearId) {
      academicYearId = await this.validationService.getCurrentAcademicYear(schoolId);
    }

    // Assessment link (term/assignment/component) must be coherent
    // inside this school before anything is stored.
    await this.gradeFlow.validateComponentLink(schoolId, {
      componentId: createDto.componentId,
      classSubjectId: createDto.classSubjectId,
      termId: createDto.termId,
      classId: createDto.classId,
      subjectId: createDto.subjectId,
      academicYearId,
    });

    // Parse times
    const examDate = new Date(createDto.examDate);
    const startTime = this.parseTime(createDto.startTime);
    const endTime = this.parseTime(createDto.endTime);

    // Create exam with transaction
    const exam = await this.prisma.$transaction(async (tx) => {
      const newExam = await this.examRepository.create(
        {
          schoolId,
          subjectId: createDto.subjectId,
          classId: createDto.classId,
          academicYearId,
          type: createDto.examType,
          name: createDto.name,
          nameAr: createDto.nameAr,
          examDate,
          startTime,
          endTime,
          duration: createDto.duration,
          totalMarks: createDto.totalMarks,
          passingMarks: createDto.passingMarks,
          room: createDto.room,
          instructions: createDto.instructions,
          termId: createDto.termId ?? null,
          classSubjectId: createDto.classSubjectId ?? null,
          componentId: createDto.componentId ?? null,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        schoolId,
        'exams',
        {
          total: 1,
          [this.getExamTimingKey(newExam.examDate)]: 1,
        },
        'list',
        tx as any,
      );

      // Connect grading scale if provided
      if (createDto.gradingScaleId) {
        await tx.exams.update({
          where: { id: newExam.id },
          data: {
            gradingScales: {
              connect: { id: createDto.gradingScaleId },
            },
          },
        });
      }

      return newExam;
    });

    this.logger.log(`Exam created successfully: ${exam.id}`, 'create');

    // Send exam scheduled notification (async, non-blocking)
    this.sendExamScheduledNotification(exam, createDto.subjectId).catch((err) =>
      this.logger.error(`Failed to send exam notification: ${err.message}`, 'create'),
    );

    return this.mapToEntity(exam);
  }

  /**
   * Create a new exam for the authenticated teacher.
   */
  async createForTeacher(
    createDto: CreateExamDto,
    teacherUserId: string,
    currentUserSchoolId: string,
  ): Promise<ExamEntity> {
    await this.validationService.validateTeacherOwnsClassSubjectPair(
      teacherUserId,
      createDto.classId,
      createDto.subjectId,
      currentUserSchoolId,
    );

    return this.create(createDto, teacherUserId, currentUserSchoolId);
  }

  /**
   * Send notification when exam is scheduled
   */
  private async sendExamScheduledNotification(
    exam: ExamWithRelations,
    subjectId: string,
  ): Promise<void> {
    const subject = await this.prisma.subjects.findUnique({
      where: { id: subjectId },
      select: { name: true },
    });

    await this.notificationEvents.onExamScheduled({
      examId: exam.id,
      subjectName: subject?.name || 'Subject',
      classId: exam.classId,
      examDate: exam.examDate,
      examType: exam.type || 'Exam',
    });
  }

  /**
   * Parse time string to Date
   */
  private parseTime(timeStr: string): Date {
    const parts = timeStr.split(':');
    const hours = parseInt(parts[0] || '0', 10);
    const minutes = parseInt(parts[1] || '0', 10);
    const seconds = parseInt(parts[2] || '0', 10);
    const date = new Date();
    date.setHours(hours, minutes, seconds, 0);
    return date;
  }

  /**
   * Update exam
   */
  async update(
    id: string,
    updateDto: UpdateExamDto,
    currentUserSchoolId?: string,
  ): Promise<ExamEntity> {
    this.logger.log(`Updating exam ${id}`, 'update');

    // Validate exam exists
    const { exam: existingExam } = await this.validationService.validateExamExists(
      id,
      currentUserSchoolId,
    );

    // Validate marks if being updated
    const newTotalMarks = updateDto.totalMarks ?? existingExam.totalMarks;
    const newPassingMarks = updateDto.passingMarks ?? existingExam.passingMarks;
    this.validationService.validateMarks(newPassingMarks, newTotalMarks);

    // Validate subject if being updated
    if (updateDto.subjectId) {
      await this.validationService.validateSubjectExists(
        updateDto.subjectId,
        existingExam.schoolId,
      );
    }

    // Validate class if being updated
    if (updateDto.classId) {
      await this.validationService.validateClassExists(updateDto.classId, existingExam.schoolId);
    }

    // Validate grading scale if being updated
    if (updateDto.gradingScaleId) {
      await this.validationService.validateGradingScaleExists(
        updateDto.gradingScaleId,
        existingExam.schoolId,
      );
    }

    // Assessment link stays coherent with the (possibly new) scope.
    if (
      updateDto.termId !== undefined ||
      updateDto.classSubjectId !== undefined ||
      updateDto.componentId !== undefined ||
      updateDto.classId !== undefined ||
      updateDto.subjectId !== undefined
    ) {
      await this.gradeFlow.validateComponentLink(existingExam.schoolId, {
        componentId:
          updateDto.componentId !== undefined ? updateDto.componentId : existingExam.componentId,
        classSubjectId:
          updateDto.classSubjectId !== undefined
            ? updateDto.classSubjectId
            : existingExam.classSubjectId,
        termId: updateDto.termId !== undefined ? updateDto.termId : existingExam.termId,
        classId: updateDto.classId ?? existingExam.classId,
        subjectId: updateDto.subjectId ?? existingExam.subjectId,
        academicYearId: updateDto.academicYearId ?? existingExam.academicYearId,
      });
    }

    // Prepare update data
    const updateData: any = {
      subjectId: updateDto.subjectId,
      classId: updateDto.classId,
      academicYearId: updateDto.academicYearId,
      type: updateDto.examType,
      name: updateDto.name,
      nameAr: updateDto.nameAr,
      examDate: updateDto.examDate ? new Date(updateDto.examDate) : undefined,
      startTime: updateDto.startTime ? this.parseTime(updateDto.startTime) : undefined,
      endTime: updateDto.endTime ? this.parseTime(updateDto.endTime) : undefined,
      duration: updateDto.duration,
      totalMarks: updateDto.totalMarks,
      passingMarks: updateDto.passingMarks,
      room: updateDto.room,
      instructions: updateDto.instructions,
      termId: updateDto.termId,
      classSubjectId: updateDto.classSubjectId,
      componentId: updateDto.componentId,
    };

    // Update with transaction
    const exam = await this.prisma.$transaction(async (tx) => {
      const currentExam = await tx.exams.findUnique({
        where: { id },
        select: { examDate: true, schoolId: true },
      });

      const updated = await this.examRepository.update(id, updateData, tx);

      // Update grading scale connection if provided
      if (updateDto.gradingScaleId) {
        await tx.exams.update({
          where: { id },
          data: {
            gradingScales: {
              set: [],
              connect: { id: updateDto.gradingScaleId },
            },
          },
        });
      }

      if (currentExam) {
        const oldTimingKey = this.getExamTimingKey(currentExam.examDate);
        const newTimingKey = this.getExamTimingKey(updated.examDate);
        if (oldTimingKey !== newTimingKey) {
          await this.countersService.transitionStatus(
            currentExam.schoolId,
            'exams',
            oldTimingKey,
            newTimingKey,
            'list',
            tx as any,
          );
        }
      }

      return updated;
    });

    this.logger.log(`Exam updated successfully: ${id}`, 'update');

    return this.mapToEntity(exam);
  }

  /**
   * Update an exam owned by the authenticated teacher.
   */
  async updateForTeacher(
    id: string,
    updateDto: UpdateExamDto,
    teacherUserId: string,
    currentUserSchoolId?: string,
  ): Promise<ExamEntity> {
    const existing = await this.validationService.validateTeacherExamOwnership(
      teacherUserId,
      id,
      currentUserSchoolId,
    );

    const nextClassId = updateDto.classId ?? existing.classId;
    const nextSubjectId = updateDto.subjectId ?? existing.subjectId;

    await this.validationService.validateTeacherOwnsClassSubjectPair(
      teacherUserId,
      nextClassId,
      nextSubjectId,
      currentUserSchoolId,
    );

    return this.update(id, updateDto, currentUserSchoolId);
  }

  /**
   * Delete exam
   */
  async remove(id: string, currentUserSchoolId?: string): Promise<{ message: string }> {
    this.logger.log(`Deleting exam ${id}`, 'remove');

    // Validate exam exists
    await this.validationService.validateExamExists(id, currentUserSchoolId);

    // Validate exam can be deleted (no results)
    await this.validationService.validateExamCanBeDeleted(id);

    // Delete with transaction
    await this.prisma.$transaction(async (tx) => {
      const currentExam = await tx.exams.findUnique({
        where: { id },
        select: { examDate: true, schoolId: true },
      });

      await this.examRepository.delete(id, tx);

      if (currentExam) {
        await this.countersService.incrementCounters(
          currentExam.schoolId,
          'exams',
          {
            total: -1,
            [this.getExamTimingKey(currentExam.examDate)]: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Exam deleted successfully: ${id}`, 'remove');

    return { message: 'Exam deleted successfully' };
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(exam: ExamWithRelations): ExamEntity {
    // Get first grading scale if exists
    const gradingScale = exam.gradingScales?.[0];

    return new ExamEntity({
      id: exam.id,
      schoolId: exam.schoolId,
      schoolName: exam.school?.name,
      subjectId: exam.subjectId,
      subjectName: exam.subject?.name,
      subjectNameAr: exam.subject?.nameAr ?? undefined,
      classId: exam.classId,
      className: exam.class?.name,
      academicYearId: exam.academicYearId,
      academicYearName: exam.academicYear?.name,
      examType: exam.type as any,
      name: exam.name,
      nameAr: exam.nameAr ?? undefined,
      examDate: exam.examDate,
      startTime: exam.startTime,
      endTime: exam.endTime,
      duration: exam.duration,
      totalMarks: exam.totalMarks ? Number(exam.totalMarks) : 0,
      passingMarks: exam.passingMarks ? Number(exam.passingMarks) : 0,
      room: exam.room ?? undefined,
      instructions: exam.instructions ?? undefined,
      gradingScaleId: gradingScale?.id,
      gradingScaleName: gradingScale?.name,
      resultsCount: exam._count?.grades,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
    });
  }

  private getExamTimingKey(examDate: Date): 'upcoming' | 'completed' {
    return examDate >= new Date() ? 'upcoming' : 'completed';
  }
}
