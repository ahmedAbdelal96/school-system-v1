import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryAnnouncementsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by announcement type',
    enum: [
      'General',
      'Academic',
      'Emergency',
      'Administrative',
      'Exam',
      'Holiday',
      'Sports',
      'Cultural',
      'FeeRelated',
      'Transport',
    ],
  })
  @IsOptional()
  @IsString()
  announcementType?: string;

  @ApiPropertyOptional({
    description: 'Filter by announcement status',
    enum: ['Draft', 'PendingApproval', 'Approved', 'Rejected', 'Published', 'Archived', 'Expired'],
  })
  @IsOptional()
  @IsString()
  announcementStatus?: string;

  @ApiPropertyOptional({
    description: 'Filter by priority',
    enum: ['Low', 'Medium', 'High', 'Urgent'],
  })
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({
    description: 'Filter by pinned status',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isPinned?: boolean;

  @ApiPropertyOptional({
    description: 'Search in title and content',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Show only published announcements',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  publishedOnly?: boolean;
}
