export type HomeworkOverviewTimeGrain = 'day' | 'week' | 'month';
export type HomeworkOverviewStatus = 'active' | 'overdue' | 'closed';
export type HomeworkReportAlertLevel = 'info' | 'warning' | 'critical';
export type HomeworkReportScope = 'school';
export type HomeworkAssignmentsSortBy =
  | 'dueDate'
  | 'createdAt'
  | 'title'
  | 'completionRate'
  | 'gradingRate'
  | 'submittedCount'
  | 'pendingSubmissionCount'
  | 'pendingGradingCount'
  | 'lateSubmissions';
export type HomeworkAssignmentsSortOrder = 'asc' | 'desc';

export interface HomeworkOverviewQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  status?: HomeworkOverviewStatus;
  timeGrain?: HomeworkOverviewTimeGrain;
  sortBy?: HomeworkAssignmentsSortBy;
  sortOrder?: HomeworkAssignmentsSortOrder;
  page?: number;
  limit?: number;
  dateFrom: string;
  dateTo: string;
}

export interface HomeworkReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: HomeworkReportScope;
  timeGrain: HomeworkOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface HomeworkReportAlert {
  level: HomeworkReportAlertLevel;
  code: string;
  message: string;
}

export interface HomeworkOverviewSummary {
  totalHomework: number;
  activeHomework: number;
  overdueHomework: number;
  closedHomework: number;
  totalAssigned: number;
  totalSubmitted: number;
  submissionCompletionRate: number;
  gradedSubmissions: number;
  pendingGrading: number;
  gradingProgressRate: number;
  lateSubmissions: number;
  lateSubmissionRate: number;
}

export interface HomeworkOverviewTrendPoint {
  bucketKey: string;
  label: string;
  totalHomework: number;
  totalAssigned: number;
  totalSubmitted: number;
  submissionCompletionRate: number;
  gradedSubmissions: number;
  pendingGrading: number;
  gradingProgressRate: number;
  lateSubmissions: number;
}

export interface HomeworkOverviewClassBreakdown {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  totalHomework: number;
  totalAssigned: number;
  totalSubmitted: number;
  submissionCompletionRate: number;
  gradedSubmissions: number;
  pendingGrading: number;
  gradingProgressRate: number;
  lateSubmissions: number;
}

export interface HomeworkOverviewSubjectBreakdown {
  subjectId: string;
  subjectName: string;
  subjectNameAr?: string | null;
  totalHomework: number;
  totalAssigned: number;
  totalSubmitted: number;
  submissionCompletionRate: number;
  gradedSubmissions: number;
  pendingGrading: number;
  gradingProgressRate: number;
  lateSubmissions: number;
}

export interface HomeworkOverviewBreakdown {
  byClass: HomeworkOverviewClassBreakdown[];
  bySubject: HomeworkOverviewSubjectBreakdown[];
}

export interface HomeworkOverviewAssignmentRow {
  homeworkId: string;
  title: string;
  titleAr?: string | null;
  dueDate: string;
  createdAt: string;
  status: HomeworkOverviewStatus;
  classId?: string | null;
  className?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  assignedCount: number;
  submittedCount: number;
  pendingSubmissionCount: number;
  completionRate: number;
  gradedCount: number;
  pendingGradingCount: number;
  gradingRate: number;
  lateSubmissions: number;
}

export interface HomeworkOverviewAssignmentsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: HomeworkAssignmentsSortBy;
  sortOrder: HomeworkAssignmentsSortOrder;
}

export interface HomeworkOverviewResponse {
  metadata: HomeworkReportMetadata;
  summary: HomeworkOverviewSummary;
  alerts?: HomeworkReportAlert[];
}

export interface HomeworkOverviewTrendResponse extends HomeworkOverviewResponse {
  trend: HomeworkOverviewTrendPoint[];
}

export interface HomeworkOverviewBreakdownResponse extends HomeworkOverviewResponse {
  breakdown: HomeworkOverviewBreakdown;
}

export interface HomeworkOverviewAssignmentsResponse extends HomeworkOverviewResponse {
  rows: HomeworkOverviewAssignmentRow[];
  pagination: HomeworkOverviewAssignmentsPagination;
}

export interface HomeworkOperationalPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HomeworkGradingBacklogSummary {
  totalAssignmentsWithPendingGrading: number;
  totalPendingGradingSubmissions: number;
  highBacklogAssignments: number;
}

export interface HomeworkGradingBacklogRow {
  homeworkId: string;
  title: string;
  titleAr?: string | null;
  dueDate: string;
  className?: string | null;
  subjectName?: string | null;
  teacherName?: string | null;
  submittedCount: number;
  gradedCount: number;
  pendingGradingCount: number;
  oldestUngradedSubmissionAt: string;
  daysPending: number;
}

export interface HomeworkGradingBacklogResponse {
  metadata: HomeworkReportMetadata;
  summary: HomeworkGradingBacklogSummary;
  rows: HomeworkGradingBacklogRow[];
  pagination: HomeworkOperationalPagination;
  alerts?: HomeworkReportAlert[];
}

export interface HomeworkAssignmentBacklogSummary {
  totalAssignmentsWithBacklog: number;
  totalPendingSubmissions: number;
  lowCompletionAssignments: number;
}

export interface HomeworkAssignmentBacklogRow {
  homeworkId: string;
  title: string;
  dueDate: string;
  className?: string | null;
  subjectName?: string | null;
  teacherName?: string | null;
  assignedCount: number;
  submittedCount: number;
  pendingSubmissionCount: number;
  completionRate: number;
  lateSubmissions: number;
}

export interface HomeworkAssignmentBacklogResponse {
  metadata: HomeworkReportMetadata;
  summary: HomeworkAssignmentBacklogSummary;
  rows: HomeworkAssignmentBacklogRow[];
  pagination: HomeworkOperationalPagination;
  alerts?: HomeworkReportAlert[];
}

export interface HomeworkTeacherDrilldownSummary {
  totalTeachers: number;
  totalHomework: number;
  totalPendingSubmissions: number;
  totalPendingGrading: number;
}

export interface HomeworkTeacherDrilldownRow {
  teacherId: string;
  teacherName: string;
  totalHomework: number;
  totalAssigned: number;
  totalSubmitted: number;
  submissionCompletionRate: number;
  pendingSubmissionCount: number;
  gradedCount: number;
  pendingGradingCount: number;
  gradingProgressRate: number;
  lateSubmissions: number;
}

export interface HomeworkTeacherDrilldownResponse {
  metadata: HomeworkReportMetadata;
  summary: HomeworkTeacherDrilldownSummary;
  rows: HomeworkTeacherDrilldownRow[];
  pagination: HomeworkOperationalPagination;
  alerts?: HomeworkReportAlert[];
}

export type HomeworkStudentRiskLevel = 'high' | 'medium' | 'low';

export interface HomeworkStudentSummaryRow {
  studentId: string;
  studentName: string;
  studentCode: string;
  studentNameAr?: string | null;
  className?: string | null;
  assignedCount: number;
  submittedCount: number;
  missingCount: number;
  completionRate: number;
  gradedCount: number;
  pendingGradingCount: number;
  lateSubmissions: number;
  riskLevel: HomeworkStudentRiskLevel;
}

export interface HomeworkStudentSummaryResponse extends HomeworkOverviewResponse {
  rows: HomeworkStudentSummaryRow[];
  pagination: HomeworkOperationalPagination;
}

export type HomeworkStudentSubmissionStatus = 'missing' | 'submitted' | 'late' | 'graded';

export interface HomeworkStudentDetailAssignmentRow {
  homeworkId: string;
  title: string;
  dueDate: string;
  subjectName?: string | null;
  teacherName?: string | null;
  submissionStatus: HomeworkStudentSubmissionStatus;
  submittedAt?: string | null;
  gradedAt?: string | null;
}

export interface HomeworkStudentDetailResponse {
  metadata: HomeworkReportMetadata;
  summary: HomeworkStudentSummaryRow;
  rows: HomeworkStudentDetailAssignmentRow[];
  pagination: HomeworkOperationalPagination;
  alerts?: HomeworkReportAlert[];
}

export interface HomeworkRiskFollowUpRow {
  studentId: string;
  studentName: string;
  studentCode: string;
  studentNameAr?: string | null;
  className?: string | null;
  missingCount: number;
  lateSubmissions: number;
  completionRate: number;
  riskLevel: HomeworkStudentRiskLevel;
  riskReasons: string[];
}

export interface HomeworkRiskFollowUpResponse extends HomeworkOverviewResponse {
  rows: HomeworkRiskFollowUpRow[];
  pagination: HomeworkOperationalPagination;
}
