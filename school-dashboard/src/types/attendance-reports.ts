export type AttendanceOverviewContextType = 'DAILY_MOVEMENT' | 'CLASS_SESSION';
export type AttendanceOverviewTimeGrain = 'day' | 'week' | 'month';
export type AttendanceAlertLevel = 'info' | 'warning' | 'critical';
export type AttendanceReportScope = 'school' | 'class' | 'student';
export type AttendanceSortOrder = 'asc' | 'desc';
export type ClassAttendanceStudentSortBy =
  | 'attendanceRate'
  | 'studentName'
  | 'absentCount'
  | 'lateCount'
  | 'totalRecords'
  | 'lastAttendanceDate';
export type StudentAttendanceHistorySortBy = 'recordDate' | 'status' | 'contextType';
export type AttendanceStatusFilter = 'Present' | 'Absent' | 'Late' | 'Excused';
export type AttendanceRiskListSortBy =
  | 'studentName'
  | 'attendanceRate'
  | 'absentCount'
  | 'lateCount'
  | 'consecutiveAbsenceCount'
  | 'lastAttendanceDate';
export type AttendanceRiskListKey =
  | 'chronicAbsence'
  | 'frequentLate'
  | 'lowAttendance'
  | 'absenteeismAlerts';
export type AttendanceRiskSeverity = 'warning' | 'critical';
export type DailyMovementExceptionType =
  | 'LATE_ARRIVAL'
  | 'MISSING_CHECKOUT'
  | 'INCOMPLETE_MOVEMENT'
  | 'CHECKOUT_WITHOUT_CHECKIN'
  | 'DUPLICATE_CHECKIN'
  | 'DUPLICATE_CHECKOUT';
export type DailyMovementExceptionSortBy =
  | 'eventDate'
  | 'studentName'
  | 'latestEventTime'
  | 'checkInTime'
  | 'checkOutTime';
export type DailyMovementExceptionSeverity = 'warning' | 'critical';
export type AttendanceLocationType =
  | 'Bus'
  | 'SchoolGate'
  | 'Building'
  | 'Class'
  | 'Cafeteria'
  | 'Library'
  | 'Playground'
  | 'Other';

export interface AttendanceOverviewQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  studentId?: string;
  timetableId?: string;
  contextType?: AttendanceOverviewContextType;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
}

export interface ClassAttendanceSummaryQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  subjectId?: string;
  teacherId?: string;
  timetableId?: string;
  contextType?: AttendanceOverviewContextType;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
}

export interface ClassAttendanceStudentsQueryDto extends ClassAttendanceSummaryQueryDto {
  attendanceStatus?: AttendanceStatusFilter;
  page?: number;
  limit?: number;
  sortBy?: ClassAttendanceStudentSortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface StudentAttendanceSummaryQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  timetableId?: string;
  contextType?: AttendanceOverviewContextType;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
}

export interface StudentAttendanceHistoryQueryDto extends StudentAttendanceSummaryQueryDto {
  attendanceStatus?: AttendanceStatusFilter;
  page?: number;
  limit?: number;
  sortBy?: StudentAttendanceHistorySortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface AttendanceRiskListQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  timetableId?: string;
  contextType?: AttendanceOverviewContextType;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  absentThreshold?: number;
  lateThreshold?: number;
  consecutiveAbsenceThreshold?: number;
  dateFrom: string;
  dateTo: string;
  page?: number;
  limit?: number;
  sortBy?: AttendanceRiskListSortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface DailyMovementReportQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  studentId?: string;
  locationType?: AttendanceLocationType;
  exceptionType?: DailyMovementExceptionType;
  movementStatus?: AttendanceStatusFilter;
  dateFrom: string;
  dateTo: string;
  page?: number;
  limit?: number;
  sortBy?: DailyMovementExceptionSortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface AttendanceReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: AttendanceReportScope;
  timeGrain: AttendanceOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface AttendanceReportAlert {
  level: AttendanceAlertLevel;
  code: string;
  message: string;
}

export interface SchoolAttendanceOverviewSummary {
  schoolId: string;
  schoolName: string;
  totalStudents: number;
  totalClasses: number;
  totalRecords: number;
  overallAttendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  selectedContextType?: AttendanceOverviewContextType | null;
  dailyMovementRate: number;
  classSessionRate: number;
}

export interface ClassAttendanceSummary {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  totalStudents: number;
  totalRecords: number;
  overallAttendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  underThresholdStudents: number;
  selectedContextType?: AttendanceOverviewContextType | null;
}

export interface SchoolAttendanceTrendPoint {
  bucketKey: string;
  label: string;
  totalRecords: number;
  attendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
}

export interface ContextTypeBreakdown {
  contextType: AttendanceOverviewContextType;
  totalRecords: number;
  attendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
}

export interface GradeLevelBreakdown {
  gradeLevelId: string;
  gradeLevelName: string;
  stage?: string | null;
  totalStudents: number;
  totalRecords: number;
  attendanceRate: number;
  absentCount: number;
  lateCount: number;
}

export interface ClassBreakdown {
  classId: string;
  className: string;
  gradeLevelName?: string | null;
  totalStudents: number;
  totalRecords: number;
  attendanceRate: number;
  absentCount: number;
  lateCount: number;
}

export interface ClassAttendanceStudentRow {
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  totalRecords: number;
  attendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  lastAttendanceDate?: string | null;
  isUnderThreshold: boolean;
}

export interface StudentAttendanceSummary {
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  classId?: string | null;
  className?: string | null;
  gradeLevelId?: string | null;
  gradeLevelName?: string | null;
  totalRecords: number;
  overallAttendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  lastAttendanceDate?: string | null;
  isUnderThreshold: boolean;
  selectedContextType?: AttendanceOverviewContextType | null;
}

export interface StudentAttendanceHistoryRow {
  attendanceId: string;
  recordDate: string;
  contextType: AttendanceOverviewContextType;
  status?: AttendanceStatusFilter | null;
  className?: string | null;
  subjectName?: string | null;
  teacherName?: string | null;
  timetableId?: string | null;
}

export interface AttendanceRowsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: string;
  sortOrder: AttendanceSortOrder;
}

export interface AttendanceRiskListSummary {
  listKey: AttendanceRiskListKey;
  totalMatched: number;
  threshold: number;
  absentThreshold: number;
  lateThreshold: number;
  consecutiveAbsenceThreshold: number;
}

export interface AttendanceRiskRow {
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  classId?: string | null;
  className?: string | null;
  gradeLevelId?: string | null;
  gradeLevelName?: string | null;
  totalRecords: number;
  attendanceRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  consecutiveAbsenceCount: number;
  lastAttendanceDate?: string | null;
  reason: string;
  severity: AttendanceRiskSeverity;
}

export interface DailyMovementSummary {
  totalCheckIns: number;
  totalCheckOuts: number;
  uniqueStudents: number;
  lateArrivals: number;
  missingCheckouts: number;
  incompleteMovements: number;
  activeExceptions: number;
}

export interface DailyMovementLateArrivalRow {
  attendanceId: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  className?: string | null;
  gradeLevelName?: string | null;
  checkInTime: string;
  lateByMinutes: number;
  locationType?: AttendanceLocationType | null;
  locationName?: string | null;
}

export interface DailyMovementMissingCheckoutRow {
  attendanceId: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  className?: string | null;
  gradeLevelName?: string | null;
  checkInTime: string;
  minutesOpen: number;
  locationType?: AttendanceLocationType | null;
  locationName?: string | null;
}

export interface DailyMovementExceptionRow {
  sessionId: string;
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  classId?: string | null;
  className?: string | null;
  gradeLevelId?: string | null;
  gradeLevelName?: string | null;
  eventDate: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  latestEventTime?: string | null;
  status?: AttendanceStatusFilter | null;
  locationType?: AttendanceLocationType | null;
  locationName?: string | null;
  method?: 'NFC' | 'QR' | 'Manual' | 'Biometric' | null;
  exceptionType: DailyMovementExceptionType;
  severity: DailyMovementExceptionSeverity;
  reason: string;
}

export interface SchoolAttendanceOverviewBreakdown {
  byContextType: ContextTypeBreakdown[];
  byGradeLevel: GradeLevelBreakdown[];
  byClass: ClassBreakdown[];
}

export interface SchoolAttendanceOverviewResponse {
  metadata: AttendanceReportMetadata;
  summary: SchoolAttendanceOverviewSummary;
  alerts?: AttendanceReportAlert[];
}

export interface SchoolAttendanceOverviewTrendResponse extends SchoolAttendanceOverviewResponse {
  trend: SchoolAttendanceTrendPoint[];
}

export interface SchoolAttendanceOverviewBreakdownResponse extends SchoolAttendanceOverviewResponse {
  breakdown: SchoolAttendanceOverviewBreakdown;
}

export interface ClassAttendanceSummaryResponse {
  metadata: AttendanceReportMetadata;
  summary: ClassAttendanceSummary;
  alerts?: AttendanceReportAlert[];
}

export interface ClassAttendanceTrendResponse extends ClassAttendanceSummaryResponse {
  trend: SchoolAttendanceTrendPoint[];
}

export interface ClassAttendanceStudentsResponse extends ClassAttendanceSummaryResponse {
  rows: ClassAttendanceStudentRow[];
  pagination: AttendanceRowsPagination;
}

export interface StudentAttendanceSummaryResponse {
  metadata: AttendanceReportMetadata;
  summary: StudentAttendanceSummary;
  alerts?: AttendanceReportAlert[];
}

export interface StudentAttendanceTrendResponse extends StudentAttendanceSummaryResponse {
  trend: SchoolAttendanceTrendPoint[];
}

export interface StudentAttendanceHistoryResponse extends StudentAttendanceSummaryResponse {
  rows: StudentAttendanceHistoryRow[];
  pagination: AttendanceRowsPagination;
}

export interface AttendanceRiskListResponse {
  metadata: AttendanceReportMetadata;
  summary: AttendanceRiskListSummary;
  rows: AttendanceRiskRow[];
  pagination: AttendanceRowsPagination;
  alerts?: AttendanceReportAlert[];
}

export interface DailyMovementSummaryResponse {
  metadata: AttendanceReportMetadata;
  summary: DailyMovementSummary;
  alerts?: AttendanceReportAlert[];
}

export interface DailyMovementLateArrivalsResponse extends DailyMovementSummaryResponse {
  rows: DailyMovementLateArrivalRow[];
  pagination: AttendanceRowsPagination;
}

export interface DailyMovementMissingCheckoutsResponse extends DailyMovementSummaryResponse {
  rows: DailyMovementMissingCheckoutRow[];
  pagination: AttendanceRowsPagination;
}

export interface DailyMovementExceptionsResponse extends DailyMovementSummaryResponse {
  rows: DailyMovementExceptionRow[];
  pagination: AttendanceRowsPagination;
}

export type ClassSessionTimetableSortBy =
  | 'coverageRate'
  | 'markedSessions'
  | 'scheduledSessions'
  | 'subjectName'
  | 'teacherName'
  | 'className'
  | 'latestMarkedDate';

export type ClassSessionStudentSortBy = 'studentName' | 'status' | 'isMarked';

export interface ClassSessionReportQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  timetableId?: string;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
  page?: number;
  limit?: number;
  sortBy?: ClassSessionTimetableSortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface ClassSessionStudentsQueryDto {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  timetableId: string;
  timeGrain?: AttendanceOverviewTimeGrain;
  threshold?: number;
  dateFrom: string;
  dateTo: string;
  sessionDate: string;
  page?: number;
  limit?: number;
  attendanceStatus?: AttendanceStatusFilter;
  sortBy?: ClassSessionStudentSortBy;
  sortOrder?: AttendanceSortOrder;
}

export interface ClassSessionSummary {
  totalScheduledSessions: number;
  markedSessions: number;
  unmarkedSessions: number;
  coverageRate: number;
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  totalTimetables: number;
}

export interface ClassSessionTimetableRow {
  timetableId: string;
  classId?: string | null;
  className?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  dayOfWeek?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  periodNumber?: number | null;
  scheduledSessions: number;
  markedSessions: number;
  unmarkedSessions: number;
  coverageRate: number;
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  latestMarkedDate?: string | null;
}

export interface ClassSessionStudentsSummary {
  timetableId: string;
  sessionDate: string;
  className?: string | null;
  subjectName?: string | null;
  teacherName?: string | null;
  totalStudents: number;
  markedStudents: number;
  unmarkedStudents: number;
  coverageRate: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
}

export interface ClassSessionStudentRow {
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  status?: AttendanceStatusFilter | null;
  isMarked: boolean;
  attendanceId?: string | null;
  recordTimestamp?: string | null;
}

export interface ClassSessionSummaryResponse {
  metadata: AttendanceReportMetadata;
  summary: ClassSessionSummary;
  alerts?: AttendanceReportAlert[];
}

export interface ClassSessionTimetableResponse extends ClassSessionSummaryResponse {
  rows: ClassSessionTimetableRow[];
  pagination: AttendanceRowsPagination;
}

export interface ClassSessionStudentsResponse {
  metadata: AttendanceReportMetadata;
  summary: ClassSessionStudentsSummary;
  rows: ClassSessionStudentRow[];
  pagination: AttendanceRowsPagination;
  alerts?: AttendanceReportAlert[];
}
