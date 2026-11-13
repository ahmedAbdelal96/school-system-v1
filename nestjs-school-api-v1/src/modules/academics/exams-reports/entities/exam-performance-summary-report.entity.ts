import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import {
  ExamReportAlertEntity,
  ExamReportMetadataEntity,
} from './school-exam-overview-report.entity';

export class ExamPerformanceSummaryEntity {
  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  upcomingExams: number;

  @ApiProperty()
  completedExams: number;

  @ApiProperty()
  totalResults: number;

  @ApiProperty()
  passedCount: number;

  @ApiProperty()
  failedCount: number;

  @ApiProperty()
  passRate: number;

  @ApiProperty()
  averageScore: number;

  @ApiProperty()
  resultCompletenessRate: number;
}

export class ExamPerformancePaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  sortBy: string;

  @ApiProperty({ enum: ['asc', 'desc'] })
  sortOrder: 'asc' | 'desc';
}

export class ExamPerformanceStatusBreakdownEntity {
  @ApiProperty({ enum: ['UPCOMING', 'COMPLETED'] })
  status: 'UPCOMING' | 'COMPLETED';

  @ApiProperty()
  totalExams: number;
}

export class ExamPerformanceTypeBreakdownEntity {
  @ApiProperty({ enum: ExamType })
  examType: ExamType;

  @ApiProperty()
  totalExams: number;
}

export class ClassExamPerformanceRowEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty({ type: () => ExamPerformanceSummaryEntity })
  metrics: ExamPerformanceSummaryEntity;
}

export class SubjectExamPerformanceRowEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional({ nullable: true })
  subjectNameAr?: string | null;

  @ApiProperty({ type: () => ExamPerformanceSummaryEntity })
  metrics: ExamPerformanceSummaryEntity;
}

export class ClassExamPerformanceSummaryResponseEntity {
  @ApiProperty({ type: () => ExamReportMetadataEntity })
  metadata: ExamReportMetadataEntity;

  @ApiProperty({ type: () => ExamPerformanceSummaryEntity })
  summary: ExamPerformanceSummaryEntity;

  @ApiProperty({ type: () => [ClassExamPerformanceRowEntity] })
  rows: ClassExamPerformanceRowEntity[];

  @ApiProperty({ type: () => [ExamPerformanceStatusBreakdownEntity] })
  byStatus: ExamPerformanceStatusBreakdownEntity[];

  @ApiProperty({ type: () => [ExamPerformanceTypeBreakdownEntity] })
  byType: ExamPerformanceTypeBreakdownEntity[];

  @ApiProperty({ type: () => ExamPerformancePaginationEntity })
  pagination: ExamPerformancePaginationEntity;

  @ApiPropertyOptional({ type: () => [ExamReportAlertEntity] })
  alerts?: ExamReportAlertEntity[];
}

export class SubjectExamPerformanceSummaryResponseEntity {
  @ApiProperty({ type: () => ExamReportMetadataEntity })
  metadata: ExamReportMetadataEntity;

  @ApiProperty({ type: () => ExamPerformanceSummaryEntity })
  summary: ExamPerformanceSummaryEntity;

  @ApiProperty({ type: () => [SubjectExamPerformanceRowEntity] })
  rows: SubjectExamPerformanceRowEntity[];

  @ApiProperty({ type: () => [ExamPerformanceStatusBreakdownEntity] })
  byStatus: ExamPerformanceStatusBreakdownEntity[];

  @ApiProperty({ type: () => [ExamPerformanceTypeBreakdownEntity] })
  byType: ExamPerformanceTypeBreakdownEntity[];

  @ApiProperty({ type: () => ExamPerformancePaginationEntity })
  pagination: ExamPerformancePaginationEntity;

  @ApiPropertyOptional({ type: () => [ExamReportAlertEntity] })
  alerts?: ExamReportAlertEntity[];
}
