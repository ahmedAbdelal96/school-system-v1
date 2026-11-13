import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { RateLimitType } from '../entities/rate-limit.entity';

/**
 * DTO for creating a new rate limit policy
 */
export class CreateRateLimitDto {
  @ApiProperty({
    description: 'Type of rate limit (USER, IP, ENDPOINT, SCHOOL)',
    enum: RateLimitType,
    example: RateLimitType.USER,
  })
  @IsEnum(RateLimitType)
  type: RateLimitType;

  @ApiProperty({
    description: 'Unique key for the rate limit (user ID, IP address, endpoint path, school ID)',
    example: 'user:123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  key: string;

  @ApiProperty({
    description: 'Maximum number of requests allowed',
    example: 100,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  limit: number;

  @ApiProperty({
    description: 'Time window for the rate limit (e.g., "1m", "1h", "1d")',
    example: '1h',
  })
  @IsString()
  window: string;

  @ApiPropertyOptional({
    description: 'Optional description for the rate limit policy',
    example: 'API rate limit for regular users',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'School ID if the rate limit is school-specific',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsString()
  schoolId?: string;
}
