import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Enum for rate limit types
 */
export enum RateLimitType {
  USER = 'USER',
  IP = 'IP',
  ENDPOINT = 'ENDPOINT',
  SCHOOL = 'SCHOOL',
}

/**
 * Rate Limit Entity
 * Represents a rate limiting policy configuration
 */
export class RateLimitEntity {
  @ApiProperty({
    description: 'Unique identifier for the rate limit',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Type of rate limit',
    enum: RateLimitType,
    example: RateLimitType.USER,
  })
  type: RateLimitType;

  @ApiProperty({
    description: 'Unique key for the rate limit (user ID, IP, endpoint, school ID)',
    example: 'user:123e4567-e89b-12d3-a456-426614174000',
  })
  key: string;

  @ApiProperty({
    description: 'Maximum number of requests allowed',
    example: 100,
  })
  limit: number;

  @ApiProperty({
    description: 'Time window for the rate limit',
    example: '1h',
  })
  window: string;

  @ApiProperty({
    description: 'Current number of requests in the window',
    example: 45,
  })
  current: number;

  @ApiProperty({
    description: 'Timestamp when the window resets',
    example: '2025-11-24T12:00:00.000Z',
  })
  resetAt: Date;

  @ApiPropertyOptional({
    description: 'Optional description',
    example: 'API rate limit for regular users',
  })
  description?: string;

  @ApiPropertyOptional({
    description: 'School ID if school-specific',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiProperty({
    description: 'Whether the rate limit is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-11-24T10:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2025-11-24T10:00:00.000Z',
  })
  updatedAt: Date;
}

/**
 * Rate Limit Status Entity
 * Current status of a rate limit
 */
export class RateLimitStatusEntity {
  @ApiProperty({
    description: 'Rate limit ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Rate limit key',
    example: 'user:123e4567-e89b-12d3-a456-426614174000',
  })
  key: string;

  @ApiProperty({
    description: 'Current request count',
    example: 45,
  })
  current: number;

  @ApiProperty({
    description: 'Maximum allowed requests',
    example: 100,
  })
  limit: number;

  @ApiProperty({
    description: 'Remaining requests',
    example: 55,
  })
  remaining: number;

  @ApiProperty({
    description: 'Time until reset (seconds)',
    example: 3600,
  })
  resetIn: number;

  @ApiProperty({
    description: 'Reset timestamp',
    example: '2025-11-24T13:00:00.000Z',
  })
  resetAt: Date;

  @ApiProperty({
    description: 'Whether limit is exceeded',
    example: false,
  })
  isExceeded: boolean;
}

/**
 * Paginated Rate Limits Response
 */
export class PaginatedRateLimitsResponse {
  @ApiProperty({
    description: 'Array of rate limit entities',
    type: [RateLimitEntity],
  })
  data: RateLimitEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      total: 100,
      page: 1,
      limit: 10,
      totalPages: 10,
      hasNextPage: true,
      hasPreviousPage: false,
    },
  })
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

/**
 * Rate Limit Statistics Entity
 */
export class RateLimitStatsEntity {
  @ApiProperty({
    description: 'Total number of active rate limits',
    example: 150,
  })
  totalActive: number;

  @ApiProperty({
    description: 'Number of rate limits by type',
    example: {
      USER: 50,
      IP: 30,
      ENDPOINT: 40,
      SCHOOL: 30,
    },
  })
  byType: Record<RateLimitType, number>;

  @ApiProperty({
    description: 'Number of exceeded limits in last hour',
    example: 12,
  })
  exceededLastHour: number;

  @ApiProperty({
    description: 'Top 5 most hit rate limits',
    type: [Object],
  })
  topHitLimits: Array<{
    key: string;
    type: RateLimitType;
    current: number;
    limit: number;
  }>;
}
