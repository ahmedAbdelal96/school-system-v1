import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ExamResultRepository } from '../repositories/exam-result.repository';
import { ExamValidationService } from './exam-validation.service';

export interface ExamStatistics {
  examId: string;
  totalStudents: number;
  attendedStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
}

@Injectable()
export class ExamStatisticsService {
  constructor(
    private readonly logger: AppLoggerService,
    private readonly resultRepository: ExamResultRepository,
    private readonly validationService: ExamValidationService,
  ) {
    this.logger.setContext(ExamStatisticsService.name);
  }

  /**
   * Get exam statistics
   */
  async getExamStatistics(examId: string, currentUserSchoolId?: string): Promise<ExamStatistics> {
    this.logger.log(`Fetching statistics for exam: ${examId}`, 'getExamStatistics');

    // Validate exam exists
    const { exam } = await this.validationService.validateExamExists(examId, currentUserSchoolId);

    // Get aggregations
    const aggregations = await this.resultRepository.getExamAggregations(examId);

    if (aggregations.count === 0) {
      return {
        examId,
        totalStudents: 0,
        attendedStudents: 0,
        passedStudents: 0,
        failedStudents: 0,
        passRate: 0,
        averageScore: 0,
        highestScore: 0,
        lowestScore: 0,
      };
    }

    // Count passed students
    const passedCount = await this.resultRepository.countPassedByExam(examId, exam.passingMarks);

    const failedCount = aggregations.count - passedCount;
    const passRate = (passedCount / aggregations.count) * 100;

    return {
      examId,
      totalStudents: aggregations.count,
      attendedStudents: aggregations.count,
      passedStudents: passedCount,
      failedStudents: failedCount,
      passRate: Number(passRate.toFixed(2)),
      averageScore: aggregations.avgScore ? Number(aggregations.avgScore.toFixed(2)) : 0,
      highestScore: aggregations.maxScore || 0,
      lowestScore: aggregations.minScore || 0,
    };
  }
}
