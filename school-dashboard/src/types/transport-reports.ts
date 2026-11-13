export type TransportOverviewTimeGrain = 'day' | 'week' | 'month';
export type TransportIssueSortBy = 'severity' | 'issueType' | 'entityName' | 'metricValue';
export type TransportIssueSortOrder = 'asc' | 'desc';
export type TransportReportAlertLevel = 'info' | 'warning' | 'critical';
export type TransportReportScope = 'school';
export type TransportIssueSeverity = 'warning' | 'critical';
export type TransportIssueType =
  | 'ROUTE_WITHOUT_BUS'
  | 'BUS_WITHOUT_DRIVER'
  | 'ROUTE_OVER_CAPACITY'
  | 'HIGH_LATE_RATE'
  | 'UNASSIGNED_STUDENTS';

export interface TransportOverviewQueryDto {
  schoolId?: string;
  routeId?: string;
  busId?: string;
  status?: string;
  severity?: TransportIssueSeverity;
  issueType?: string;
  actionableOnly?: boolean;
  capacityStressThreshold?: number;
  lateRateThreshold?: number;
  dateFrom: string;
  dateTo: string;
  timeGrain?: TransportOverviewTimeGrain;
  page?: number;
  limit?: number;
  sortBy?: TransportIssueSortBy;
  sortOrder?: TransportIssueSortOrder;
}

export interface TransportReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: TransportReportScope;
  timeGrain: TransportOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface TransportReportAlert {
  level: TransportReportAlertLevel;
  code: string;
  message: string;
}

export interface TransportOverviewSummary {
  totalBuses: number;
  activeBuses: number;
  inactiveOrMaintenanceBuses: number;
  totalRoutes: number;
  activeRoutes: number;
  routesWithBus: number;
  routesWithoutBus: number;
  totalAssignedStudents: number;
  studentsWithoutTransport: number;
  assignmentCoverageRate: number;
  totalBusCapacity: number;
  capacityUtilizationRate: number;
  totalCheckIns: number;
  onTimeCheckIns: number;
  lateCheckIns: number;
  punctualityRate: number;
  unresolvedOperationalIssues: number;
}

export interface TransportOverviewTrendPoint {
  bucketKey: string;
  label: string;
  checkIns: number;
  onTimeCheckIns: number;
  lateCheckIns: number;
  punctualityRate: number;
}

export interface TransportRouteBreakdown {
  routeId: string;
  routeName: string;
  busId?: string | null;
  busNumber?: string | null;
  assignedStudents: number;
  busCapacity: number;
  utilizationRate: number;
  checkIns: number;
  lateCheckIns: number;
  punctualityRate: number;
  operationalStatus: 'ready' | 'warning' | 'critical';
}

export interface TransportBusBreakdown {
  busId: string;
  busNumber: string;
  status?: string | null;
  assignedStudents: number;
  capacity: number;
  utilizationRate: number;
  checkIns: number;
  lateCheckIns: number;
  punctualityRate: number;
  operationalStatus: 'ready' | 'warning' | 'critical';
}

export interface TransportOverviewBreakdown {
  byRoute: TransportRouteBreakdown[];
  byBus: TransportBusBreakdown[];
}

export interface TransportOperationalIssueRow {
  issueType: TransportIssueType;
  severity: TransportIssueSeverity;
  entityId: string;
  entityName: string;
  metricValue: number;
  message: string;
}

export interface TransportOverviewDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: TransportIssueSortBy;
  sortOrder: TransportIssueSortOrder;
}

export interface TransportOverviewResponse {
  metadata: TransportReportMetadata;
  summary: TransportOverviewSummary;
  alerts?: TransportReportAlert[];
}

export interface TransportOverviewTrendResponse extends TransportOverviewResponse {
  trend: TransportOverviewTrendPoint[];
}

export interface TransportOverviewBreakdownResponse extends TransportOverviewResponse {
  breakdown: TransportOverviewBreakdown;
}

export interface TransportOverviewDetailsResponse extends TransportOverviewResponse {
  rows: TransportOperationalIssueRow[];
  pagination: TransportOverviewDetailsPagination;
}

export interface TransportOperationalPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TransportActionQueueSummary {
  totalActionItems: number;
  criticalItems: number;
  warningItems: number;
}

export interface TransportActionQueueRow extends TransportOperationalIssueRow {
  priorityScore: number;
}

export interface TransportActionQueueResponse {
  metadata: TransportReportMetadata;
  summary: TransportActionQueueSummary;
  rows: TransportActionQueueRow[];
  pagination: TransportOperationalPagination;
  alerts?: TransportReportAlert[];
}

export interface TransportRouteReliabilityRow {
  routeId: string;
  routeName: string;
  busId?: string | null;
  busNumber?: string | null;
  totalCheckIns: number;
  lateCheckIns: number;
  lateRate: number;
  punctualityRate: number;
  reliabilityStatus: 'stable' | 'watch' | 'critical';
}

export interface TransportRouteReliabilitySummary {
  totalRoutesEvaluated: number;
  criticalRoutes: number;
  watchRoutes: number;
}

export interface TransportRouteReliabilityResponse {
  metadata: TransportReportMetadata;
  summary: TransportRouteReliabilitySummary;
  rows: TransportRouteReliabilityRow[];
  pagination: TransportOperationalPagination;
  alerts?: TransportReportAlert[];
}

export interface TransportCapacityStressRow {
  routeId: string;
  routeName: string;
  busId?: string | null;
  busNumber?: string | null;
  assignedStudents: number;
  capacity: number;
  utilizationRate: number;
  stressLevel: 'near_limit' | 'over_capacity';
}

export interface TransportCapacityStressSummary {
  stressedRoutes: number;
  nearLimitRoutes: number;
  overCapacityRoutes: number;
}

export interface TransportCapacityStressResponse {
  metadata: TransportReportMetadata;
  summary: TransportCapacityStressSummary;
  rows: TransportCapacityStressRow[];
  pagination: TransportOperationalPagination;
  alerts?: TransportReportAlert[];
}

export interface TransportMissingAssignmentRow {
  issueType: 'UNASSIGNED_STUDENTS' | 'ROUTE_WITHOUT_BUS' | 'BUS_WITHOUT_DRIVER';
  entityId: string;
  entityName: string;
  affectedCount: number;
  message: string;
}

export interface TransportMissingAssignmentSummary {
  totalRows: number;
  unassignedStudents: number;
}

export interface TransportMissingAssignmentResponse {
  metadata: TransportReportMetadata;
  summary: TransportMissingAssignmentSummary;
  rows: TransportMissingAssignmentRow[];
  pagination: TransportOperationalPagination;
  alerts?: TransportReportAlert[];
}

export interface TransportPunctualityIncidentRow {
  routeId: string;
  routeName: string;
  busNumber?: string | null;
  lateRate: number;
  checkIns: number;
  lateCheckIns: number;
  severity: TransportIssueSeverity;
}

export interface TransportPunctualityIncidentSummary {
  totalRows: number;
  criticalRows: number;
}

export interface TransportPunctualityIncidentResponse {
  metadata: TransportReportMetadata;
  summary: TransportPunctualityIncidentSummary;
  rows: TransportPunctualityIncidentRow[];
  pagination: TransportOperationalPagination;
  alerts?: TransportReportAlert[];
}

export interface TransportOperationalDetail {
  route: TransportRouteBreakdown;
  bus?: TransportBusBreakdown | null;
  issues: TransportOperationalIssueRow[];
}

export interface TransportOperationalDetailResponse extends TransportOverviewResponse {
  detail: TransportOperationalDetail;
}
