import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsEnum, IsDateString, IsBoolean, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';
import {
  AnnouncementType,
  AnnouncementStatus,
  EventType,
  EventStatus,
} from '../../../../shared/constants/announcement-event.enums';

export class QueryAnnouncementsEventsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by announcement type',
    enum: AnnouncementType,
    example: AnnouncementType.Academic,
  })
  @IsOptional()
  @IsEnum(AnnouncementType)
  announcementType?: AnnouncementType;

  @ApiPropertyOptional({
    description: 'Filter by announcement status',
    enum: AnnouncementStatus,
    example: AnnouncementStatus.Published,
  })
  @IsOptional()
  @IsEnum(AnnouncementStatus)
  announcementStatus?: AnnouncementStatus;

  @ApiPropertyOptional({
    description: 'Filter by event type',
    enum: EventType,
    example: EventType.SchoolEvent,
  })
  @IsOptional()
  @IsEnum(EventType)
  eventType?: EventType;

  @ApiPropertyOptional({
    description: 'Filter by event status',
    enum: EventStatus,
    example: EventStatus.Confirmed,
  })
  @IsOptional()
  @IsEnum(EventStatus)
  eventStatus?: EventStatus;

  @ApiPropertyOptional({
    description: 'Filter by creator (teacher/admin)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  createdBy?: string;

  @ApiPropertyOptional({
    description: 'Filter by class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({
    description: 'Filter by target role',
    example: 'Teacher',
  })
  @IsOptional()
  @IsString()
  targetRole?: string;

  @ApiPropertyOptional({
    description: 'Filter by start date (for events)',
    example: '2024-11-20',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Filter by end date (for events)',
    example: '2024-11-30',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Include only active/published items',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  activeOnly?: boolean = true;

  @ApiPropertyOptional({
    description: 'Include items targeting current user',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  forCurrentUser?: boolean = true;

  @ApiPropertyOptional({
    description: 'Include comments and reactions',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  includeInteractions?: boolean;

  @ApiPropertyOptional({
    description: 'Search in title and content',
    example: 'exam',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    example: 'createdAt',
    enum: ['createdAt', 'publishAt', 'priority', 'title', 'eventDate'],
  })
  @IsOptional()
  @IsEnum(['createdAt', 'publishAt', 'priority', 'title', 'eventDate'])
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
