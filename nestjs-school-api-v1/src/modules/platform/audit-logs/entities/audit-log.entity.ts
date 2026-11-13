import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AuditAction, AuditEntity } from '../dto';

export class AuditLogEntity {
  @ApiProperty({
    description: 'Audit Log ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  userId?: string;

  @ApiProperty({
    description: 'Action',
    enum: AuditAction,
    example: 'UPDATE',
  })
  action: AuditAction;

  @ApiProperty({
    description: 'Entity',
    enum: AuditEntity,
    example: 'STUDENT',
  })
  entity: AuditEntity;

  @ApiProperty({
    description: 'Entity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  entityId: string;

  @ApiPropertyOptional({
    description: 'Old Values',
  })
  oldValues?: any;

  @ApiPropertyOptional({
    description: 'New Values',
  })
  newValues?: any;

  @ApiPropertyOptional({
    description: 'IP Address',
    example: '192.168.1.100',
  })
  ipAddress?: string;

  @ApiPropertyOptional({
    description: 'Browser/Device Information',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  })
  userAgent?: string;

  @ApiProperty({
    description: 'Timestamp',
    example: '2025-01-15T10:30:00Z',
  })
  timestamp: Date;

  @ApiPropertyOptional({
    description: 'Additional Data',
  })
  metadata?: any;

  @ApiPropertyOptional({
    description: 'User Data',
  })
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    email?: string;
    role?: string;
  };

  @ApiPropertyOptional({
    description: 'School Data',
  })
  school?: {
    id: string;
    name: string;
    nameAr?: string;
  };
}

export class AuditLogSummaryEntity {
  @ApiProperty({
    description: 'Total Logs',
    example: 1250,
  })
  totalLogs: number;

  @ApiProperty({
    description: 'Logs in Last 24 Hours',
    example: 45,
  })
  logsLast24Hours: number;

  @ApiProperty({
    description: 'Logs in Last 7 Days',
    example: 312,
  })
  logsLast7Days: number;

  @ApiProperty({
    description: 'Logs in Last 30 Days',
    example: 1250,
  })
  logsLast30Days: number;

  @ApiProperty({
    description: 'Most Common Actions',
    example: [
      { action: 'UPDATE', count: 450 },
      { action: 'CREATE', count: 320 },
      { action: 'READ', count: 280 },
    ],
  })
  topActions: Array<{
    action: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'Most Modified Entities',
    example: [
      { entity: 'STUDENT', count: 380 },
      { entity: 'GRADE', count: 245 },
      { entity: 'ATTENDANCE', count: 198 },
    ],
  })
  topEntities: Array<{
    entity: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'Most Active Users',
    example: [
      {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        userName: 'Ahmed Mohamed',
        actionCount: 45,
      },
    ],
  })
  activeUsers: Array<{
    userId: string;
    userName: string;
    actionCount: number;
  }>;
}

export class PaginatedAuditLogsResponse {
  @ApiProperty({
    type: [AuditLogEntity],
    description: 'Audit Logs',
  })
  data: AuditLogEntity[];

  @ApiProperty({
    description: 'Current Page',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of Items per Page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total Pages',
    example: 125,
  })
  totalPages: number;

  @ApiProperty({
    description: 'Total Items',
    example: 1250,
  })
  totalItems: number;
}
