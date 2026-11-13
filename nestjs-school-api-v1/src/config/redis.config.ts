/**
 * Redis Configuration
 *
 * Centralized configuration for Redis connection and caching
 * Includes retry strategy, connection pooling, and performance optimizations
 */

import { registerAs } from '@nestjs/config';
import { RedisOptions } from 'ioredis';

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
  keyPrefix: string;
  retryStrategy: (times: number) => number | void;
  maxRetriesPerRequest: number;
  enableReadyCheck: boolean;
  enableOfflineQueue: boolean;
  lazyConnect: boolean;
  connectTimeout: number;
  commandTimeout: number;
  maxLoadingRetryTime: number;
}

export default registerAs(
  'redis',
  (): RedisConfig => ({
    // Connection settings
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),

    // Key prefix for namespace isolation
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'school:',

    // Retry strategy: exponential backoff with max delay
    retryStrategy: (times: number) => {
      if (times > 10) {
        // Stop retrying after 10 attempts
        return undefined;
      }
      const delay = Math.min(times * 50, 2000);
      return delay;
    },

    // Maximum retries per request
    maxRetriesPerRequest: 3,

    // Enable ready check to ensure connection is ready
    enableReadyCheck: true,

    // Enable offline queue to buffer commands while reconnecting
    enableOfflineQueue: true,

    // Connect immediately on startup
    lazyConnect: false,

    // Connection timeout (10 seconds)
    connectTimeout: 10000,

    // Command timeout (5 seconds)
    commandTimeout: 5000,

    // Max time for loading data (30 seconds)
    maxLoadingRetryTime: 30000,
  }),
);

/**
 * Redis connection options factory
 * Used by cache-manager and other Redis clients
 */
export const getRedisOptions = (): RedisOptions => {
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'school:',
    retryStrategy: (times: number) => {
      if (times > 10) return null;
      return Math.min(times * 50, 2000);
    },
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    enableOfflineQueue: true,
    lazyConnect: false,
    connectTimeout: 10000,
    commandTimeout: 5000,
  };
};
