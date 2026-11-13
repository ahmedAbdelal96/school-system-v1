import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsDateString, IsEnum, IsBoolean } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  READ = 'READ',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  EXPORT = 'EXPORT',
  IMPORT = 'IMPORT',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  RATE_LIMIT_POLICY_CREATED = 'RATE_LIMIT_POLICY_CREATED',
  RATE_LIMIT_POLICY_UPDATED = 'RATE_LIMIT_POLICY_UPDATED',
  RATE_LIMIT_POLICY_DELETED = 'RATE_LIMIT_POLICY_DELETED',
  COMPLAINT = 'COMPLAINT',
  REQUEST_STATUS_CHANGED = 'REQUEST_STATUS_CHANGED',
}

export enum AuditEntity {
  USER = 'USER',
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
  PARENT = 'PARENT',
  SCHOOL = 'SCHOOL',
  GRADE = 'GRADE',
  EXAM = 'EXAM',
  HOMEWORK = 'HOMEWORK',
  ATTENDANCE = 'ATTENDANCE',
  ACTIVITY = 'ACTIVITY',
  MEDICAL_RECORD = 'MEDICAL_RECORD',
  LIBRARY_BOOK = 'LIBRARY_BOOK',
  TRANSPORT = 'TRANSPORT',
  NOTIFICATION = 'NOTIFICATION',
  ANNOUNCEMENT = 'ANNOUNCEMENT',
  TIMETABLE = 'TIMETABLE',
  PERMISSION = 'PERMISSION',
  ROLE = 'ROLE',
  RATE_LIMIT = 'RATE_LIMIT',
  SECURITY = 'SECURITY',
  COMPLAINT = 'COMPLAINT',
  OPERATIONAL_REQUEST = 'OPERATIONAL_REQUEST',
}

export class QueryAuditLogsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Action',
    enum: AuditAction,
    example: 'UPDATE',
  })
  @IsOptional()
  @IsEnum(AuditAction)
  action?: AuditAction;

  @ApiPropertyOptional({
    description: 'Entity',
    enum: AuditEntity,
    example: 'STUDENT',
  })
  @IsOptional()
  @IsEnum(AuditEntity)
  entity?: AuditEntity;

  @ApiPropertyOptional({
    description: 'Entity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  entityId?: string;

  @ApiPropertyOptional({
    description: 'Start Date',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End Date',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Search',
    example: 'student name changed',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'IP Address',
    example: '192.168.1.100',
  })
  @IsOptional()
  @IsString()
  ipAddress?: string;

  @ApiPropertyOptional({
    description: 'Include Changes',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  includeChanges?: boolean;

  @ApiPropertyOptional({
    description: 'Sort By Date',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  sortByDate?: boolean;
}

export class CreateAuditLogDto {
  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Action',
    enum: AuditAction,
    example: 'UPDATE',
  })
  @IsOptional()
  @IsEnum(AuditAction)
  action?: AuditAction;

  @ApiPropertyOptional({
    description: 'Entity',
    enum: AuditEntity,
    example: 'STUDENT',
  })
  @IsOptional()
  @IsEnum(AuditEntity)
  entity?: AuditEntity;

  @ApiPropertyOptional({
    description: 'Entity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsString()
  entityId?: string;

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
  @IsOptional()
  @IsString()
  ipAddress?: string;

  @ApiPropertyOptional({
    description: 'Browser/Device Information',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  })
  @IsOptional()
  @IsString()
  userAgent?: string;

  @ApiPropertyOptional({
    description: 'Additional Data',
  })
  metadata?: any;
}
