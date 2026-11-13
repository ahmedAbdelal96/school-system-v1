export type WorkItemBucket = 'CRITICAL' | 'DUE_TODAY' | 'UPCOMING' | 'COMPLETED';
export type WorkItemSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface EmployeeWorkItem {
  id: string;
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  bucket: WorkItemBucket;
  domain: string;
  actionType: string;
  severity: WorkItemSeverity;
  priorityScore: number;
  deadline: string;
  deadlineAt?: string;
  targetEntityType: string;
  targetEntityId: string;
  targetEntityName?: string;
  actionUrl?: string;
  actionLabel?: string;
  actionLabelAr?: string;
  status: string;
  historicalSuccessProbability?: number;
  comments?: Array<{ author: string; text: string; timestamp: string }>;
  createdAt: string;
  completedAt?: string;
}

export interface DailyEmployeeBrief {
  greeting: string;
  greetingAr?: string;
  headline: string;
  headlineAr?: string;
  bulletPoints: string[];
  bulletPointsAr?: string[];
  criticalAttentionCount: number;
}

export interface WorkloadAnalytics {
  totalPendingTasks: number;
  criticalTasksCount: number;
  completedTodayCount: number;
  avgResponseSpeedMinutes: number;
  workdayProgressPct: number;
  personalEffectivenessScore: number;
}

export interface EmployeeWorkspaceResponse {
  dailyBrief: DailyEmployeeBrief;
  workload: WorkloadAnalytics;
  queue: EmployeeWorkItem[];
  role: string;
}

export interface CompleteEmployeeTaskDto {
  resolutionNotes?: string;
  outcome?: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILED' | 'NO_IMPACT' | 'ESCALATED';
  metricsAfter?: Record<string, any>;
}

export interface AddEmployeeTaskCommentDto {
  comment: string;
}
