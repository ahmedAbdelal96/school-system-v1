import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, IsInt, IsEnum } from 'class-validator';
import { ActivityStatus } from '../../../../shared/constants/activity.enums';

/**
 *@desc DTO for updating an activity
 */
export class UpdateActivityDto {
  @ApiPropertyOptional({
    description: 'Activity name',
    example: 'Football Club',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Activity name in Arabic',
    example: 'Football Club',
  })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Activity description',
    example: 'Weekly football training and matches for students',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Activity category',
    example: 'Sports',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Activity location',
    example: 'School Football Field',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    description: 'Start date',
    example: '2025-01-15',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date',
    example: '2025-06-15',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Maximum number of participants',
    example: 25,
  })
  @IsOptional()
  @IsInt()
  maxParticipants?: number;

  @ApiPropertyOptional({
    description: 'Activity status',
    enum: ActivityStatus,
    example: 'Active',
  })
  @IsOptional()
  @IsEnum(ActivityStatus)
  status?: ActivityStatus;
}
