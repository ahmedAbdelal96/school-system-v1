import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HomeworkAssignmentsSortBy,
  HomeworkAssignmentsSortOrder,
  HomeworkOverviewStatusFilter,
  HomeworkOverviewTimeGrain,
} from '../dto';

export class HomeworkReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: 'school';

  @ApiProperty({ enum: HomeworkOverviewTimeGrain })
  timeGrain: HomeworkOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class HomeworkReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: 'info' | 'warning' | 'critical';

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class HomeworkOverviewSummaryEntity {
  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  activeHomework: number;

  @ApiProperty()
  overdueHomework: number;

  @ApiProperty()
  closedHomework: number;

  @ApiProperty()
  totalAssigned: number;

  @ApiProperty()
  totalSubmitted: number;

  @ApiProperty()
  submissionCompletionRate: number;

  @ApiProperty()
  gradedSubmissions: number;

  @ApiProperty()
  pendingGrading: number;

  @ApiProperty()
  gradingProgressRate: number;

  @ApiProperty()
  lateSubmissions: number;

  @ApiProperty()
  lateSubmissionRate: number;
}

export class HomeworkOverviewTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  totalAssigned: number;

  @ApiProperty()
  totalSubmitted: number;

  @ApiProperty()
  submissionCompletionRate: number;

  @ApiProperty()
  gradedSubmissions: number;

  @ApiProperty()
  pendingGrading: number;

  @ApiProperty()
  gradingProgressRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkOverviewClassBreakdownEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  totalAssigned: number;

  @ApiProperty()
  totalSubmitted: number;

  @ApiProperty()
  submissionCompletionRate: number;

  @ApiProperty()
  gradedSubmissions: number;

  @ApiProperty()
  pendingGrading: number;

  @ApiProperty()
  gradingProgressRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkOverviewSubjectBreakdownEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional({ nullable: true })
  subjectNameAr?: string | null;

  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  totalAssigned: number;

  @ApiProperty()
  totalSubmitted: number;

  @ApiProperty()
  submissionCompletionRate: number;

  @ApiProperty()
  gradedSubmissions: number;

  @ApiProperty()
  pendingGrading: number;

  @ApiProperty()
  gradingProgressRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkOverviewBreakdownEntity {
  @ApiProperty({ type: () => [HomeworkOverviewClassBreakdownEntity] })
  byClass: HomeworkOverviewClassBreakdownEntity[];

  @ApiProperty({ type: () => [HomeworkOverviewSubjectBreakdownEntity] })
  bySubject: HomeworkOverviewSubjectBreakdownEntity[];
}

export class HomeworkOverviewAssignmentRowEntity {
  @ApiProperty()
  homeworkId: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  titleAr?: string | null;

  @ApiProperty()
  dueDate: string;

  @ApiProperty()
  createdAt: string;

  @ApiProperty({ enum: HomeworkOverviewStatusFilter })
  status: HomeworkOverviewStatusFilter;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiProperty()
  assignedCount: number;

  @ApiProperty()
  submittedCount: number;

  @ApiProperty()
  pendingSubmissionCount: number;

  @ApiProperty()
  completionRate: number;

  @ApiProperty()
  gradedCount: number;

  @ApiProperty()
  pendingGradingCount: number;

  @ApiProperty()
  gradingRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkOverviewAssignmentsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: HomeworkAssignmentsSortBy })
  sortBy: HomeworkAssignmentsSortBy;

  @ApiProperty({ enum: HomeworkAssignmentsSortOrder })
  sortOrder: HomeworkAssignmentsSortOrder;
}

export class HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => HomeworkReportMetadataEntity })
  metadata: HomeworkReportMetadataEntity;

  @ApiProperty({ type: () => HomeworkOverviewSummaryEntity })
  summary: HomeworkOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [HomeworkReportAlertEntity] })
  alerts?: HomeworkReportAlertEntity[];
}

export class HomeworkOverviewTrendResponseEntity extends HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => [HomeworkOverviewTrendPointEntity] })
  trend: HomeworkOverviewTrendPointEntity[];
}

export class HomeworkOverviewBreakdownResponseEntity extends HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => HomeworkOverviewBreakdownEntity })
  breakdown: HomeworkOverviewBreakdownEntity;
}

export class HomeworkOverviewAssignmentsResponseEntity extends HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => [HomeworkOverviewAssignmentRowEntity] })
  rows: HomeworkOverviewAssignmentRowEntity[];

  @ApiProperty({ type: () => HomeworkOverviewAssignmentsPaginationEntity })
  pagination: HomeworkOverviewAssignmentsPaginationEntity;
}

export class HomeworkGradingBacklogSummaryEntity {
  @ApiProperty()
  totalAssignmentsWithPendingGrading: number;

  @ApiProperty()
  totalPendingGradingSubmissions: number;

  @ApiProperty()
  highBacklogAssignments: number;
}

export class HomeworkGradingBacklogRowEntity {
  @ApiProperty()
  homeworkId: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  titleAr?: string | null;

  @ApiProperty()
  dueDate: string;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiProperty()
  submittedCount: number;

  @ApiProperty()
  gradedCount: number;

  @ApiProperty()
  pendingGradingCount: number;

  @ApiProperty()
  oldestUngradedSubmissionAt: string;

  @ApiProperty()
  daysPending: number;
}

export class HomeworkAssignmentBacklogSummaryEntity {
  @ApiProperty()
  totalAssignmentsWithBacklog: number;

  @ApiProperty()
  totalPendingSubmissions: number;

  @ApiProperty()
  lowCompletionAssignments: number;
}

export class HomeworkAssignmentBacklogRowEntity {
  @ApiProperty()
  homeworkId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  dueDate: string;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiProperty()
  assignedCount: number;

  @ApiProperty()
  submittedCount: number;

  @ApiProperty()
  pendingSubmissionCount: number;

  @ApiProperty()
  completionRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkTeacherDrilldownSummaryEntity {
  @ApiProperty()
  totalTeachers: number;

  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  totalPendingSubmissions: number;

  @ApiProperty()
  totalPendingGrading: number;
}

export class HomeworkTeacherDrilldownRowEntity {
  @ApiProperty()
  teacherId: string;

  @ApiProperty()
  teacherName: string;

  @ApiProperty()
  totalHomework: number;

  @ApiProperty()
  totalAssigned: number;

  @ApiProperty()
  totalSubmitted: number;

  @ApiProperty()
  submissionCompletionRate: number;

  @ApiProperty()
  pendingSubmissionCount: number;

  @ApiProperty()
  gradedCount: number;

  @ApiProperty()
  pendingGradingCount: number;

  @ApiProperty()
  gradingProgressRate: number;

  @ApiProperty()
  lateSubmissions: number;
}

export class HomeworkStudentSummaryEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiProperty()
  studentCode: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty()
  assignedCount: number;

  @ApiProperty()
  submittedCount: number;

  @ApiProperty()
  missingCount: number;

  @ApiProperty()
  completionRate: number;

  @ApiProperty()
  gradedCount: number;

  @ApiProperty()
  pendingGradingCount: number;

  @ApiProperty()
  lateSubmissions: number;

  @ApiProperty({ enum: ['high', 'medium', 'low'] })
  riskLevel: 'high' | 'medium' | 'low';
}

export class HomeworkStudentDetailAssignmentEntity {
  @ApiProperty()
  homeworkId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  dueDate: string;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiProperty({ enum: ['missing', 'submitted', 'late', 'graded'] })
  submissionStatus: 'missing' | 'submitted' | 'late' | 'graded';

  @ApiPropertyOptional({ nullable: true })
  submittedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradedAt?: string | null;
}

export class HomeworkRiskFollowUpRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiProperty()
  studentCode: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty()
  missingCount: number;

  @ApiProperty()
  lateSubmissions: number;

  @ApiProperty()
  completionRate: number;

  @ApiProperty({ enum: ['high', 'medium', 'low'] })
  riskLevel: 'high' | 'medium' | 'low';

  @ApiProperty({ type: [String] })
  riskReasons: string[];
}

export class HomeworkOperationalPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class HomeworkGradingBacklogResponseEntity {
  @ApiProperty({ type: () => HomeworkReportMetadataEntity })
  metadata: HomeworkReportMetadataEntity;

  @ApiProperty({ type: () => HomeworkGradingBacklogSummaryEntity })
  summary: HomeworkGradingBacklogSummaryEntity;

  @ApiProperty({ type: () => [HomeworkGradingBacklogRowEntity] })
  rows: HomeworkGradingBacklogRowEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [HomeworkReportAlertEntity] })
  alerts?: HomeworkReportAlertEntity[];
}

export class HomeworkAssignmentBacklogResponseEntity {
  @ApiProperty({ type: () => HomeworkReportMetadataEntity })
  metadata: HomeworkReportMetadataEntity;

  @ApiProperty({ type: () => HomeworkAssignmentBacklogSummaryEntity })
  summary: HomeworkAssignmentBacklogSummaryEntity;

  @ApiProperty({ type: () => [HomeworkAssignmentBacklogRowEntity] })
  rows: HomeworkAssignmentBacklogRowEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [HomeworkReportAlertEntity] })
  alerts?: HomeworkReportAlertEntity[];
}

export class HomeworkTeacherDrilldownResponseEntity {
  @ApiProperty({ type: () => HomeworkReportMetadataEntity })
  metadata: HomeworkReportMetadataEntity;

  @ApiProperty({ type: () => HomeworkTeacherDrilldownSummaryEntity })
  summary: HomeworkTeacherDrilldownSummaryEntity;

  @ApiProperty({ type: () => [HomeworkTeacherDrilldownRowEntity] })
  rows: HomeworkTeacherDrilldownRowEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [HomeworkReportAlertEntity] })
  alerts?: HomeworkReportAlertEntity[];
}

export class HomeworkStudentSummaryResponseEntity extends HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => [HomeworkStudentSummaryEntity] })
  rows: HomeworkStudentSummaryEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;
}

export class HomeworkStudentDetailResponseEntity {
  @ApiProperty({ type: () => HomeworkReportMetadataEntity })
  metadata: HomeworkReportMetadataEntity;

  @ApiProperty({ type: () => HomeworkStudentSummaryEntity })
  summary: HomeworkStudentSummaryEntity;

  @ApiProperty({ type: () => [HomeworkStudentDetailAssignmentEntity] })
  rows: HomeworkStudentDetailAssignmentEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [HomeworkReportAlertEntity] })
  alerts?: HomeworkReportAlertEntity[];
}

export class HomeworkRiskFollowUpResponseEntity extends HomeworkOverviewResponseEntity {
  @ApiProperty({ type: () => [HomeworkRiskFollowUpRowEntity] })
  rows: HomeworkRiskFollowUpRowEntity[];

  @ApiProperty({ type: () => HomeworkOperationalPaginationEntity })
  pagination: HomeworkOperationalPaginationEntity;
}
