export interface IntelligenceSignal {
  id: string;
  entityType: 'STUDENT' | 'FAMILY' | 'CLASS' | 'GRADE_LEVEL' | 'FINANCE' | 'FACILITY';
  entityId: string;
  signalType: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'OPPORTUNITY';
  confidence: number;
  title: string;
  message: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface OperationalRiskAlert {
  id: string;
  domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'OPERATIONS' | 'FAMILY';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  entity: string;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  actionLabel: string;
  actionLabelAr?: string;
  actionUrl: string;
  priorityScore: number;
}

export interface OperationalOpportunity {
  id: string;
  domain: string;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  actionLabel: string;
  actionLabelAr?: string;
  actionUrl: string;
}

export interface DomainBriefHighlight {
  status: string;
  highlight: string;
  highlightAr?: string;
  metric?: string;
}

export interface DailyExecutiveBrief {
  greeting: string;
  greetingAr?: string;
  headline: string;
  headlineAr?: string;
  financial: DomainBriefHighlight;
  academic: DomainBriefHighlight;
  attendance: DomainBriefHighlight;
  family: DomainBriefHighlight;
}

export interface OperationalIntelligenceSummary {
  criticalCount: number;
  warningCount: number;
  opportunityCount: number;
  campusHealthScore: number | null;
}

export type ManagementIndicatorDomain = 'COMPLAINTS' | 'STAFF_OPERATIONS' | 'PARTNERS' | 'HEALTH';
export type ManagementIndicatorStatus =
  | 'healthy'
  | 'attention'
  | 'critical'
  | 'unavailable'
  | 'partial'
  | 'restricted'
  | 'not_configured';

export interface ManagementIndicator {
  key: string;
  domain: ManagementIndicatorDomain;
  status: ManagementIndicatorStatus;
  value: number | null;
  unit?: string;
  source: string;
  period: string;
  freshness: string;
  explanation: string;
  explanationAr: string;
  actionUrl?: string;
  actionLabel?: string;
  actionLabelAr?: string;
  breakdown?: Record<string, number>;
}

export interface ManagementIntelligence {
  generatedAt: string;
  indicators: ManagementIndicator[];
}

export type InterventionStatus = 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ESCALATED';
export type InterventionPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface InterventionTask {
  id: string;
  signalId?: string;
  domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'COMPLAINTS' | 'FAMILY' | 'OPERATIONS';
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  actionType: string;
  assignedRole: string;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  priority: InterventionPriority;
  status: InterventionStatus;
  deadline: string;
  deadlineAt?: string;
  isOverdue?: boolean;
  actionUrl?: string;
  actionLabel?: string;
  actionLabelAr?: string;
  targetEntityType: string;
  targetEntityId: string;
  targetEntityName?: string;
  suggestedChannels: string[];
  outboxDraftId?: string;
  resolutionNotes?: string;
  completedAt?: string;
  completedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalIntelligenceResponse {
  summary: OperationalIntelligenceSummary;
  dailyBrief: DailyExecutiveBrief;
  risks: OperationalRiskAlert[];
  opportunities: OperationalOpportunity[];
  signals: IntelligenceSignal[];
  managementIntelligence: ManagementIntelligence;
  interventions?: InterventionTask[];
}
