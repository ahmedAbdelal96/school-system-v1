export type RateLimitType = 'USER' | 'IP' | 'ENDPOINT' | 'SCHOOL';

export interface RateLimitEntity {
  id: string;
  type: RateLimitType;
  key: string;
  limit: number;
  window: string;
  current: number;
  resetAt: string;
  description?: string;
  schoolId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RateLimitStatusEntity {
  id: string;
  key: string;
  current: number;
  limit: number;
  remaining: number;
  resetIn: number;
  resetAt: string;
  isExceeded: boolean;
}

export interface RateLimitStatsEntity {
  totalActive: number;
  byType: Record<RateLimitType, number>;
  exceededLastHour: number;
  topHitLimits: Array<{
    key: string;
    type: RateLimitType;
    current: number;
    limit: number;
  }>;
}

export interface PaginatedRateLimitsResponse {
  data: RateLimitEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface QueryRateLimitsDto {
  page?: number;
  limit?: number;
  search?: string;
  type?: RateLimitType;
  key?: string;
  schoolId?: string;
  isActive?: boolean;
}

export interface CreateRateLimitDto {
  type: RateLimitType;
  key: string;
  limit: number;
  window: string;
  description?: string;
  schoolId?: string;
}

export interface UpdateRateLimitDto {
  type?: RateLimitType;
  key?: string;
  limit?: number;
  window?: string;
  description?: string;
  schoolId?: string;
}

export const RATE_LIMIT_TYPES: RateLimitType[] = ['USER', 'IP', 'ENDPOINT', 'SCHOOL'];
