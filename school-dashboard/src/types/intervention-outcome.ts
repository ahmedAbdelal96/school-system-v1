export type OutcomeClassification =
  | 'SUCCESS'
  | 'PARTIAL_SUCCESS'
  | 'FAILED'
  | 'NO_IMPACT'
  | 'ESCALATED';

export interface RecordInterventionOutcomeDto {
  classification: OutcomeClassification;
  metricsBefore?: Record<string, any>;
  metricsAfter?: Record<string, any>;
  resolutionNotes?: string;
  firstResponseTimeMinutes?: number;
  completionTimeMinutes?: number;
  followUpRequired?: boolean;
}

export interface InterventionOutcome {
  id: string;
  taskId: string;
  schoolId: string;
  domain: string;
  actionType: string;
  targetEntityType: string;
  targetEntityId: string;
  targetEntityName?: string;
  assignedRole: string;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  classification: OutcomeClassification;
  effectivenessScore: number;
  metricsBefore: Record<string, any>;
  metricsAfter: Record<string, any>;
  deltaMetrics: Record<string, any>;
  firstResponseTimeMinutes: number;
  completionTimeMinutes: number;
  resolutionNotes?: string;
  evaluatedAt: string;
  evaluatedByUserId?: string;
}

export interface EmployeePerformance {
  role: string;
  userId?: string;
  userName?: string;
  totalInterventions: number;
  successfulInterventions: number;
  successRate: number;
  escalationRate: number;
  avgResponseTimeMinutes: number;
  avgResolutionTimeHours: number;
  avgEffectivenessScore: number;
}

export interface DomainEffectiveness {
  domain: string;
  total: number;
  successRate: number;
  avgEffectiveness: number;
  recommendedAction: string;
  recommendedActionAr?: string;
}

export interface AIDatasetSummary {
  totalRecords: number;
  domainsCovered: string[];
  readinessScore: number;
}

export interface EffectivenessOverview {
  overallEffectivenessScore: number;
  totalEvaluated: number;
  successCount: number;
  partialSuccessCount: number;
  failedCount: number;
  escalatedCount: number;
  byRole: EmployeePerformance[];
  byDomain: DomainEffectiveness[];
  aiDatasetSummary: AIDatasetSummary;
}

export interface LearningDatasetRecord {
  recordId: string;
  schoolId: string;
  domain: string;
  actionType: string;
  assignedRole: string;
  metricsBefore: Record<string, number | string>;
  metricsAfter: Record<string, number | string>;
  responseDurationHours: number;
  resolutionDurationHours: number;
  outcomeLabel: OutcomeClassification;
  normalizedEffectiveness: number;
  timestamp: string;
}
