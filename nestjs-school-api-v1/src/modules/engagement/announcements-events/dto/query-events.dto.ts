import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean, IsString, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryEventsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by event type',
    enum: [
      'SchoolEvent',
      'Meeting',
      'Exam',
      'SportsDay',
      'CulturalDay',
      'ParentMeeting',
      'Trip',
      'Workshop',
      'Assembly',
      'Holiday',
      'Graduation',
      'Competition',
    ],
  })
  @IsOptional()
  @IsString()
  eventType?: string;

  @ApiPropertyOptional({
    description: 'Filter by event status',
    enum: ['Draft', 'Confirmed', 'Cancelled', 'Completed', 'Postponed'],
  })
  @IsOptional()
  @IsString()
  eventStatus?: string;

  @ApiPropertyOptional({
    description: 'Filter by priority',
    enum: ['Low', 'Medium', 'High', 'Urgent'],
  })
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({
    description: 'Search in title and description',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Show only confirmed events',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  confirmedOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by start date',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Filter by end date',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
