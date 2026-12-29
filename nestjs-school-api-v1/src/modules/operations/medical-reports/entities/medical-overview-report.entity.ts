import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MedicalConditionTypeFilter,
  MedicalDetailsSortBy,
  MedicalDetailsSortOrder,
  MedicalOverviewTimeGrain,
} from '../dto';

export type MedicalReportScope = 'school';
export type MedicalReportAlertLevel = 'info' | 'warning' | 'critical';

export class MedicalReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: MedicalReportScope;

  @ApiProperty({ enum: MedicalOverviewTimeGrain })
  timeGrain: MedicalOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class MedicalReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: MedicalReportAlertLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class MedicalOverviewSummaryEntity {
  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  studentsWithVisits: number;

  @ApiProperty()
  incidentCount: number;

  @ApiProperty()
  activeAlertCount: number;

  @ApiProperty()
  chronicConditionCount: number;

  @ApiProperty()
  medicationFlagCount: number;

  @ApiProperty()
  recurringVisitorCount: number;

  @ApiProperty()
  healthOfficeLoadRate: number;
}

export class MedicalOverviewTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  incidentCount: number;

  @ApiProperty()
  activeAlerts: number;
}

export class MedicalGradeBreakdownEntity {
  @ApiProperty()
  gradeLevelId: string;

  @ApiProperty()
  gradeLevelName: string;

  @ApiProperty()
  records: number;

  @ApiProperty()
  activeAlerts: number;
}

export class MedicalClassBreakdownEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiProperty()
  records: number;

  @ApiProperty()
  activeAlerts: number;
}

export class MedicalConditionBreakdownEntity {
  @ApiProperty({ enum: MedicalConditionTypeFilter })
  conditionType: MedicalConditionTypeFilter;

  @ApiProperty()
  records: number;

  @ApiProperty()
  percentage: number;
}

export class MedicalOverviewBreakdownEntity {
  @ApiProperty({ type: () => [MedicalGradeBreakdownEntity] })
  byGrade: MedicalGradeBreakdownEntity[];

  @ApiProperty({ type: () => [MedicalClassBreakdownEntity] })
  byClass: MedicalClassBreakdownEntity[];

  @ApiProperty({ type: () => [MedicalConditionBreakdownEntity] })
  byConditionType: MedicalConditionBreakdownEntity[];
}

export class MedicalOverviewDetailRowEntity {
  @ApiProperty()
  recordId: string;

  @ApiProperty()
  date: string;

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty({ enum: MedicalConditionTypeFilter })
  conditionType: MedicalConditionTypeFilter;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  alertLevel: MedicalReportAlertLevel;

  @ApiProperty()
  diagnosis: string;

  @ApiPropertyOptional({ nullable: true })
  treatment?: string | null;

  @ApiPropertyOptional({ nullable: true })
  doctorName?: string | null;

  @ApiProperty()
  visitsInWindow: number;

  @ApiProperty()
  recurringVisit: boolean;

  @ApiProperty()
  actionable: boolean;
}

export class MedicalOverviewDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: MedicalDetailsSortBy })
  sortBy: MedicalDetailsSortBy;

  @ApiProperty({ enum: MedicalDetailsSortOrder })
  sortOrder: MedicalDetailsSortOrder;
}

export class MedicalOverviewResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalOverviewSummaryEntity })
  summary: MedicalOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}

export class MedicalOverviewTrendResponseEntity extends MedicalOverviewResponseEntity {
  @ApiProperty({ type: () => [MedicalOverviewTrendPointEntity] })
  trend: MedicalOverviewTrendPointEntity[];
}

export class MedicalOverviewBreakdownResponseEntity extends MedicalOverviewResponseEntity {
  @ApiProperty({ type: () => MedicalOverviewBreakdownEntity })
  breakdown: MedicalOverviewBreakdownEntity;
}

export class MedicalOverviewDetailsResponseEntity extends MedicalOverviewResponseEntity {
  @ApiProperty({ type: () => [MedicalOverviewDetailRowEntity] })
  rows: MedicalOverviewDetailRowEntity[];

  @ApiProperty({ type: () => MedicalOverviewDetailsPaginationEntity })
  pagination: MedicalOverviewDetailsPaginationEntity;
}

export class MedicalOperationalPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class MedicalActionQueueSummaryEntity {
  @ApiProperty()
  totalActionItems: number;

  @ApiProperty()
  criticalItems: number;

  @ApiProperty()
  warningItems: number;

  @ApiProperty()
  recurringItems: number;
}

export class MedicalActionQueueRowEntity extends MedicalOverviewDetailRowEntity {
  @ApiProperty()
  riskScore: number;
}

export class MedicalActionQueueResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalActionQueueSummaryEntity })
  summary: MedicalActionQueueSummaryEntity;

  @ApiProperty({ type: () => [MedicalActionQueueRowEntity] })
  rows: MedicalActionQueueRowEntity[];

  @ApiProperty({ type: () => MedicalOperationalPaginationEntity })
  pagination: MedicalOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}

export class MedicalHighRiskStudentRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  incidentCount: number;

  @ApiProperty()
  chronicCount: number;

  @ApiProperty()
  medicationCount: number;

  @ApiProperty()
  recurringVisit: boolean;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  highestAlertLevel: MedicalReportAlertLevel;

  @ApiProperty({ enum: ['high', 'medium'] })
  riskLevel: 'high' | 'medium';

  @ApiProperty()
  lastRecordDate: string;
}

export class MedicalHighRiskStudentSummaryEntity {
  @ApiProperty()
  totalHighRiskStudents: number;

  @ApiProperty()
  highRiskStudents: number;

  @ApiProperty()
  mediumRiskStudents: number;
}

export class MedicalHighRiskStudentsResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalHighRiskStudentSummaryEntity })
  summary: MedicalHighRiskStudentSummaryEntity;

  @ApiProperty({ type: () => [MedicalHighRiskStudentRowEntity] })
  rows: MedicalHighRiskStudentRowEntity[];

  @ApiProperty({ type: () => MedicalOperationalPaginationEntity })
  pagination: MedicalOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}

export class MedicalConditionFollowUpSummaryEntity {
  @ApiProperty()
  totalFollowUpStudents: number;

  @ApiProperty()
  chronicFollowUpStudents: number;

  @ApiProperty()
  medicationFollowUpStudents: number;
}

export class MedicalConditionFollowUpRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty()
  chronicRecords: number;

  @ApiProperty()
  medicationRecords: number;

  @ApiProperty()
  lastRecordDate: string;

  @ApiProperty({ enum: ['warning', 'critical'] })
  followUpSeverity: 'warning' | 'critical';
}

export class MedicalConditionFollowUpResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalConditionFollowUpSummaryEntity })
  summary: MedicalConditionFollowUpSummaryEntity;

  @ApiProperty({ type: () => [MedicalConditionFollowUpRowEntity] })
  rows: MedicalConditionFollowUpRowEntity[];

  @ApiProperty({ type: () => MedicalOperationalPaginationEntity })
  pagination: MedicalOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}

export class MedicalRecurringIncidentSummaryEntity {
  @ApiProperty()
  totalStudentsWithRecurringIncidents: number;

  @ApiProperty()
  totalRecurringIncidentRecords: number;
}

export class MedicalRecurringIncidentRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiProperty()
  incidentRecords: number;

  @ApiProperty()
  criticalIncidents: number;

  @ApiProperty()
  lastIncidentDate: string;
}

export class MedicalRecurringIncidentResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalRecurringIncidentSummaryEntity })
  summary: MedicalRecurringIncidentSummaryEntity;

  @ApiProperty({ type: () => [MedicalRecurringIncidentRowEntity] })
  rows: MedicalRecurringIncidentRowEntity[];

  @ApiProperty({ type: () => MedicalOperationalPaginationEntity })
  pagination: MedicalOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}

export class MedicalSeverityTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  infoCount: number;

  @ApiProperty()
  warningCount: number;

  @ApiProperty()
  criticalCount: number;
}

export class MedicalSeverityTrendResponseEntity extends MedicalOverviewResponseEntity {
  @ApiProperty({ type: () => [MedicalSeverityTrendPointEntity] })
  trend: MedicalSeverityTrendPointEntity[];
}

export class MedicalOperationalStudentDetailResponseEntity {
  @ApiProperty({ type: () => MedicalReportMetadataEntity })
  metadata: MedicalReportMetadataEntity;

  @ApiProperty({ type: () => MedicalHighRiskStudentRowEntity })
  summary: MedicalHighRiskStudentRowEntity;

  @ApiProperty({ type: () => [MedicalOverviewDetailRowEntity] })
  rows: MedicalOverviewDetailRowEntity[];

  @ApiProperty({ type: () => MedicalOperationalPaginationEntity })
  pagination: MedicalOperationalPaginationEntity;

  @ApiPropertyOptional({ type: () => [MedicalReportAlertEntity] })
  alerts?: MedicalReportAlertEntity[];
}
