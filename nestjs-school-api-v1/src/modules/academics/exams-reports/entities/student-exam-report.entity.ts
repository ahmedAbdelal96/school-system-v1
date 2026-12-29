import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import { ExamOverviewStatusFilter } from '../dto';
import {
  ExamPerformancePaginationEntity,
  ExamPerformanceSummaryEntity,
} from './exam-performance-summary-report.entity';
import {
  ExamReportAlertEntity,
  ExamReportMetadataEntity,
} from './school-exam-overview-report.entity';

export class StudentExamSummaryEntity extends ExamPerformanceSummaryEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiProperty()
  studentCode: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;
}

export class StudentExamTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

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
}

export class StudentExamHistoryRowEntity {
  @ApiProperty()
  examId: string;

  @ApiProperty()
  examName: string;

  @ApiPropertyOptional({ nullable: true })
  examNameAr?: string | null;

  @ApiProperty()
  examDate: string;

  @ApiProperty({ enum: ExamType })
  examType: ExamType;

  @ApiProperty({ enum: ExamOverviewStatusFilter })
  status: ExamOverviewStatusFilter;

  @ApiPropertyOptional({ nullable: true })
  subjectId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  score?: number | null;

  @ApiPropertyOptional({ nullable: true })
  maxScore?: number | null;

  @ApiProperty()
  passingMarks: number;

  @ApiProperty()
  hasResult: boolean;

  @ApiPropertyOptional({ nullable: true })
  isPass?: boolean | null;
}

export class StudentExamSummaryResponseEntity {
  @ApiProperty({ type: () => ExamReportMetadataEntity })
  metadata: ExamReportMetadataEntity;

  @ApiProperty({ type: () => StudentExamSummaryEntity })
  summary: StudentExamSummaryEntity;

  @ApiPropertyOptional({ type: () => [ExamReportAlertEntity] })
  alerts?: ExamReportAlertEntity[];
}

export class StudentExamTrendResponseEntity extends StudentExamSummaryResponseEntity {
  @ApiProperty({ type: () => [StudentExamTrendPointEntity] })
  trend: StudentExamTrendPointEntity[];
}

export class StudentExamHistoryResponseEntity extends StudentExamSummaryResponseEntity {
  @ApiProperty({ type: () => [StudentExamHistoryRowEntity] })
  rows: StudentExamHistoryRowEntity[];

  @ApiProperty({ type: () => ExamPerformancePaginationEntity })
  pagination: ExamPerformancePaginationEntity;
}
