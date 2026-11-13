export type OperationalEntityType =
  | 'STUDENT'
  | 'FAMILY'
  | 'TASK'
  | 'INTERVENTION'
  | 'FINANCE'
  | 'EMPLOYEE'
  | 'COMPLAINT';

export interface OperationalEvent {
  id: string;
  schoolId: string;
  entityType: OperationalEntityType;
  entityId: string;
  entityName?: string;
  eventType: string;
  actorId: string;
  actorName?: string;
  actorRole: string;
  previousState?: any;
  newState?: any;
  reason?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface RecordOperationalEventDto {
  entityType: OperationalEntityType;
  entityId: string;
  entityName?: string;
  eventType: string;
  previousState?: any;
  newState?: any;
  reason?: string;
  metadata?: Record<string, any>;
}

export interface DepartmentSLA {
  department: string;
  totalTasks: number;
  completedWithinSla: number;
  slaViolationsCount: number;
  complianceRate: number;
  avgResolutionHours: number;
}

export interface SLAComplianceReport {
  overallComplianceScore: number;
  totalTasksEvaluated: number;
  totalViolations: number;
  byDepartment: DepartmentSLA[];
  bottlenecks: string[];
}

export interface DecisionContext {
  id: string;
  entity: string;
  decision: string;
  decidedBy: string;
  actorRole: string;
  preDecisionPosture: Record<string, any>;
  rationale: string;
  postDecisionOutcome?: Record<string, any>;
  institutionalLearning: string;
  timestamp: string;
}

export interface OperationalComplianceReport {
  generatedAt: string;
  slaComplianceScore: number;
  avgResolutionHours: number;
  escalationRate: number;
  departmentPerformance: DepartmentSLA[];
  auditObservations: string[];
}

export interface FinancialGovernanceReport {
  generatedAt: string;
  siblingDiscountsApproved: number;
  invoiceAdjustmentsCount: number;
  ledgerBalanceStatus: 'BALANCED' | 'DISCREPANCY_DETECTED';
  discrepancyAmount: number;
  recentActions: string[];
}

export interface GovernanceReportsResponse {
  operationalCompliance: OperationalComplianceReport;
  financialGovernance: FinancialGovernanceReport;
}

export interface AuditSearchResult {
  id: string;
  title: string;
  description: string;
  category: string;
  actorName: string;
  timestamp: string;
  actionUrl?: string;
}

export interface EntityHistoryResponse {
  entityId: string;
  entityType: string;
  entityName?: string;
  events: OperationalEvent[];
}
