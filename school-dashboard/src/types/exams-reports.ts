export type ExamOverviewTimeGrain = 'day' | 'week' | 'month';
export type ExamOverviewStatus = 'UPCOMING' | 'COMPLETED';
export type ExamReportAlertLevel = 'info' | 'warning' | 'critical';
export type ExamReportScope = 'school';
export type ExamTypeValue = 'CheckTest' | 'MidTerm' | 'Final' | 'Quiz';
export type ExamPerformanceSortBy =
  | 'passRate'
  | 'averageScore'
  | 'resultCompletenessRate'
  | 'totalResults'
  | 'totalExams';
export type ExamPerformanceSortOrder = 'asc' | 'desc';
export type StudentExamHistorySortBy = 'examDate' | 'score' | 'status' | 'examType';
export type StudentExamHistorySortOrder = 'asc' | 'desc';

export interface ExamOverviewQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  classId?: string;
  gradeLevelId?: string;
  subjectId?: string;
  examType?: ExamTypeValue;
  status?: ExamOverviewStatus;
  timeGrain?: ExamOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
}

export interface ExamPerformanceQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  classId?: string;
  gradeLevelId?: string;
  subjectId?: string;
  examType?: ExamTypeValue;
  status?: ExamOverviewStatus;
  sortBy?: ExamPerformanceSortBy;
  sortOrder?: ExamPerformanceSortOrder;
  page?: number;
  limit?: number;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
}

export interface StudentExamReportQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  subjectId?: string;
  examType?: ExamTypeValue;
  status?: ExamOverviewStatus;
  timeGrain?: ExamOverviewTimeGrain;
  threshold?: number;
  sortBy?: StudentExamHistorySortBy;
  sortOrder?: StudentExamHistorySortOrder;
  page?: number;
  limit?: number;
  dateFrom: string;
  dateTo: string;
}

export interface ExamReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: ExamReportScope;
  timeGrain: ExamOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface ExamReportAlert {
  level: ExamReportAlertLevel;
  code: string;
  message: string;
}

export interface SchoolExamOverviewSummary {
  schoolId: string;
  schoolName: string;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  readyExams: number;
  missingRoomExams: number;
  readinessRate: number;
  examsWithResults: number;
  completedExamsWithResults: number;
  resultCoverageRate: number;
  totalSubjects: number;
  totalClasses: number;
}

export interface SchoolExamOverviewTrendPoint {
  bucketKey: string;
  label: string;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  readyExams: number;
  examsWithResults: number;
  resultCoverageRate: number;
}

export interface ExamTypeBreakdown {
  examType: ExamTypeValue;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  readyExams: number;
  readinessRate: number;
  examsWithResults: number;
  resultCoverageRate: number;
}

export interface ExamStatusBreakdown {
  status: ExamOverviewStatus;
  totalExams: number;
  readyExams: number;
  readinessRate: number;
  examsWithResults: number;
  resultCoverageRate: number;
}

export interface SubjectExamBreakdown {
  subjectId: string;
  subjectName: string;
  subjectNameAr?: string | null;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  readinessRate: number;
  resultCoverageRate: number;
}

export interface ClassExamBreakdown {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  readinessRate: number;
  resultCoverageRate: number;
}

export interface SchoolExamOverviewBreakdown {
  byType: ExamTypeBreakdown[];
  byStatus: ExamStatusBreakdown[];
  bySubject: SubjectExamBreakdown[];
  byClass: ClassExamBreakdown[];
}

export interface SchoolExamOverviewResponse {
  metadata: ExamReportMetadata;
  summary: SchoolExamOverviewSummary;
  alerts?: ExamReportAlert[];
}

export interface SchoolExamOverviewTrendResponse extends SchoolExamOverviewResponse {
  trend: SchoolExamOverviewTrendPoint[];
}

export interface SchoolExamOverviewBreakdownResponse extends SchoolExamOverviewResponse {
  breakdown: SchoolExamOverviewBreakdown;
}

export interface ExamPerformanceSummary {
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  totalResults: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  averageScore: number;
  resultCompletenessRate: number;
}

export interface ExamPerformancePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: string;
  sortOrder: ExamPerformanceSortOrder;
}

export interface ExamPerformanceStatusBreakdown {
  status: ExamOverviewStatus;
  totalExams: number;
}

export interface ExamPerformanceTypeBreakdown {
  examType: ExamTypeValue;
  totalExams: number;
}

export interface ClassExamPerformanceRow {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  metrics: ExamPerformanceSummary;
}

export interface SubjectExamPerformanceRow {
  subjectId: string;
  subjectName: string;
  subjectNameAr?: string | null;
  metrics: ExamPerformanceSummary;
}

export interface ClassExamPerformanceSummaryResponse {
  metadata: ExamReportMetadata;
  summary: ExamPerformanceSummary;
  rows: ClassExamPerformanceRow[];
  byStatus: ExamPerformanceStatusBreakdown[];
  byType: ExamPerformanceTypeBreakdown[];
  pagination: ExamPerformancePagination;
  alerts?: ExamReportAlert[];
}

export interface SubjectExamPerformanceSummaryResponse {
  metadata: ExamReportMetadata;
  summary: ExamPerformanceSummary;
  rows: SubjectExamPerformanceRow[];
  byStatus: ExamPerformanceStatusBreakdown[];
  byType: ExamPerformanceTypeBreakdown[];
  pagination: ExamPerformancePagination;
  alerts?: ExamReportAlert[];
}

export interface StudentExamSummary {
  studentId: string;
  studentName: string;
  studentCode: string;
  studentNameAr?: string | null;
  classId?: string | null;
  className?: string | null;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  totalResults: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  averageScore: number;
  resultCompletenessRate: number;
}

export interface StudentExamTrendPoint {
  bucketKey: string;
  label: string;
  totalExams: number;
  upcomingExams: number;
  completedExams: number;
  totalResults: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  averageScore: number;
}

export interface StudentExamHistoryRow {
  examId: string;
  examName: string;
  examNameAr?: string | null;
  examDate: string;
  examType: ExamTypeValue;
  status: ExamOverviewStatus;
  subjectId?: string | null;
  subjectName?: string | null;
  classId?: string | null;
  className?: string | null;
  score?: number | null;
  maxScore?: number | null;
  passingMarks: number;
  hasResult: boolean;
  isPass?: boolean | null;
}

export interface StudentExamSummaryResponse {
  metadata: ExamReportMetadata;
  summary: StudentExamSummary;
  alerts?: ExamReportAlert[];
}

export interface StudentExamTrendResponse extends StudentExamSummaryResponse {
  trend: StudentExamTrendPoint[];
}

export interface StudentExamHistoryResponse extends StudentExamSummaryResponse {
  rows: StudentExamHistoryRow[];
  pagination: ExamPerformancePagination;
}
