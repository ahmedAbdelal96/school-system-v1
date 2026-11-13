export type SecurityComplianceTimeGrain = 'day' | 'week' | 'month';
export type SecurityComplianceDetailSortBy = 'createdAt' | 'severity' | 'category' | 'itemType';
export type SecurityComplianceDetailSortOrder = 'asc' | 'desc';
export type SecurityComplianceLevel = 'info' | 'warning' | 'critical';
export type SecurityComplianceItemType =
  | 'failed_login'
  | 'locked_user'
  | 'suspicious_ip'
  | 'audit_activity';

export interface SecurityComplianceOverviewQueryDto {
  schoolId?: string;
  dateFrom: string;
  dateTo: string;
  timeGrain?: SecurityComplianceTimeGrain;
  level?: SecurityComplianceLevel;
  actor?: string;
  sourceIp?: string;
  category?: string;
  itemType?: SecurityComplianceItemType;
  action?: string;
  entity?: string;
  actionableOnly?: boolean;
  recurrenceThreshold?: number;
  page?: number;
  limit?: number;
  sortBy?: SecurityComplianceDetailSortBy;
  sortOrder?: SecurityComplianceDetailSortOrder;
}

export interface SecurityComplianceMetadata {
  reportKey: string;
  generatedAt: string;
  scope: 'school';
  timeGrain: SecurityComplianceTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface SecurityComplianceAlert {
  level: SecurityComplianceLevel;
  code: string;
  message: string;
}

export interface SecurityComplianceSummary {
  failedLoginCount: number;
  failedLoginUniqueUsers: number;
  failedLoginUniqueIps: number;
  lockedUsersCount: number;
  suspiciousIpCount: number;
  auditActivityCount: number;
  criticalAuditCount: number;
}

export interface SecurityComplianceTrendPoint {
  bucketKey: string;
  label: string;
  failedLogins: number;
  lockedUsers: number;
  suspiciousEvents: number;
  auditActivities: number;
}

export interface SecurityComplianceActionBreakdown {
  action: string;
  count: number;
}

export interface SecurityComplianceEntityBreakdown {
  entity: string;
  count: number;
}

export interface SecurityComplianceSeverityBreakdown {
  severity: string;
  count: number;
}

export interface SecurityComplianceBreakdown {
  byAction: SecurityComplianceActionBreakdown[];
  byEntity: SecurityComplianceEntityBreakdown[];
  bySeverity: SecurityComplianceSeverityBreakdown[];
}

export interface SecurityComplianceDetailRow {
  id: string;
  itemType: SecurityComplianceItemType;
  level: SecurityComplianceLevel;
  title: string;
  actor?: string | null;
  category?: string | null;
  sourceIp?: string | null;
  createdAt: string;
  reason: string;
}

export interface SecurityComplianceDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: SecurityComplianceDetailSortBy;
  sortOrder: SecurityComplianceDetailSortOrder;
}

export interface SecurityComplianceOverviewResponse {
  metadata: SecurityComplianceMetadata;
  summary: SecurityComplianceSummary;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceTrendResponse extends SecurityComplianceOverviewResponse {
  trend: SecurityComplianceTrendPoint[];
}

export interface SecurityComplianceBreakdownResponse extends SecurityComplianceOverviewResponse {
  breakdown: SecurityComplianceBreakdown;
}

export interface SecurityComplianceDetailsResponse extends SecurityComplianceOverviewResponse {
  rows: SecurityComplianceDetailRow[];
  pagination: SecurityComplianceDetailsPagination;
}

export interface SecurityComplianceOperationalPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SecurityComplianceActionQueueSummary {
  totalItems: number;
  criticalItems: number;
  warningItems: number;
}

export interface SecurityComplianceActionQueueRow extends SecurityComplianceDetailRow {
  priorityScore: number;
}

export interface SecurityComplianceActionQueueResponse {
  metadata: SecurityComplianceMetadata;
  summary: SecurityComplianceActionQueueSummary;
  rows: SecurityComplianceActionQueueRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceActorDrilldownRow {
  actor: string;
  failedLogins: number;
  lockedEvents: number;
  auditEvents: number;
  highestLevel: SecurityComplianceLevel;
  lastActivityAt: string;
}

export interface SecurityComplianceActorDrilldownResponse {
  metadata: SecurityComplianceMetadata;
  summary: {
    totalActors: number;
    criticalActors: number;
  };
  rows: SecurityComplianceActorDrilldownRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceIpDrilldownRow {
  sourceIp: string;
  failedLogins: number;
  suspiciousEvents: number;
  auditEvents: number;
  highestLevel: SecurityComplianceLevel;
  lastActivityAt: string;
}

export interface SecurityComplianceIpDrilldownResponse {
  metadata: SecurityComplianceMetadata;
  summary: {
    totalIps: number;
    criticalIps: number;
  };
  rows: SecurityComplianceIpDrilldownRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceRecurrenceRow {
  key: string;
  recurrenceType: 'actor' | 'ip' | 'action' | 'entity';
  occurrences: number;
  lastSeenAt: string;
  level: 'warning' | 'critical';
}

export interface SecurityComplianceRecurrenceResponse {
  metadata: SecurityComplianceMetadata;
  summary: {
    totalRecurringItems: number;
    criticalRecurringItems: number;
  };
  rows: SecurityComplianceRecurrenceRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceFollowUpRow {
  key: string;
  followUpType: 'actor' | 'ip';
  failedLogins: number;
  criticalEvents: number;
  lastSeenAt: string;
  level: 'warning' | 'critical';
}

export interface SecurityComplianceFollowUpResponse {
  metadata: SecurityComplianceMetadata;
  summary: {
    totalRows: number;
    criticalRows: number;
  };
  rows: SecurityComplianceFollowUpRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}

export interface SecurityComplianceOperationalDetail {
  key: string;
  detailType: 'actor' | 'ip';
  failedLogins: number;
  lockedUsers: number;
  suspiciousEvents: number;
  auditEvents: number;
}

export interface SecurityComplianceOperationalDetailResponse {
  metadata: SecurityComplianceMetadata;
  detail: SecurityComplianceOperationalDetail;
  rows: SecurityComplianceDetailRow[];
  pagination: SecurityComplianceOperationalPagination;
  alerts?: SecurityComplianceAlert[];
}
