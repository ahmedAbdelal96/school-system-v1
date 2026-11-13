import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsUUID } from 'class-validator';

export type InterventionStatus = 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ESCALATED';
export type InterventionPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type InterventionDomain =
  | 'FINANCE'
  | 'ACADEMIC'
  | 'ATTENDANCE'
  | 'COMPLAINTS'
  | 'FAMILY'
  | 'OPERATIONS';

export class InterventionTaskDto {
  @ApiProperty({ description: 'Intervention task UUID' })
  id: string;

  @ApiPropertyOptional({ description: 'Source IntelligenceSignal ID' })
  signalId?: string;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'COMPLAINTS', 'FAMILY', 'OPERATIONS'],
    description: 'Domain category',
  })
  domain: InterventionDomain;

  @ApiProperty({ description: 'Task title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Task description & recommended action' })
  description: string;

  @ApiPropertyOptional({ description: 'Arabic description' })
  descriptionAr?: string;

  @ApiProperty({ description: 'Action type code (e.g. CALL_PARENT, COUNSELOR_INTERVENTION)' })
  actionType: string;

  @ApiProperty({ description: 'Assigned staff role (e.g. Counselor, Finance Officer, Principal)' })
  assignedRole: string;

  @ApiPropertyOptional({ description: 'Assigned staff user ID' })
  assignedToUserId?: string | null;

  @ApiPropertyOptional({ description: 'Assigned staff full name' })
  assignedToName?: string | null;

  @ApiProperty({ enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], description: 'Priority level' })
  priority: InterventionPriority;

  @ApiProperty({
    enum: ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'ESCALATED'],
    description: 'Current workflow lifecycle status',
  })
  status: InterventionStatus;

  @ApiProperty({ description: 'SLA deadline duration (e.g. 24 hours, 48 hours, 7 days)' })
  deadline: string;

  @ApiPropertyOptional({ description: 'Deadline ISO timestamp' })
  deadlineAt?: string;

  @ApiProperty({ description: 'Target entity type (STUDENT, FAMILY, COMPLAINT, INVOICE)' })
  targetEntityType: string;

  @ApiProperty({ description: 'Target entity UUID' })
  targetEntityId: string;

  @ApiPropertyOptional({ description: 'Target entity display name' })
  targetEntityName?: string;

  @ApiProperty({ description: 'Staged communication channels (SMS, EMAIL, WHATSAPP, PUSH)' })
  suggestedChannels: string[];

  @ApiPropertyOptional({ description: 'Prepared outbox draft ID if staged' })
  outboxDraftId?: string;

  @ApiPropertyOptional({ description: 'Resolution notes when completed' })
  resolutionNotes?: string;

  @ApiPropertyOptional({ description: 'Completed ISO timestamp' })
  completedAt?: string;

  @ApiPropertyOptional({ description: 'User ID who completed the action' })
  completedByUserId?: string;

  @ApiProperty({ description: 'Creation ISO timestamp' })
  createdAt: string;

  @ApiProperty({ description: 'Last update ISO timestamp' })
  updatedAt: string;
}

export class CompleteInterventionDto {
  @ApiProperty({ description: 'Resolution notes explaining the outcome of the intervention' })
  @IsString()
  resolutionNotes: string;

  @ApiPropertyOptional({ description: 'Optional structured outcome classification' })
  @IsOptional()
  @IsString()
  outcome?: string;
}

export class AssignInterventionDto {
  @ApiProperty({ description: 'Target staff user UUID to assign' })
  @IsUUID()
  assignedToUserId: string;

  @ApiPropertyOptional({ description: 'Staff member name' })
  @IsOptional()
  @IsString()
  assignedToName?: string;

  @ApiPropertyOptional({ description: 'Staff role title' })
  @IsOptional()
  @IsString()
  assignedRole?: string;

  @ApiPropertyOptional({ description: 'Internal assignment instructions or notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class EscalateInterventionDto {
  @ApiProperty({ description: 'Reason for escalating the intervention' })
  @IsString()
  escalationReason: string;

  @ApiPropertyOptional({ description: 'Target role to escalate to (default: Principal)' })
  @IsOptional()
  @IsString()
  targetRole?: string;
}

export class QueryInterventionsDto {
  @ApiPropertyOptional({ description: 'Filter by domain' })
  @IsOptional()
  @IsString()
  domain?: string;

  @ApiPropertyOptional({ description: 'Filter by status (NEW, ASSIGNED, IN_PROGRESS, COMPLETED, ESCALATED)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by priority (CRITICAL, HIGH, MEDIUM, LOW)' })
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({ description: 'Filter by assigned role' })
  @IsOptional()
  @IsString()
  assignedRole?: string;
}
