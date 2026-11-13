import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';
import { RateLimitType } from '../entities/rate-limit.entity';

/**
 * DTO for querying rate limits with pagination and filters
 */
export class QueryRateLimitsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by rate limit type',
    enum: RateLimitType,
    example: RateLimitType.USER,
  })
  @IsOptional()
  @IsEnum(RateLimitType)
  type?: RateLimitType;

  @ApiPropertyOptional({
    description: 'Filter by key (partial match)',
    example: 'user:123',
  })
  @IsOptional()
  @IsString()
  key?: string;

  @ApiPropertyOptional({
    description: 'Filter by school ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsString()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Filter by active status',
    example: true,
  })
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Search in key and description',
    example: 'user:123',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
