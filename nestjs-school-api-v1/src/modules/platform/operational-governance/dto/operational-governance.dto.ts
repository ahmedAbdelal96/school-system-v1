import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsObject, IsArray } from 'class-validator';

export type OperationalEntityType =
  | 'STUDENT'
  | 'FAMILY'
  | 'TASK'
  | 'INTERVENTION'
  | 'FINANCE'
  | 'EMPLOYEE'
  | 'COMPLAINT';

export class OperationalEventDto {
  @ApiProperty({ description: 'Event UUID' })
  id: string;

  @ApiProperty({ description: 'Tenant school UUID' })
  schoolId: string;

  @ApiProperty({
    enum: ['STUDENT', 'FAMILY', 'TASK', 'INTERVENTION', 'FINANCE', 'EMPLOYEE', 'COMPLAINT'],
    description: 'Target entity type',
  })
  entityType: OperationalEntityType;

  @ApiProperty({ description: 'Target entity UUID or ID' })
  entityId: string;

  @ApiPropertyOptional({ description: 'Target entity display name' })
  entityName?: string;

  @ApiProperty({ description: 'Event action type identifier' })
  eventType: string;

  @ApiProperty({ description: 'Actor user UUID' })
  actorId: string;

  @ApiPropertyOptional({ description: 'Actor full name' })
  actorName?: string;

  @ApiProperty({ description: 'Actor role title' })
  actorRole: string;

  @ApiPropertyOptional({ description: 'State prior to action' })
  previousState?: any;

  @ApiPropertyOptional({ description: 'New state after action' })
  newState?: any;

  @ApiPropertyOptional({ description: 'Explicit rationale or note' })
  reason?: string;

  @ApiPropertyOptional({ description: 'Structured metadata' })
  metadata?: Record<string, any>;

  @ApiProperty({ description: 'ISO event timestamp' })
  createdAt: string;
}

export class RecordOperationalEventDto {
  @ApiProperty({
    enum: ['STUDENT', 'FAMILY', 'TASK', 'INTERVENTION', 'FINANCE', 'EMPLOYEE', 'COMPLAINT'],
    description: 'Entity type',
  })
  @IsEnum(['STUDENT', 'FAMILY', 'TASK', 'INTERVENTION', 'FINANCE', 'EMPLOYEE', 'COMPLAINT'])
  entityType: OperationalEntityType;

  @ApiProperty({ description: 'Entity identifier' })
  @IsString()
  entityId: string;

  @ApiPropertyOptional({ description: 'Entity display name' })
  @IsOptional()
  @IsString()
  entityName?: string;

  @ApiProperty({ description: 'Event type identifier' })
  @IsString()
  eventType: string;

  @ApiPropertyOptional({ description: 'Previous state object' })
  @IsOptional()
  previousState?: any;

  @ApiPropertyOptional({ description: 'New state object' })
  @IsOptional()
  newState?: any;

  @ApiPropertyOptional({ description: 'Rationale or justification' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: 'Structured metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class DepartmentSLADto {
  @ApiProperty({ description: 'Department or Role name' })
  department: string;

  @ApiProperty({ example: 45, description: 'Total assigned tasks' })
  totalTasks: number;

  @ApiProperty({ example: 42, description: 'Tasks resolved within SLA' })
  completedWithinSla: number;

  @ApiProperty({ example: 3, description: 'Tasks violating SLA' })
  slaViolationsCount: number;

  @ApiProperty({ example: 93.3, description: 'SLA compliance percentage (0 - 100%)' })
  complianceRate: number;

  @ApiProperty({ example: 14.2, description: 'Average resolution time in hours' })
  avgResolutionHours: number;
}

export class SLAComplianceReportDto {
  @ApiProperty({ example: 94.6, description: 'Overall institutional SLA compliance percentage' })
  overallComplianceScore: number;

  @ApiProperty({ example: 128, description: 'Total tasks evaluated' })
  totalTasksEvaluated: number;

  @ApiProperty({ example: 8, description: 'Total SLA violations count' })
  totalViolations: number;

  @ApiProperty({ type: [DepartmentSLADto], description: 'Departmental SLA breakdown' })
  byDepartment: DepartmentSLADto[];

  @ApiProperty({ description: 'Active SLA bottlenecks' })
  bottlenecks: string[];
}

export class DecisionContextDto {
  @ApiProperty({ description: 'Decision record UUID' })
  id: string;

  @ApiProperty({ description: 'Target entity type and ID' })
  entity: string;

  @ApiProperty({ description: 'Decision summary narrative' })
  decision: string;

  @ApiProperty({ description: 'Deciding actor' })
  decidedBy: string;

  @ApiProperty({ description: 'Deciding actor role' })
  actorRole: string;

  @ApiProperty({ description: 'Pre-decision baseline metrics snapshot' })
  preDecisionPosture: Record<string, any>;

  @ApiProperty({ description: 'Justification / Business reason' })
  rationale: string;

  @ApiPropertyOptional({ description: 'Post-decision verification metrics' })
  postDecisionOutcome?: Record<string, any>;

  @ApiProperty({ description: 'Institutional learning takeaway' })
  institutionalLearning: string;

  @ApiProperty({ description: 'Timestamp ISO' })
  timestamp: string;
}

export class OperationalComplianceReportDto {
  @ApiProperty({ description: 'Report generation timestamp' })
  generatedAt: string;

  @ApiProperty({ example: 94.6, description: 'Institutional SLA compliance score' })
  slaComplianceScore: number;

  @ApiProperty({ example: 18.5, description: 'Average resolution velocity in hours' })
  avgResolutionHours: number;

  @ApiProperty({ example: 3.8, description: 'Escalation percentage' })
  escalationRate: number;

  @ApiProperty({ type: [DepartmentSLADto] })
  departmentPerformance: DepartmentSLADto[];

  @ApiProperty({ description: 'Key audit observations', type: [String] })
  auditObservations: string[];
}

export class FinancialGovernanceReportDto {
  @ApiProperty({ description: 'Report generation timestamp' })
  generatedAt: string;

  @ApiProperty({ example: 12, description: 'Total sibling discounts approved' })
  siblingDiscountsApproved: number;

  @ApiProperty({ example: 4, description: 'Invoice adjustment actions count' })
  invoiceAdjustmentsCount: number;

  @ApiProperty({ description: 'Double-entry ledger balance integrity status' })
  ledgerBalanceStatus: 'BALANCED' | 'DISCREPANCY_DETECTED';

  @ApiProperty({ example: 0, description: 'Total unbalanced journal discrepancy' })
  discrepancyAmount: number;

  @ApiProperty({ description: 'Recent financial governance actions', type: [String] })
  recentActions: string[];
}

export class GovernanceReportsResponseDto {
  @ApiProperty({ type: OperationalComplianceReportDto })
  operationalCompliance: OperationalComplianceReportDto;

  @ApiProperty({ type: FinancialGovernanceReportDto })
  financialGovernance: FinancialGovernanceReportDto;
}

export class AuditSearchResultDto {
  @ApiProperty({ description: 'Search result match ID' })
  id: string;

  @ApiProperty({ description: 'Entity title or question match' })
  title: string;

  @ApiProperty({ description: 'Detailed governance answer or event description' })
  description: string;

  @ApiProperty({ description: 'Entity category / domain' })
  category: string;

  @ApiProperty({ description: 'Actor responsible' })
  actorName: string;

  @ApiProperty({ description: 'Timestamp of the action' })
  timestamp: string;

  @ApiPropertyOptional({ description: 'Relevant navigation URL' })
  actionUrl?: string;
}

export class EntityHistoryResponseDto {
  @ApiProperty({ description: 'Entity ID' })
  entityId: string;

  @ApiProperty({ description: 'Entity Type' })
  entityType: string;

  @ApiPropertyOptional({ description: 'Entity Name' })
  entityName?: string;

  @ApiProperty({ type: [OperationalEventDto], description: 'Chronological event history' })
  events: OperationalEventDto[];
}
