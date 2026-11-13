import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsEnum, IsDateString, IsIn, IsString } from 'class-validator';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

const ACTIVITY_ATTENDANCE_SORT_FIELDS = ['date', 'status', 'activityId', 'studentId'] as const;
const SORT_ORDERS = ['asc', 'desc'] as const;

export class QueryActivityAttendanceDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search by activity name/category or student name',
    example: 'science',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({
    description: 'Filter by student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Filter by attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Filter by date from',
    example: '2024-11-19',
  })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter by date to',
    example: '2024-11-19',
  })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Filter by specific date',
    example: '2024-11-19',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'date',
    enum: ACTIVITY_ATTENDANCE_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ACTIVITY_ATTENDANCE_SORT_FIELDS)
  sortBy?: (typeof ACTIVITY_ATTENDANCE_SORT_FIELDS)[number] = 'date';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: SORT_ORDERS,
  })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  sortOrder?: 'asc' | 'desc' = 'desc';
}
