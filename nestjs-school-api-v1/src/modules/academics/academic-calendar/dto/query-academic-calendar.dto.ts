import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsEnum, IsDateString, IsBoolean } from 'class-validator';
import { CalendarEventType } from '../../../../shared/constants/calendar-event-type.enum';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryAcademicCalendarDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by academic year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'Filter by event type',
    enum: CalendarEventType,
    example: CalendarEventType.Holiday,
  })
  @IsOptional()
  @IsEnum(CalendarEventType)
  eventType?: CalendarEventType;

  @ApiPropertyOptional({
    description: 'Filter by date range start',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter by date range end',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({
    description: 'Filter by specific date',
    example: '2024-04-10',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Include only recurring events',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  recurringOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'startDate',
    enum: ['startDate', 'endDate', 'title', 'eventType'],
  })
  @IsOptional()
  @IsEnum(['startDate', 'endDate', 'title', 'eventType'])
  sortBy?: string = 'startDate';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'asc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'asc';
}
