import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  SecurityComplianceDetailsSortBy,
  SecurityComplianceDetailsSortOrder,
  SecurityComplianceTimeGrain,
} from '../dto';

export type SecurityComplianceScope = 'school';
export type SecurityComplianceLevel = 'info' | 'warning' | 'critical';
export type SecurityComplianceItemType =
  | 'failed_login'
  | 'locked_user'
  | 'suspicious_ip'
  | 'audit_activity';

export class SecurityComplianceMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: SecurityComplianceScope;

  @ApiProperty({ enum: SecurityComplianceTimeGrain })
  timeGrain: SecurityComplianceTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class SecurityComplianceAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: SecurityComplianceLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class SecurityComplianceSummaryEntity {
  @ApiProperty()
  failedLoginCount: number;

  @ApiProperty()
  failedLoginUniqueUsers: number;

  @ApiProperty()
  failedLoginUniqueIps: number;

  @ApiProperty()
  lockedUsersCount: number;

  @ApiProperty()
  suspiciousIpCount: number;

  @ApiProperty()
  auditActivityCount: number;

  @ApiProperty()
  criticalAuditCount: number;
}

export class SecurityComplianceTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  failedLogins: number;

  @ApiProperty()
  lockedUsers: number;

  @ApiProperty()
  suspiciousEvents: number;

  @ApiProperty()
  auditActivities: number;
}

export class SecurityComplianceActionBreakdownEntity {
  @ApiProperty()
  action: string;

  @ApiProperty()
  count: number;
}

export class SecurityComplianceEntityBreakdownEntity {
  @ApiProperty()
  entity: string;

  @ApiProperty()
  count: number;
}

export class SecurityComplianceSeverityBreakdownEntity {
  @ApiProperty()
  severity: string;

  @ApiProperty()
  count: number;
}

export class SecurityComplianceBreakdownEntity {
  @ApiProperty({ type: () => [SecurityComplianceActionBreakdownEntity] })
  byAction: SecurityComplianceActionBreakdownEntity[];

  @ApiProperty({ type: () => [SecurityComplianceEntityBreakdownEntity] })
  byEntity: SecurityComplianceEntityBreakdownEntity[];

  @ApiProperty({ type: () => [SecurityComplianceSeverityBreakdownEntity] })
  bySeverity: SecurityComplianceSeverityBreakdownEntity[];
}

export class SecurityComplianceDetailRowEntity {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: ['failed_login', 'locked_user', 'suspicious_ip', 'audit_activity'] })
  itemType: SecurityComplianceItemType;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: SecurityComplianceLevel;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  actor?: string | null;

  @ApiPropertyOptional({ nullable: true })
  category?: string | null;

  @ApiPropertyOptional({ nullable: true })
  sourceIp?: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  reason: string;
}

export class SecurityComplianceDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: SecurityComplianceDetailsSortBy })
  sortBy: SecurityComplianceDetailsSortBy;

  @ApiProperty({ enum: SecurityComplianceDetailsSortOrder })
  sortOrder: SecurityComplianceDetailsSortOrder;
}

export class SecurityComplianceOverviewResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceSummaryEntity })
  summary: SecurityComplianceSummaryEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceTrendResponseEntity extends SecurityComplianceOverviewResponseEntity {
  @ApiProperty({ type: () => [SecurityComplianceTrendPointEntity] })
  trend: SecurityComplianceTrendPointEntity[];
}

export class SecurityComplianceBreakdownResponseEntity extends SecurityComplianceOverviewResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceBreakdownEntity })
  breakdown: SecurityComplianceBreakdownEntity;
}

export class SecurityComplianceDetailsResponseEntity extends SecurityComplianceOverviewResponseEntity {
  @ApiProperty({ type: () => [SecurityComplianceDetailRowEntity] })
  rows: SecurityComplianceDetailRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceDetailsPaginationEntity })
  pagination: SecurityComplianceDetailsPaginationEntity;
}

export class SecurityComplianceOperationalPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class SecurityComplianceActionQueueSummaryEntity {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  criticalItems: number;

  @ApiProperty()
  warningItems: number;
}

export class SecurityComplianceActionQueueRowEntity extends SecurityComplianceDetailRowEntity {
  @ApiProperty()
  priorityScore: number;
}

export class SecurityComplianceActionQueueResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceActionQueueSummaryEntity })
  summary: SecurityComplianceActionQueueSummaryEntity;

  @ApiProperty({ type: () => [SecurityComplianceActionQueueRowEntity] })
  rows: SecurityComplianceActionQueueRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceActorDrilldownRowEntity {
  @ApiProperty()
  actor: string;

  @ApiProperty()
  failedLogins: number;

  @ApiProperty()
  lockedEvents: number;

  @ApiProperty()
  auditEvents: number;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  highestLevel: SecurityComplianceLevel;

  @ApiProperty()
  lastActivityAt: string;
}

export class SecurityComplianceActorDrilldownSummaryEntity {
  @ApiProperty()
  totalActors: number;

  @ApiProperty()
  criticalActors: number;
}

export class SecurityComplianceActorDrilldownResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceActorDrilldownSummaryEntity })
  summary: SecurityComplianceActorDrilldownSummaryEntity;

  @ApiProperty({ type: () => [SecurityComplianceActorDrilldownRowEntity] })
  rows: SecurityComplianceActorDrilldownRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceIpDrilldownRowEntity {
  @ApiProperty()
  sourceIp: string;

  @ApiProperty()
  failedLogins: number;

  @ApiProperty()
  suspiciousEvents: number;

  @ApiProperty()
  auditEvents: number;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  highestLevel: SecurityComplianceLevel;

  @ApiProperty()
  lastActivityAt: string;
}

export class SecurityComplianceIpDrilldownSummaryEntity {
  @ApiProperty()
  totalIps: number;

  @ApiProperty()
  criticalIps: number;
}

export class SecurityComplianceIpDrilldownResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceIpDrilldownSummaryEntity })
  summary: SecurityComplianceIpDrilldownSummaryEntity;

  @ApiProperty({ type: () => [SecurityComplianceIpDrilldownRowEntity] })
  rows: SecurityComplianceIpDrilldownRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceRecurrenceRowEntity {
  @ApiProperty()
  key: string;

  @ApiProperty({ enum: ['actor', 'ip', 'action', 'entity'] })
  recurrenceType: 'actor' | 'ip' | 'action' | 'entity';

  @ApiProperty()
  occurrences: number;

  @ApiProperty()
  lastSeenAt: string;

  @ApiProperty({ enum: ['warning', 'critical'] })
  level: 'warning' | 'critical';
}

export class SecurityComplianceRecurrenceSummaryEntity {
  @ApiProperty()
  totalRecurringItems: number;

  @ApiProperty()
  criticalRecurringItems: number;
}

export class SecurityComplianceRecurrenceResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceRecurrenceSummaryEntity })
  summary: SecurityComplianceRecurrenceSummaryEntity;

  @ApiProperty({ type: () => [SecurityComplianceRecurrenceRowEntity] })
  rows: SecurityComplianceRecurrenceRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceFollowUpRowEntity {
  @ApiProperty()
  key: string;

  @ApiProperty({ enum: ['actor', 'ip'] })
  followUpType: 'actor' | 'ip';

  @ApiProperty()
  failedLogins: number;

  @ApiProperty()
  criticalEvents: number;

  @ApiProperty()
  lastSeenAt: string;

  @ApiProperty({ enum: ['warning', 'critical'] })
  level: 'warning' | 'critical';
}

export class SecurityComplianceFollowUpSummaryEntity {
  @ApiProperty()
  totalRows: number;

  @ApiProperty()
  criticalRows: number;
}

export class SecurityComplianceFollowUpResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceFollowUpSummaryEntity })
  summary: SecurityComplianceFollowUpSummaryEntity;

  @ApiProperty({ type: () => [SecurityComplianceFollowUpRowEntity] })
  rows: SecurityComplianceFollowUpRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}

export class SecurityComplianceOperationalDetailEntity {
  @ApiProperty()
  key: string;

  @ApiProperty({ enum: ['actor', 'ip'] })
  detailType: 'actor' | 'ip';

  @ApiProperty()
  failedLogins: number;

  @ApiProperty()
  lockedUsers: number;

  @ApiProperty()
  suspiciousEvents: number;

  @ApiProperty()
  auditEvents: number;
}

export class SecurityComplianceOperationalDetailResponseEntity {
  @ApiProperty({ type: () => SecurityComplianceMetadataEntity })
  metadata: SecurityComplianceMetadataEntity;

  @ApiProperty({ type: () => SecurityComplianceOperationalDetailEntity })
  detail: SecurityComplianceOperationalDetailEntity;

  @ApiProperty({ type: () => [SecurityComplianceDetailRowEntity] })
  rows: SecurityComplianceDetailRowEntity[];

  @ApiProperty({ type: () => SecurityComplianceOperationalPaginationEntity })
  pagination: SecurityComplianceOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [SecurityComplianceAlertEntity] })
  alerts?: SecurityComplianceAlertEntity[];
}
