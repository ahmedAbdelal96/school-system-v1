import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export enum EngagementOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum EngagementChannelFilter {
  Announcements = 'announcements',
  Notifications = 'notifications',
  Messaging = 'messaging',
}

export enum EngagementDetailsSortBy {
  CreatedAt = 'createdAt',
  EngagementRate = 'engagementRate',
  Audience = 'audience',
  Channel = 'channel',
}

export enum EngagementDetailsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryEngagementOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ enum: EngagementChannelFilter })
  @IsOptional()
  @IsEnum(EngagementChannelFilter)
  channel?: EngagementChannelFilter;

  @ApiPropertyOptional({
    enum: EngagementOverviewTimeGrain,
    default: EngagementOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(EngagementOverviewTimeGrain)
  timeGrain?: EngagementOverviewTimeGrain = EngagementOverviewTimeGrain.Day;

  @ApiPropertyOptional({
    enum: EngagementDetailsSortBy,
    default: EngagementDetailsSortBy.CreatedAt,
  })
  @IsOptional()
  @IsEnum(EngagementDetailsSortBy)
  sortBy?: EngagementDetailsSortBy = EngagementDetailsSortBy.CreatedAt;

  @ApiPropertyOptional({
    enum: EngagementDetailsSortOrder,
    default: EngagementDetailsSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(EngagementDetailsSortOrder)
  sortOrder?: EngagementDetailsSortOrder = EngagementDetailsSortOrder.Desc;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Start date (required)', example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ description: 'End date (required)', example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;
}
