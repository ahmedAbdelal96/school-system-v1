export type AcademicOperationsOverviewTimeGrain = 'day' | 'week' | 'month';
export type AcademicOperationsDetailsSortBy =
  | 'gapType'
  | 'entityName'
  | 'severity'
  | 'gradeLevelName';
export type AcademicOperationsDetailsSortOrder = 'asc' | 'desc';
export type AcademicOperationsReportAlertLevel = 'info' | 'warning' | 'critical';
export type AcademicOperationsReportScope = 'school';
export type OperationalGapType =
  | 'CLASS_WITHOUT_SUBJECTS'
  | 'CLASS_WITHOUT_TIMETABLE'
  | 'SUBJECT_WITHOUT_TEACHER_ALLOCATION';

export interface AcademicOperationsOverviewQueryDto {
  schoolId?: string;
  dateFrom: string;
  dateTo: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  status?: string;
  timeGrain?: AcademicOperationsOverviewTimeGrain;
  page?: number;
  limit?: number;
  sortBy?: AcademicOperationsDetailsSortBy;
  sortOrder?: AcademicOperationsDetailsSortOrder;
}

export interface AcademicOperationsReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: AcademicOperationsReportScope;
  timeGrain: AcademicOperationsOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface AcademicOperationsReportAlert {
  level: AcademicOperationsReportAlertLevel;
  code: string;
  message: string;
}

export interface AcademicOperationsOverviewSummary {
  totalClasses: number;
  totalSubjects: number;
  totalTeachers: number;
  totalClassSubjectLinks: number;
  totalTeacherSubjectLinks: number;
  totalTimetableSlots: number;
  activeTimetableSlots: number;
  classesWithSubjectMap: number;
  classesWithoutSubjectMap: number;
  classesWithTimetable: number;
  classesWithoutTimetable: number;
  subjectsWithTeacherAllocation: number;
  subjectsWithoutTeacherAllocation: number;
  classSubjectCompletenessRate: number;
  timetableCoverageRate: number;
  teacherSubjectCoverageRate: number;
  readinessScore: number;
  totalOperationalGaps: number;
}

export interface AcademicOperationsTrendPoint {
  bucketKey: string;
  label: string;
  timetableSlotsCreated: number;
  classSubjectLinksCreated: number;
  teacherSubjectLinksCreated: number;
}

export interface AcademicOperationsClassBreakdown {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  subjectLinks: number;
  timetableSlots: number;
  readiness: 'ready' | 'warning' | 'critical';
}

export interface AcademicOperationsSubjectBreakdown {
  subjectId: string;
  subjectName: string;
  subjectNameAr?: string | null;
  classLinks: number;
  teacherAllocations: number;
  timetableSlots: number;
  readiness: 'ready' | 'warning' | 'critical';
}

export interface AcademicOperationsOverviewBreakdown {
  byClass: AcademicOperationsClassBreakdown[];
  bySubject: AcademicOperationsSubjectBreakdown[];
}

export interface AcademicOperationsGapRow {
  gapType: OperationalGapType;
  severity: 'warning' | 'critical';
  entityId: string;
  entityName: string;
  gradeLevelName?: string | null;
  classId?: string | null;
  subjectId?: string | null;
  gapValue: number;
  message: string;
}

export interface AcademicOperationsDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: AcademicOperationsDetailsSortBy;
  sortOrder: AcademicOperationsDetailsSortOrder;
}

export interface AcademicOperationsOverviewResponse {
  metadata: AcademicOperationsReportMetadata;
  summary: AcademicOperationsOverviewSummary;
  alerts?: AcademicOperationsReportAlert[];
}

export interface AcademicOperationsOverviewTrendResponse
  extends AcademicOperationsOverviewResponse {
  trend: AcademicOperationsTrendPoint[];
}

export interface AcademicOperationsOverviewBreakdownResponse
  extends AcademicOperationsOverviewResponse {
  breakdown: AcademicOperationsOverviewBreakdown;
}

export interface AcademicOperationsOverviewDetailsResponse
  extends AcademicOperationsOverviewResponse {
  rows: AcademicOperationsGapRow[];
  pagination: AcademicOperationsDetailsPagination;
}
