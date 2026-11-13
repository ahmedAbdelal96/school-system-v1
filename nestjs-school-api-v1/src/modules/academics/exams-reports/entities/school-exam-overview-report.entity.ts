import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamType } from '@prisma/client';
import {
  ExamOverviewStatusFilter,
  ExamOverviewTimeGrain,
} from '../dto/query-school-exam-overview.dto';

export class ExamReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: 'school';

  @ApiProperty({ enum: ExamOverviewTimeGrain })
  timeGrain: ExamOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class ExamReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: 'info' | 'warning' | 'critical';

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class SchoolExamOverviewSummaryEntity {
  @ApiProperty()
  schoolId: string;

  @ApiProperty()
  schoolName: string;

  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  upcomingExams: number;

  @ApiProperty()
  completedExams: number;

  @ApiProperty()
  readyExams: number;

  @ApiProperty()
  missingRoomExams: number;

  @ApiProperty()
  readinessRate: number;

  @ApiProperty()
  examsWithResults: number;

  @ApiProperty()
  completedExamsWithResults: number;

  @ApiProperty()
  resultCoverageRate: number;

  @ApiProperty()
  totalSubjects: number;

  @ApiProperty()
  totalClasses: number;
}

export class SchoolExamOverviewTrendPointEntity {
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
  readyExams: number;

  @ApiProperty()
  examsWithResults: number;

  @ApiProperty()
  resultCoverageRate: number;
}

export class ExamTypeBreakdownEntity {
  @ApiProperty({ enum: ExamType })
  examType: ExamType;

  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  upcomingExams: number;

  @ApiProperty()
  completedExams: number;

  @ApiProperty()
  readyExams: number;

  @ApiProperty()
  readinessRate: number;

  @ApiProperty()
  examsWithResults: number;

  @ApiProperty()
  resultCoverageRate: number;
}

export class ExamStatusBreakdownEntity {
  @ApiProperty({ enum: ExamOverviewStatusFilter })
  status: ExamOverviewStatusFilter;

  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  readyExams: number;

  @ApiProperty()
  readinessRate: number;

  @ApiProperty()
  examsWithResults: number;

  @ApiProperty()
  resultCoverageRate: number;
}

export class SubjectExamBreakdownEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional({ nullable: true })
  subjectNameAr?: string | null;

  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  upcomingExams: number;

  @ApiProperty()
  completedExams: number;

  @ApiProperty()
  readinessRate: number;

  @ApiProperty()
  resultCoverageRate: number;
}

export class ClassExamBreakdownEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  totalExams: number;

  @ApiProperty()
  upcomingExams: number;

  @ApiProperty()
  completedExams: number;

  @ApiProperty()
  readinessRate: number;

  @ApiProperty()
  resultCoverageRate: number;
}

export class SchoolExamOverviewBreakdownEntity {
  @ApiProperty({ type: () => [ExamTypeBreakdownEntity] })
  byType: ExamTypeBreakdownEntity[];

  @ApiProperty({ type: () => [ExamStatusBreakdownEntity] })
  byStatus: ExamStatusBreakdownEntity[];

  @ApiProperty({ type: () => [SubjectExamBreakdownEntity] })
  bySubject: SubjectExamBreakdownEntity[];

  @ApiProperty({ type: () => [ClassExamBreakdownEntity] })
  byClass: ClassExamBreakdownEntity[];
}

export class SchoolExamOverviewResponseEntity {
  @ApiProperty({ type: () => ExamReportMetadataEntity })
  metadata: ExamReportMetadataEntity;

  @ApiProperty({ type: () => SchoolExamOverviewSummaryEntity })
  summary: SchoolExamOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [ExamReportAlertEntity] })
  alerts?: ExamReportAlertEntity[];
}

export class SchoolExamOverviewTrendResponseEntity extends SchoolExamOverviewResponseEntity {
  @ApiProperty({ type: () => [SchoolExamOverviewTrendPointEntity] })
  trend: SchoolExamOverviewTrendPointEntity[];
}

export class SchoolExamOverviewBreakdownResponseEntity extends SchoolExamOverviewResponseEntity {
  @ApiProperty({ type: () => SchoolExamOverviewBreakdownEntity })
  breakdown: SchoolExamOverviewBreakdownEntity;
}
