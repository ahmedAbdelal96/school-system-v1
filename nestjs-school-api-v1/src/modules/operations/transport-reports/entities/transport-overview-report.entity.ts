import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransportIssueSortBy, TransportIssueSortOrder, TransportOverviewTimeGrain } from '../dto';

export type TransportReportScope = 'school';
export type TransportReportAlertLevel = 'info' | 'warning' | 'critical';
export type TransportIssueType =
  | 'ROUTE_WITHOUT_BUS'
  | 'BUS_WITHOUT_DRIVER'
  | 'ROUTE_OVER_CAPACITY'
  | 'HIGH_LATE_RATE'
  | 'UNASSIGNED_STUDENTS';

export class TransportReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: TransportReportScope;

  @ApiProperty({ enum: TransportOverviewTimeGrain })
  timeGrain: TransportOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class TransportReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: TransportReportAlertLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class TransportOverviewSummaryEntity {
  @ApiProperty()
  totalBuses: number;

  @ApiProperty()
  activeBuses: number;

  @ApiProperty()
  inactiveOrMaintenanceBuses: number;

  @ApiProperty()
  totalRoutes: number;

  @ApiProperty()
  activeRoutes: number;

  @ApiProperty()
  routesWithBus: number;

  @ApiProperty()
  routesWithoutBus: number;

  @ApiProperty()
  totalAssignedStudents: number;

  @ApiProperty()
  studentsWithoutTransport: number;

  @ApiProperty()
  assignmentCoverageRate: number;

  @ApiProperty()
  totalBusCapacity: number;

  @ApiProperty()
  capacityUtilizationRate: number;

  @ApiProperty()
  totalCheckIns: number;

  @ApiProperty()
  onTimeCheckIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty()
  punctualityRate: number;

  @ApiProperty()
  unresolvedOperationalIssues: number;
}

export class TransportOverviewTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  checkIns: number;

  @ApiProperty()
  onTimeCheckIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty()
  punctualityRate: number;
}

export class TransportRouteBreakdownEntity {
  @ApiProperty()
  routeId: string;

  @ApiProperty()
  routeName: string;

  @ApiPropertyOptional({ nullable: true })
  busId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  busNumber?: string | null;

  @ApiProperty()
  assignedStudents: number;

  @ApiProperty()
  busCapacity: number;

  @ApiProperty()
  utilizationRate: number;

  @ApiProperty()
  checkIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty()
  punctualityRate: number;

  @ApiProperty({ enum: ['ready', 'warning', 'critical'] })
  operationalStatus: 'ready' | 'warning' | 'critical';
}

export class TransportBusBreakdownEntity {
  @ApiProperty()
  busId: string;

  @ApiProperty()
  busNumber: string;

  @ApiPropertyOptional({ nullable: true })
  status?: string | null;

  @ApiProperty()
  assignedStudents: number;

  @ApiProperty()
  capacity: number;

  @ApiProperty()
  utilizationRate: number;

  @ApiProperty()
  checkIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty()
  punctualityRate: number;

  @ApiProperty({ enum: ['ready', 'warning', 'critical'] })
  operationalStatus: 'ready' | 'warning' | 'critical';
}

export class TransportOverviewBreakdownEntity {
  @ApiProperty({ type: () => [TransportRouteBreakdownEntity] })
  byRoute: TransportRouteBreakdownEntity[];

  @ApiProperty({ type: () => [TransportBusBreakdownEntity] })
  byBus: TransportBusBreakdownEntity[];
}

export class TransportOperationalIssueRowEntity {
  @ApiProperty({
    enum: [
      'ROUTE_WITHOUT_BUS',
      'BUS_WITHOUT_DRIVER',
      'ROUTE_OVER_CAPACITY',
      'HIGH_LATE_RATE',
      'UNASSIGNED_STUDENTS',
    ],
  })
  issueType: TransportIssueType;

  @ApiProperty({ enum: ['warning', 'critical'] })
  severity: 'warning' | 'critical';

  @ApiProperty()
  entityId: string;

  @ApiProperty()
  entityName: string;

  @ApiProperty()
  metricValue: number;

  @ApiProperty()
  message: string;
}

export class TransportOverviewDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: TransportIssueSortBy })
  sortBy: TransportIssueSortBy;

  @ApiProperty({ enum: TransportIssueSortOrder })
  sortOrder: TransportIssueSortOrder;
}

export class TransportOverviewResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportOverviewSummaryEntity })
  summary: TransportOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportOverviewTrendResponseEntity extends TransportOverviewResponseEntity {
  @ApiProperty({ type: () => [TransportOverviewTrendPointEntity] })
  trend: TransportOverviewTrendPointEntity[];
}

export class TransportOverviewBreakdownResponseEntity extends TransportOverviewResponseEntity {
  @ApiProperty({ type: () => TransportOverviewBreakdownEntity })
  breakdown: TransportOverviewBreakdownEntity;
}

export class TransportOverviewDetailsResponseEntity extends TransportOverviewResponseEntity {
  @ApiProperty({ type: () => [TransportOperationalIssueRowEntity] })
  rows: TransportOperationalIssueRowEntity[];

  @ApiProperty({ type: () => TransportOverviewDetailsPaginationEntity })
  pagination: TransportOverviewDetailsPaginationEntity;
}

export class TransportOperationalPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class TransportActionQueueSummaryEntity {
  @ApiProperty()
  totalActionItems: number;

  @ApiProperty()
  criticalItems: number;

  @ApiProperty()
  warningItems: number;
}

export class TransportActionQueueRowEntity extends TransportOperationalIssueRowEntity {
  @ApiProperty()
  priorityScore: number;
}

export class TransportActionQueueResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportActionQueueSummaryEntity })
  summary: TransportActionQueueSummaryEntity;

  @ApiProperty({ type: () => [TransportActionQueueRowEntity] })
  rows: TransportActionQueueRowEntity[];

  @ApiProperty({ type: () => TransportOperationalPaginationEntity })
  pagination: TransportOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportRouteReliabilityRowEntity {
  @ApiProperty()
  routeId: string;

  @ApiProperty()
  routeName: string;

  @ApiPropertyOptional({ nullable: true })
  busId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  busNumber?: string | null;

  @ApiProperty()
  totalCheckIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty()
  lateRate: number;

  @ApiProperty()
  punctualityRate: number;

  @ApiProperty({ enum: ['stable', 'watch', 'critical'] })
  reliabilityStatus: 'stable' | 'watch' | 'critical';
}

export class TransportRouteReliabilitySummaryEntity {
  @ApiProperty()
  totalRoutesEvaluated: number;

  @ApiProperty()
  criticalRoutes: number;

  @ApiProperty()
  watchRoutes: number;
}

export class TransportRouteReliabilityResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportRouteReliabilitySummaryEntity })
  summary: TransportRouteReliabilitySummaryEntity;

  @ApiProperty({ type: () => [TransportRouteReliabilityRowEntity] })
  rows: TransportRouteReliabilityRowEntity[];

  @ApiProperty({ type: () => TransportOperationalPaginationEntity })
  pagination: TransportOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportCapacityStressRowEntity {
  @ApiProperty()
  routeId: string;

  @ApiProperty()
  routeName: string;

  @ApiPropertyOptional({ nullable: true })
  busId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  busNumber?: string | null;

  @ApiProperty()
  assignedStudents: number;

  @ApiProperty()
  capacity: number;

  @ApiProperty()
  utilizationRate: number;

  @ApiProperty({ enum: ['near_limit', 'over_capacity'] })
  stressLevel: 'near_limit' | 'over_capacity';
}

export class TransportCapacityStressSummaryEntity {
  @ApiProperty()
  stressedRoutes: number;

  @ApiProperty()
  nearLimitRoutes: number;

  @ApiProperty()
  overCapacityRoutes: number;
}

export class TransportCapacityStressResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportCapacityStressSummaryEntity })
  summary: TransportCapacityStressSummaryEntity;

  @ApiProperty({ type: () => [TransportCapacityStressRowEntity] })
  rows: TransportCapacityStressRowEntity[];

  @ApiProperty({ type: () => TransportOperationalPaginationEntity })
  pagination: TransportOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportMissingAssignmentRowEntity {
  @ApiProperty()
  issueType: 'UNASSIGNED_STUDENTS' | 'ROUTE_WITHOUT_BUS' | 'BUS_WITHOUT_DRIVER';

  @ApiProperty()
  entityId: string;

  @ApiProperty()
  entityName: string;

  @ApiProperty()
  affectedCount: number;

  @ApiProperty()
  message: string;
}

export class TransportMissingAssignmentSummaryEntity {
  @ApiProperty()
  totalRows: number;

  @ApiProperty()
  unassignedStudents: number;
}

export class TransportMissingAssignmentResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportMissingAssignmentSummaryEntity })
  summary: TransportMissingAssignmentSummaryEntity;

  @ApiProperty({ type: () => [TransportMissingAssignmentRowEntity] })
  rows: TransportMissingAssignmentRowEntity[];

  @ApiProperty({ type: () => TransportOperationalPaginationEntity })
  pagination: TransportOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportPunctualityIncidentRowEntity {
  @ApiProperty()
  routeId: string;

  @ApiProperty()
  routeName: string;

  @ApiPropertyOptional({ nullable: true })
  busNumber?: string | null;

  @ApiProperty()
  lateRate: number;

  @ApiProperty()
  checkIns: number;

  @ApiProperty()
  lateCheckIns: number;

  @ApiProperty({ enum: ['warning', 'critical'] })
  severity: 'warning' | 'critical';
}

export class TransportPunctualityIncidentSummaryEntity {
  @ApiProperty()
  totalRows: number;

  @ApiProperty()
  criticalRows: number;
}

export class TransportPunctualityIncidentResponseEntity {
  @ApiProperty({ type: () => TransportReportMetadataEntity })
  metadata: TransportReportMetadataEntity;

  @ApiProperty({ type: () => TransportPunctualityIncidentSummaryEntity })
  summary: TransportPunctualityIncidentSummaryEntity;

  @ApiProperty({ type: () => [TransportPunctualityIncidentRowEntity] })
  rows: TransportPunctualityIncidentRowEntity[];

  @ApiProperty({ type: () => TransportOperationalPaginationEntity })
  pagination: TransportOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [TransportReportAlertEntity] })
  alerts?: TransportReportAlertEntity[];
}

export class TransportOperationalDetailEntity {
  @ApiProperty({ type: () => TransportRouteBreakdownEntity })
  route: TransportRouteBreakdownEntity;

  @ApiPropertyOptional({ type: () => TransportBusBreakdownEntity, nullable: true })
  bus?: TransportBusBreakdownEntity | null;

  @ApiProperty({ type: () => [TransportOperationalIssueRowEntity] })
  issues: TransportOperationalIssueRowEntity[];
}

export class TransportOperationalDetailResponseEntity extends TransportOverviewResponseEntity {
  @ApiProperty({ type: () => TransportOperationalDetailEntity })
  detail: TransportOperationalDetailEntity;
}
