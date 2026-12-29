export type MedicalOverviewTimeGrain = 'day' | 'week' | 'month';
export type MedicalConditionType = 'incident' | 'chronic' | 'medication' | 'general';
export type MedicalAlertLevel = 'info' | 'warning' | 'critical';
export type MedicalDetailSortBy = 'date' | 'alertLevel' | 'visitsInWindow' | 'conditionType';
export type MedicalDetailSortOrder = 'asc' | 'desc';
export type MedicalReportScope = 'school';
export type MedicalReportAlertLevel = 'info' | 'warning' | 'critical';

export interface MedicalOverviewQueryDto {
  schoolId?: string;
  gradeLevelId?: string;
  classId?: string;
  conditionType?: MedicalConditionType;
  alertLevel?: MedicalAlertLevel;
  studentId?: string;
  doctorName?: string;
  actionableOnly?: boolean;
  recurrenceMinVisits?: number;
  dateFrom: string;
  dateTo: string;
  timeGrain?: MedicalOverviewTimeGrain;
  page?: number;
  limit?: number;
  sortBy?: MedicalDetailSortBy;
  sortOrder?: MedicalDetailSortOrder;
}

export interface MedicalReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: MedicalReportScope;
  timeGrain: MedicalOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface MedicalReportAlert {
  level: MedicalReportAlertLevel;
  code: string;
  message: string;
}

export interface MedicalOverviewSummary {
  totalRecords: number;
  studentsWithVisits: number;
  incidentCount: number;
  activeAlertCount: number;
  chronicConditionCount: number;
  medicationFlagCount: number;
  recurringVisitorCount: number;
  healthOfficeLoadRate: number;
}

export interface MedicalOverviewTrendPoint {
  bucketKey: string;
  label: string;
  totalRecords: number;
  incidentCount: number;
  activeAlerts: number;
}

export interface MedicalGradeBreakdown {
  gradeLevelId: string;
  gradeLevelName: string;
  records: number;
  activeAlerts: number;
}

export interface MedicalClassBreakdown {
  classId: string;
  className: string;
  records: number;
  activeAlerts: number;
}

export interface MedicalConditionBreakdown {
  conditionType: MedicalConditionType;
  records: number;
  percentage: number;
}

export interface MedicalOverviewBreakdown {
  byGrade: MedicalGradeBreakdown[];
  byClass: MedicalClassBreakdown[];
  byConditionType: MedicalConditionBreakdown[];
}

export interface MedicalOverviewDetailRow {
  recordId: string;
  date: string;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  gradeLevelName?: string | null;
  className?: string | null;
  conditionType: MedicalConditionType;
  alertLevel: MedicalReportAlertLevel;
  diagnosis: string;
  treatment?: string | null;
  doctorName?: string | null;
  visitsInWindow: number;
  recurringVisit: boolean;
  actionable: boolean;
}

export interface MedicalOverviewDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: MedicalDetailSortBy;
  sortOrder: MedicalDetailSortOrder;
}

export interface MedicalOverviewResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalOverviewSummary;
  alerts?: MedicalReportAlert[];
}

export interface MedicalOverviewTrendResponse extends MedicalOverviewResponse {
  trend: MedicalOverviewTrendPoint[];
}

export interface MedicalOverviewBreakdownResponse extends MedicalOverviewResponse {
  breakdown: MedicalOverviewBreakdown;
}

export interface MedicalOverviewDetailsResponse extends MedicalOverviewResponse {
  rows: MedicalOverviewDetailRow[];
  pagination: MedicalOverviewDetailsPagination;
}

export interface MedicalOperationalPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MedicalActionQueueSummary {
  totalActionItems: number;
  criticalItems: number;
  warningItems: number;
  recurringItems: number;
}

export interface MedicalActionQueueRow extends MedicalOverviewDetailRow {
  riskScore: number;
}

export interface MedicalActionQueueResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalActionQueueSummary;
  rows: MedicalActionQueueRow[];
  pagination: MedicalOperationalPagination;
  alerts?: MedicalReportAlert[];
}

export type MedicalRiskLevel = 'high' | 'medium';

export interface MedicalHighRiskStudentRow {
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  gradeLevelName?: string | null;
  className?: string | null;
  totalRecords: number;
  incidentCount: number;
  chronicCount: number;
  medicationCount: number;
  recurringVisit: boolean;
  highestAlertLevel: MedicalAlertLevel;
  riskLevel: MedicalRiskLevel;
  lastRecordDate: string;
}

export interface MedicalHighRiskStudentSummary {
  totalHighRiskStudents: number;
  highRiskStudents: number;
  mediumRiskStudents: number;
}

export interface MedicalHighRiskStudentsResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalHighRiskStudentSummary;
  rows: MedicalHighRiskStudentRow[];
  pagination: MedicalOperationalPagination;
  alerts?: MedicalReportAlert[];
}

export interface MedicalConditionFollowUpSummary {
  totalFollowUpStudents: number;
  chronicFollowUpStudents: number;
  medicationFollowUpStudents: number;
}

export interface MedicalConditionFollowUpRow {
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  className?: string | null;
  chronicRecords: number;
  medicationRecords: number;
  lastRecordDate: string;
  followUpSeverity: 'warning' | 'critical';
}

export interface MedicalConditionFollowUpResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalConditionFollowUpSummary;
  rows: MedicalConditionFollowUpRow[];
  pagination: MedicalOperationalPagination;
  alerts?: MedicalReportAlert[];
}

export interface MedicalRecurringIncidentSummary {
  totalStudentsWithRecurringIncidents: number;
  totalRecurringIncidentRecords: number;
}

export interface MedicalRecurringIncidentRow {
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  className?: string | null;
  incidentRecords: number;
  criticalIncidents: number;
  lastIncidentDate: string;
}

export interface MedicalRecurringIncidentResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalRecurringIncidentSummary;
  rows: MedicalRecurringIncidentRow[];
  pagination: MedicalOperationalPagination;
  alerts?: MedicalReportAlert[];
}

export interface MedicalSeverityTrendPoint {
  bucketKey: string;
  label: string;
  infoCount: number;
  warningCount: number;
  criticalCount: number;
}

export interface MedicalSeverityTrendResponse extends MedicalOverviewResponse {
  trend: MedicalSeverityTrendPoint[];
}

export interface MedicalOperationalStudentDetailResponse {
  metadata: MedicalReportMetadata;
  summary: MedicalHighRiskStudentRow;
  rows: MedicalOverviewDetailRow[];
  pagination: MedicalOperationalPagination;
  alerts?: MedicalReportAlert[];
}
