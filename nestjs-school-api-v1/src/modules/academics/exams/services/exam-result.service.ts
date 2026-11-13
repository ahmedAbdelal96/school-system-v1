import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  ExamResultRepository,
  ExamResultWithRelations,
} from '../repositories/exam-result.repository';
import { ExamValidationService } from './exam-validation.service';
import { NotificationEventsService } from '../../../engagement/notifications/services/notification-events.service';
import { RecordSingleResultDto, RecordExamResultsDto } from '../dto';
import { ExamResultEntity, BulkExamResultsEntity } from '../entities';

@Injectable()
export class ExamResultService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly resultRepository: ExamResultRepository,
    private readonly validationService: ExamValidationService,
    private readonly notificationEvents: NotificationEventsService,
  ) {
    this.logger.setContext(ExamResultService.name);
  }

  /**
   * Record single student result
   */
  async recordSingleResult(
    examId: string,
    dto: RecordSingleResultDto,
    currentUserSchoolId?: string,
  ): Promise<ExamResultEntity> {
    this.logger.log(
      `Recording result for exam ${examId}, student ${dto.studentId}`,
      'recordSingleResult',
    );

    // Validate exam exists
    const { exam } = await this.validationService.validateExamExists(examId, currentUserSchoolId);

    // Validate score
    this.validationService.validateScore(dto.score, exam.totalMarks);

    // Validate student is in class
    await this.validationService.validateStudentInClass(dto.studentId, exam.classId, exam.schoolId);

    // Calculate grade if grading scale available
    const gradingScaleId = dto.gradingScaleId || exam.gradingScaleId;
    let gradeLabel: string | undefined;
    let gradeLabelAr: string | undefined;
    let gpaValue: number | undefined;
    let passed = dto.score >= exam.passingMarks;

    if (gradingScaleId) {
      try {
        const percentage = (dto.score / exam.totalMarks) * 100;
        const gradeCalculation = await this.validationService.calculateGrade(
          gradingScaleId,
          percentage,
        );
        gradeLabel = gradeCalculation.grade;
        gradeLabelAr = gradeCalculation.gradeAr;
        gpaValue = gradeCalculation.gpaValue;
        passed = gradeCalculation.passing;
      } catch (error) {
        this.logger.warn(`Failed to calculate grade: ${error.message}`, 'recordSingleResult');
      }
    }

    // Upsert result with transaction
    const result = await this.prisma.$transaction(async (tx) => {
      return this.resultRepository.upsert(
        examId,
        dto.studentId,
        // Create data
        {
          schoolId: exam.schoolId,
          examId,
          studentId: dto.studentId,
          subjectId: exam.subjectId,
          academicYearId: exam.academicYearId,
          gradeType: exam.examType,
          score: dto.score,
          gradeLabel,
          gradeLabelAr,
          gpaValue,
          remarks: dto.remarks,
          remarksAr: dto.remarksAr,
          gradingScaleId,
        },
        // Update data
        {
          score: dto.score,
          gradeLabel,
          gradeLabelAr,
          gpaValue,
          remarks: dto.remarks,
          remarksAr: dto.remarksAr,
          gradingScaleId,
        },
        tx,
      );
    });

    this.logger.log(
      `Result recorded successfully for student ${dto.studentId}`,
      'recordSingleResult',
    );

    // Send exam results notification (async, non-blocking)
    this.sendExamResultNotification(dto.studentId, exam, dto.score, exam.totalMarks, passed).catch(
      (err) =>
        this.logger.error(
          `Failed to send exam result notification: ${err.message}`,
          'recordSingleResult',
        ),
    );

    return this.mapToEntity(result, exam.totalMarks, exam.passingMarks);
  }

  /**
   * Send notification when exam result is published
   */
  private async sendExamResultNotification(
    studentId: string,
    exam: { id: string; subjectId: string; examType: string },
    score: number,
    totalMarks: number,
    passed: boolean,
  ): Promise<void> {
    const [student, subject] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: studentId },
        select: { userId: true, users: { select: { fullName: true } } },
      }),
      this.prisma.subjects.findUnique({
        where: { id: exam.subjectId },
        select: { name: true },
      }),
    ]);

    if (!student) return;

    await this.notificationEvents.onExamResultsPublished({
      studentId,
      studentUserId: student.userId,
      studentName: student.users?.fullName || 'Student',
      subjectName: subject?.name || 'Subject',
      examType: exam.examType || 'Exam',
      score,
      maxScore: totalMarks,
      passed,
      examId: exam.id,
    });
  }

  /**
   * Record bulk student results
   */
  async recordBulkResults(
    examId: string,
    dto: RecordExamResultsDto,
    currentUserSchoolId?: string,
  ): Promise<BulkExamResultsEntity> {
    this.logger.log(
      `Recording bulk results for exam ${examId}, ${dto.results.length} students`,
      'recordBulkResults',
    );

    const results: ExamResultEntity[] = [];
    const errors: Array<{ studentId: string; error: string }> = [];

    // Validate exam once
    const { exam } = await this.validationService.validateExamExists(examId, currentUserSchoolId);

    for (const studentResult of dto.results) {
      try {
        const result = await this.recordSingleResult(
          examId,
          {
            studentId: studentResult.studentId,
            score: studentResult.score,
            remarks: studentResult.remarks,
            remarksAr: studentResult.remarksAr,
            gradingScaleId: dto.gradingScaleId,
          },
          currentUserSchoolId,
        );
        results.push(result);
      } catch (error) {
        this.logger.error(
          `Failed to record result for student ${studentResult.studentId}: ${error.message}`,
          'recordBulkResults',
        );
        errors.push({
          studentId: studentResult.studentId,
          error: error.message,
        });
      }
    }

    this.logger.log(
      `Bulk results recorded: ${results.length} success, ${errors.length} failed`,
      'recordBulkResults',
    );

    return new BulkExamResultsEntity({
      successCount: results.length,
      failedCount: errors.length,
      results,
      errors: errors.length > 0 ? errors : undefined,
    });
  }

  /**
   * Get all results for an exam
   */
  async getExamResults(examId: string, currentUserSchoolId?: string): Promise<ExamResultEntity[]> {
    this.logger.log(`Fetching results for exam: ${examId}`, 'getExamResults');

    // Validate exam exists
    const { exam } = await this.validationService.validateExamExists(examId, currentUserSchoolId);

    const results = await this.resultRepository.findByExam(examId);

    return results.map((result) => this.mapToEntity(result, exam.totalMarks, exam.passingMarks));
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(
    result: ExamResultWithRelations,
    totalMarks: number,
    passingMarks: number,
  ): ExamResultEntity {
    const score = result.score ? Number(result.score) : 0;

    return new ExamResultEntity({
      id: result.id,
      examId: result.examId || '',
      examTitle: result.exams?.name,
      studentId: result.studentId || '',
      studentName: result.students?.users?.fullName || 'Unknown Student',
      score,
      totalMarks,
      gradeLabel: result.gradeLabel || undefined,
      gradeLabelAr: result.gradeLabelAr || undefined,
      gpaValue: result.gpaValue ? Number(result.gpaValue) : undefined,
      passed: score >= passingMarks,
      remarks: result.remarks || undefined,
      remarksAr: result.remarksAr || undefined,
      createdAt: result.createdAt || new Date(),
      updatedAt: result.updatedAt || new Date(),
    });
  }
}
