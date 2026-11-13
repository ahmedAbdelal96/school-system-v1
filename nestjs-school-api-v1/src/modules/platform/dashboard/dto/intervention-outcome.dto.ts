import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsNumber, IsObject, Min, Max } from 'class-validator';
import { InterventionDomain } from './intervention-engine.dto';

export type OutcomeClassification =
  | 'SUCCESS'
  | 'PARTIAL_SUCCESS'
  | 'FAILED'
  | 'NO_IMPACT'
  | 'ESCALATED';

export class RecordInterventionOutcomeDto {
  @ApiProperty({
    enum: ['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'NO_IMPACT', 'ESCALATED'],
    description: 'Outcome classification of the completed intervention',
  })
  @IsEnum(['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'NO_IMPACT', 'ESCALATED'])
  classification: OutcomeClassification;

  @ApiPropertyOptional({ description: 'Pre-intervention metrics snapshot (e.g. balance, attendance, grade)' })
  @IsOptional()
  @IsObject()
  metricsBefore?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Post-intervention metrics snapshot' })
  @IsOptional()
  @IsObject()
  metricsAfter?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Resolution narrative or notes' })
  @IsOptional()
  @IsString()
  resolutionNotes?: string;

  @ApiPropertyOptional({ description: 'First response duration in minutes' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  firstResponseTimeMinutes?: number;

  @ApiPropertyOptional({ description: 'Total completion duration in minutes' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  completionTimeMinutes?: number;

  @ApiPropertyOptional({ description: 'Whether further follow-up is required' })
  @IsOptional()
  followUpRequired?: boolean;
}

export class InterventionOutcomeDto {
  @ApiProperty({ description: 'Outcome record UUID' })
  id: string;

  @ApiProperty({ description: 'Associated intervention task ID' })
  taskId: string;

  @ApiProperty({ description: 'Tenant school UUID' })
  schoolId: string;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'COMPLAINTS', 'FAMILY', 'OPERATIONS'],
    description: 'Intervention domain',
  })
  domain: InterventionDomain;

  @ApiProperty({ description: 'Action type identifier' })
  actionType: string;

  @ApiProperty({ description: 'Target entity type' })
  targetEntityType: string;

  @ApiProperty({ description: 'Target entity ID' })
  targetEntityId: string;

  @ApiPropertyOptional({ description: 'Target entity name' })
  targetEntityName?: string;

  @ApiProperty({ description: 'Assigned employee role' })
  assignedRole: string;

  @ApiPropertyOptional({ description: 'Assigned employee user ID' })
  assignedToUserId?: string | null;

  @ApiPropertyOptional({ description: 'Assigned employee full name' })
  assignedToName?: string | null;

  @ApiProperty({
    enum: ['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'NO_IMPACT', 'ESCALATED'],
    description: 'Outcome classification',
  })
  classification: OutcomeClassification;

  @ApiProperty({ example: 88, description: 'Composite effectiveness score (0 - 100)' })
  effectivenessScore: number;

  @ApiProperty({ description: 'Metrics before intervention' })
  metricsBefore: Record<string, any>;

  @ApiProperty({ description: 'Metrics after intervention' })
  metricsAfter: Record<string, any>;

  @ApiProperty({ description: 'Calculated metric deltas' })
  deltaMetrics: Record<string, any>;

  @ApiProperty({ example: 45, description: 'First response duration in minutes' })
  firstResponseTimeMinutes: number;

  @ApiProperty({ example: 120, description: 'Resolution duration in minutes' })
  completionTimeMinutes: number;

  @ApiPropertyOptional({ description: 'Resolution notes' })
  resolutionNotes?: string;

  @ApiProperty({ description: 'Evaluation timestamp ISO' })
  evaluatedAt: string;

  @ApiPropertyOptional({ description: 'Evaluator user ID' })
  evaluatedByUserId?: string;
}

export class EmployeePerformanceDto {
  @ApiProperty({ description: 'Employee role title' })
  role: string;

  @ApiPropertyOptional({ description: 'Employee user UUID' })
  userId?: string;

  @ApiPropertyOptional({ description: 'Employee full name' })
  userName?: string;

  @ApiProperty({ example: 24, description: 'Total assigned intervention tasks' })
  totalInterventions: number;

  @ApiProperty({ example: 21, description: 'Successfully resolved tasks' })
  successfulInterventions: number;

  @ApiProperty({ example: 87.5, description: 'Resolution success percentage (0-100%)' })
  successRate: number;

  @ApiProperty({ example: 4.2, description: 'Escalation percentage (0-100%)' })
  escalationRate: number;

  @ApiProperty({ example: 35, description: 'Average response time in minutes' })
  avgResponseTimeMinutes: number;

  @ApiProperty({ example: 18.5, description: 'Average resolution time in hours' })
  avgResolutionTimeHours: number;

  @ApiProperty({ example: 91.2, description: 'Average effectiveness score (0-100)' })
  avgEffectivenessScore: number;
}

export class DomainEffectivenessDto {
  @ApiProperty({ description: 'Domain category' })
  domain: string;

  @ApiProperty({ example: 40, description: 'Total interventions in domain' })
  total: number;

  @ApiProperty({ example: 85.0, description: 'Success rate in domain (%)' })
  successRate: number;

  @ApiProperty({ example: 89.4, description: 'Average effectiveness in domain (0-100)' })
  avgEffectiveness: number;

  @ApiProperty({ description: 'Recommended primary action based on historical performance' })
  recommendedAction: string;

  @ApiPropertyOptional({ description: 'Recommended primary action in Arabic' })
  recommendedActionAr?: string;
}

export class AIDatasetSummaryDto {
  @ApiProperty({ example: 128, description: 'Total clean records in dataset' })
  totalRecords: number;

  @ApiProperty({ description: 'List of covered domains' })
  domainsCovered: string[];

  @ApiProperty({ example: 96, description: 'Data completeness & AI readiness score (0-100)' })
  readinessScore: number;
}

export class EffectivenessOverviewDto {
  @ApiProperty({ example: 89.2, description: 'Overall institutional effectiveness score' })
  overallEffectivenessScore: number;

  @ApiProperty({ example: 110, description: 'Total evaluated interventions' })
  totalEvaluated: number;

  @ApiProperty({ example: 85, description: 'Count of SUCCESS outcomes' })
  successCount: number;

  @ApiProperty({ example: 15, description: 'Count of PARTIAL_SUCCESS outcomes' })
  partialSuccessCount: number;

  @ApiProperty({ example: 6, description: 'Count of FAILED outcomes' })
  failedCount: number;

  @ApiProperty({ example: 4, description: 'Count of ESCALATED outcomes' })
  escalatedCount: number;

  @ApiProperty({ type: [EmployeePerformanceDto], description: 'Performance breakdown per role' })
  byRole: EmployeePerformanceDto[];

  @ApiProperty({ type: [DomainEffectivenessDto], description: 'Effectiveness breakdown per domain' })
  byDomain: DomainEffectivenessDto[];

  @ApiProperty({ type: AIDatasetSummaryDto, description: 'AI readiness dataset status' })
  aiDatasetSummary: AIDatasetSummaryDto;
}

export class LearningDatasetRecordDto {
  @ApiProperty({ description: 'Dataset row ID' })
  recordId: string;

  @ApiProperty({ description: 'School UUID' })
  schoolId: string;

  @ApiProperty({ description: 'Domain category' })
  domain: string;

  @ApiProperty({ description: 'Action type' })
  actionType: string;

  @ApiProperty({ description: 'Assigned role' })
  assignedRole: string;

  @ApiProperty({ description: 'Baseline metric vector' })
  metricsBefore: Record<string, number | string>;

  @ApiProperty({ description: 'Final metric vector' })
  metricsAfter: Record<string, number | string>;

  @ApiProperty({ description: 'Response duration in hours' })
  responseDurationHours: number;

  @ApiProperty({ description: 'Resolution duration in hours' })
  resolutionDurationHours: number;

  @ApiProperty({ description: 'Outcome classification label' })
  outcomeLabel: OutcomeClassification;

  @ApiProperty({ description: 'Target normalized score (0.0 to 1.0)' })
  normalizedEffectiveness: number;

  @ApiProperty({ description: 'ISO creation timestamp' })
  timestamp: string;
}
