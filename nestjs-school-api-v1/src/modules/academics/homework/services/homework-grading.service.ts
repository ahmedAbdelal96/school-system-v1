import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  HomeworkSubmissionRepository,
  SubmissionWithRelations,
} from '../repositories/homework-submission.repository';
import { HomeworkValidationService } from './homework-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { GradeSubmissionDto, BulkGradeDto } from '../dto';
import { HomeworkSubmissionEntity } from '../entities';
import { Decimal } from '@prisma/client/runtime/library';
import { GradeFlowService } from '../../assessment/services/grade-flow.service';

export interface BulkGradeResult {
  success: number;
  failed: number;
  errors: Array<{ submissionId: string; error: string }>;
}

@Injectable()
export class HomeworkGradingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly submissionRepository: HomeworkSubmissionRepository,
    private readonly validationService: HomeworkValidationService,
    private readonly notificationEvents: NotificationEventsService,
    @Optional() gradeFlow?: GradeFlowService,
  ) {
    this.logger.setContext(HomeworkGradingService.name);
    this.gradeFlow = gradeFlow ?? new GradeFlowService(prisma);
  }

  private readonly gradeFlow: GradeFlowService;

  /**
   * Assessment flow: when the homework is linked to a policy component,
   * the student's component grade is recomputed (average percent across
   * the component's graded homework) in the same transaction — graded
   * once, never re-entered in the matrix.
   */
  private async syncComponent(
    tx: any,
    homeworkId: string,
    studentId: string,
    gradedBy: string,
  ): Promise<void> {
    const homework = await tx.homework.findUnique({
      where: { id: homeworkId },
      select: {
        id: true,
        schoolId: true,
        subjectId: true,
        classId: true,
        termId: true,
        classSubjectId: true,
        componentId: true,
      },
    });
    if (homework?.componentId) {
      await this.gradeFlow.syncHomeworkComponent(homework, studentId, gradedBy, tx);
    }
  }

  /**
   * Grade a single submission
   */
  async grade(
    submissionId: string,
    gradeDto: GradeSubmissionDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    this.logger.log(`Grading submission ${submissionId}`, 'grade');

    // Validate submission and teacher access
    const { submission } = await this.validationService.validateSubmissionForGrading(
      submissionId,
      currentUserId,
      currentUserSchoolId,
    );

    // Validate marks
    this.validationService.validateMarks(gradeDto.marksObtained, submission.totalMarks);

    // Update submission with transaction
    const updatedSubmission = await this.prisma.$transaction(async (tx) => {
      const graded = await this.submissionRepository.grade(
        submissionId,
        {
          marksObtained: new Decimal(gradeDto.marksObtained),
          feedback: gradeDto.feedback,
          gradedBy: currentUserId,
          gradedAt: new Date(),
        },
        tx,
      );
      await this.syncComponent(tx, submission.homeworkId, submission.studentId, currentUserId);
      return graded;
    });

    this.logger.log(`Submission graded successfully: ${submissionId}`, 'grade');

    // Send notification (non-blocking)
    this.sendHomeworkGradedNotification(updatedSubmission, gradeDto.marksObtained).catch(
      (error) => {
        this.logger.warn(`Failed to send homework graded notification: ${error.message}`, 'grade');
      },
    );

    return this.mapToEntity(updatedSubmission);
  }

  /**
   * Send homework graded notification to student and parents
   */
  private async sendHomeworkGradedNotification(
    submission: SubmissionWithRelations,
    marksObtained: number,
  ): Promise<void> {
    // Fetch student and homework with subject info
    const [student, homework] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: submission.studentId },
        include: { users: { select: { id: true, fullName: true } } },
      }),
      this.prisma.homework.findUnique({
        where: { id: submission.homeworkId },
        include: {
          subject: { select: { name: true } },
        },
      }),
    ]);

    if (student?.users && homework) {
      await this.notificationEvents.onHomeworkGraded({
        homeworkId: homework.id,
        studentId: student.id,
        studentUserId: student.users.id,
        studentName: student.users.fullName || 'Student',
        homeworkTitle: homework.title,
        subjectName: homework.subject?.name || 'Subject',
        marks: marksObtained,
        totalMarks: homework.totalMarks?.toNumber() ?? 100,
        submissionId: submission.id,
      });
    }
  }

  /**
   * Bulk grade multiple submissions
   */
  async bulkGrade(
    bulkGradeDto: BulkGradeDto,
    currentUserId: string,
    currentUserSchoolId?: string,
    homeworkId?: string,
  ): Promise<BulkGradeResult> {
    this.logger.log(`Bulk grading ${bulkGradeDto.submissions.length} submissions`, 'bulkGrade');

    const result: BulkGradeResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Process each submission
    for (const sub of bulkGradeDto.submissions) {
      try {
        // Validate submission and teacher access
        const { submission } = await this.validationService.validateSubmissionForGrading(
          sub.submissionId,
          currentUserId,
          currentUserSchoolId,
        );
        if (homeworkId && submission.homeworkId !== homeworkId) {
          throw new Error('Submission does not belong to this homework');
        }

        // Validate marks
        this.validationService.validateMarks(sub.marksObtained, submission.totalMarks);

        // Grade within transaction
        await this.prisma.$transaction(async (tx) => {
          await this.submissionRepository.grade(
            sub.submissionId,
            {
              marksObtained: new Decimal(sub.marksObtained),
              feedback: sub.feedback,
              gradedBy: currentUserId,
              gradedAt: new Date(),
            },
            tx,
          );
          await this.syncComponent(tx, submission.homeworkId, submission.studentId, currentUserId);
        });

        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({
          submissionId: sub.submissionId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    this.logger.log(
      `Bulk grading completed: ${result.success} success, ${result.failed} failed`,
      'bulkGrade',
    );

    return result;
  }

  /**
   * Update grade for a submission
   */
  async updateGrade(
    submissionId: string,
    gradeDto: GradeSubmissionDto,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    this.logger.log(`Updating grade for submission ${submissionId}`, 'updateGrade');

    // Validate submission and teacher access
    const { submission } = await this.validationService.validateSubmissionForGrading(
      submissionId,
      currentUserId,
      currentUserSchoolId,
    );

    // Validate marks
    this.validationService.validateMarks(gradeDto.marksObtained, submission.totalMarks);

    // Update submission with transaction
    const updatedSubmission = await this.prisma.$transaction(async (tx) => {
      const graded = await this.submissionRepository.grade(
        submissionId,
        {
          marksObtained: new Decimal(gradeDto.marksObtained),
          feedback: gradeDto.feedback,
          gradedBy: currentUserId,
          gradedAt: new Date(),
        },
        tx,
      );
      await this.syncComponent(tx, submission.homeworkId, submission.studentId, currentUserId);
      return graded;
    });

    this.logger.log(`Grade updated successfully: ${submissionId}`, 'updateGrade');

    return this.mapToEntity(updatedSubmission);
  }

  /**
   * Remove grade from a submission
   */
  async removeGrade(
    submissionId: string,
    currentUserId: string,
    currentUserSchoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    this.logger.log(`Removing grade from submission ${submissionId}`, 'removeGrade');

    // Validate submission and teacher access
    const { submission } = await this.validationService.validateSubmissionForGrading(
      submissionId,
      currentUserId,
      currentUserSchoolId,
    );

    // Remove grade with transaction
    const updatedSubmission = await this.prisma.$transaction(async (tx) => {
      const cleared = await tx.homeworkSubmissions.update({
        where: { id: submissionId },
        data: {
          marksObtained: null,
          feedback: null,
          gradedBy: null,
          gradedAt: null,
        },
        include: {
          student: {
            include: {
              users: {
                select: { fullName: true, nameAr: true },
              },
            },
          },
          homework: {
            select: { id: true, title: true, totalMarks: true, teacherId: true, schoolId: true },
          },
          grader: {
            select: { fullName: true },
          },
        },
      });
      await this.syncComponent(tx, submission.homeworkId, submission.studentId, currentUserId);
      return cleared;
    });

    this.logger.log(`Grade removed successfully: ${submissionId}`, 'removeGrade');

    return this.mapToEntity(updatedSubmission as SubmissionWithRelations);
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(submission: SubmissionWithRelations): HomeworkSubmissionEntity {
    return new HomeworkSubmissionEntity({
      id: submission.id,
      schoolId: submission.schoolId,
      homeworkId: submission.homeworkId,
      studentId: submission.studentId,
      submissionUrl: submission.submissionUrl,
      submittedText: submission.submittedText,
      submittedAt: submission.submittedAt,
      marksObtained: submission.marksObtained?.toNumber(),
      feedback: submission.feedback,
      gradedBy: submission.gradedBy,
      gradedAt: submission.gradedAt,
      isLate: submission.isLate,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      studentName: submission.student?.users?.fullName || undefined,
      studentNameAr: submission.student?.users?.nameAr || undefined,
      studentCode: submission.student?.studentCode || undefined,
      graderName: submission.grader?.fullName || undefined,
      homeworkTitle: submission.homework?.title || undefined,
    });
  }
}
