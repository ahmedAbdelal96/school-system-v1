import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsNumber, Min, Max, IsObject } from 'class-validator';

export type WorkItemBucket = 'CRITICAL' | 'DUE_TODAY' | 'UPCOMING' | 'COMPLETED';
export type WorkItemSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export class EmployeeWorkItemDto {
  @ApiProperty({ description: 'Task UUID or identifier' })
  id: string;

  @ApiProperty({ description: 'Task title in English' })
  title: string;

  @ApiPropertyOptional({ description: 'Task title in Arabic' })
  titleAr?: string;

  @ApiProperty({ description: 'Detailed action description' })
  description: string;

  @ApiPropertyOptional({ description: 'Arabic description' })
  descriptionAr?: string;

  @ApiProperty({
    enum: ['CRITICAL', 'DUE_TODAY', 'UPCOMING', 'COMPLETED'],
    description: 'Workday queue bucket',
  })
  bucket: WorkItemBucket;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'COMPLAINTS', 'OPERATIONS', 'GENERAL'],
    description: 'Work item domain',
  })
  domain: string;

  @ApiProperty({ description: 'Action type identifier' })
  actionType: string;

  @ApiProperty({ enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], description: 'Severity level' })
  severity: WorkItemSeverity;

  @ApiProperty({ example: 94, description: 'Composite smart priority score (0 - 100)' })
  priorityScore: number;

  @ApiProperty({ description: 'SLA deadline display (e.g. 18 hours remaining)' })
  deadline: string;

  @ApiPropertyOptional({ description: 'Deadline ISO timestamp' })
  deadlineAt?: string;

  @ApiProperty({ description: 'Target entity type (STUDENT, INVOICE, CLASS, COMPLAINT)' })
  targetEntityType: string;

  @ApiProperty({ description: 'Target entity ID' })
  targetEntityId: string;

  @ApiPropertyOptional({ description: 'Target entity display name' })
  targetEntityName?: string;

  @ApiPropertyOptional({ description: 'Action navigation URL' })
  actionUrl?: string;

  @ApiPropertyOptional({ description: 'Action button label in English' })
  actionLabel?: string;

  @ApiPropertyOptional({ description: 'Action button label in Arabic' })
  actionLabelAr?: string;

  @ApiProperty({ description: 'Current status (NEW, IN_PROGRESS, COMPLETED, ESCALATED)' })
  status: string;

  @ApiPropertyOptional({ example: 85, description: 'Historical success probability percentage' })
  historicalSuccessProbability?: number;

  @ApiPropertyOptional({ description: 'Execution comments / notes' })
  comments?: Array<{ author: string; text: string; timestamp: string }>;

  @ApiProperty({ description: 'Creation ISO timestamp' })
  createdAt: string;

  @ApiPropertyOptional({ description: 'Completed ISO timestamp' })
  completedAt?: string;
}

export class DailyEmployeeBriefDto {
  @ApiProperty({ description: 'Personalized greeting' })
  greeting: string;

  @ApiPropertyOptional({ description: 'Arabic greeting' })
  greetingAr?: string;

  @ApiProperty({ description: 'Headline summary of priorities' })
  headline: string;

  @ApiPropertyOptional({ description: 'Arabic headline' })
  headlineAr?: string;

  @ApiProperty({ description: 'Key bullet points of today’s focus', type: [String] })
  bulletPoints: string[];

  @ApiPropertyOptional({ description: 'Arabic bullet points', type: [String] })
  bulletPointsAr?: string[];

  @ApiProperty({ example: 3, description: 'Critical count needing immediate attention' })
  criticalAttentionCount: number;
}

export class WorkloadAnalyticsDto {
  @ApiProperty({ example: 12, description: 'Total active tasks in queue' })
  totalPendingTasks: number;

  @ApiProperty({ example: 3, description: 'Critical items in queue' })
  criticalTasksCount: number;

  @ApiProperty({ example: 5, description: 'Tasks completed today' })
  completedTodayCount: number;

  @ApiProperty({ example: 35, description: 'Average response speed in minutes' })
  avgResponseSpeedMinutes: number;

  @ApiProperty({ example: 62.5, description: 'Workday completion progress percentage (0 - 100%)' })
  workdayProgressPct: number;

  @ApiProperty({ example: 91.4, description: 'Employee average effectiveness score' })
  personalEffectivenessScore: number;
}

export class EmployeeWorkspaceResponseDto {
  @ApiProperty({ type: DailyEmployeeBriefDto })
  dailyBrief: DailyEmployeeBriefDto;

  @ApiProperty({ type: WorkloadAnalyticsDto })
  workload: WorkloadAnalyticsDto;

  @ApiProperty({ type: [EmployeeWorkItemDto], description: 'Prioritized personal work queue' })
  queue: EmployeeWorkItemDto[];

  @ApiProperty({ description: 'Assigned employee primary role' })
  role: string;
}

export class CompleteEmployeeTaskDto {
  @ApiPropertyOptional({ description: 'Resolution explanation or audit notes' })
  @IsOptional()
  @IsString()
  resolutionNotes?: string;

  @ApiPropertyOptional({
    enum: ['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'NO_IMPACT', 'ESCALATED'],
    description: 'Outcome classification for closed-loop learning',
  })
  @IsOptional()
  @IsEnum(['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'NO_IMPACT', 'ESCALATED'])
  outcome?: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILED' | 'NO_IMPACT' | 'ESCALATED';

  @ApiPropertyOptional({ description: 'Post-intervention metrics snapshot' })
  @IsOptional()
  @IsObject()
  metricsAfter?: Record<string, any>;
}

export class AddEmployeeTaskCommentDto {
  @ApiProperty({ description: 'Comment text to record on the task' })
  @IsString()
  comment: string;
}
