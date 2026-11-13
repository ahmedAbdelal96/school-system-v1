/**
 * Cache Decorators
 *
 * Convenient decorators for caching configuration
 */

import { SetMetadata } from '@nestjs/common';
import {
  CACHE_KEY_METADATA,
  CACHE_TTL_METADATA,
  CACHE_EXCLUDE_METADATA,
} from '../interceptors/http-cache.interceptor';

/**
 * Set custom cache key
 *
 * @param key - Custom cache key
 *
 * @example
 * @CacheKey('users:all')
 * async findAll() { ... }
 */
export const CacheKey = (key: string) => SetMetadata(CACHE_KEY_METADATA, key);

/**
 * Set cache TTL (Time To Live) in seconds
 *
 * @param ttl - TTL in seconds
 *
 * @example
 * @CacheTTL(300) // 5 minutes
 * async findAll() { ... }
 */
export const CacheTTL = (ttl: number) => SetMetadata(CACHE_TTL_METADATA, ttl);

/**
 * Exclude endpoint from caching
 *
 * @example
 * @CacheExclude()
 * async create() { ... }
 */
export const CacheExclude = () => SetMetadata(CACHE_EXCLUDE_METADATA, true);

/**
 * Common TTL values (in seconds)
 */
export const CacheDuration = {
  /** 30 seconds */
  THIRTY_SECONDS: 30,
  /** 1 minute */
  ONE_MINUTE: 60,
  /** 5 minutes */
  FIVE_MINUTES: 300,
  /** 10 minutes */
  TEN_MINUTES: 600,
  /** 15 minutes */
  FIFTEEN_MINUTES: 900,
  /** 30 minutes */
  THIRTY_MINUTES: 1800,
  /** 1 hour */
  ONE_HOUR: 3600,
  /** 6 hours */
  SIX_HOURS: 21600,
  /** 12 hours */
  TWELVE_HOURS: 43200,
  /** 24 hours */
  ONE_DAY: 86400,
  /** 7 days */
  ONE_WEEK: 604800,
} as const;
