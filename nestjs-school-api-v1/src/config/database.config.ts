/**
 * Database Configuration
 *
 * Configures database connection with:
 * - Connection pooling for optimal performance
 * - Timeouts and retry logic
 * - Performance monitoring settings
 */

import { registerAs } from '@nestjs/config';

export interface DatabaseConfig {
  url: string;
  shadowUrl?: string;
  pool: {
    min: number;
    max: number;
    acquireTimeoutMillis: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
  logging: {
    enabled: boolean;
    slowQueryThreshold: number;
  };
}

export default registerAs(
  'database',
  (): DatabaseConfig => ({
    // Database URLs
    url: process.env.DATABASE_URL || '',
    shadowUrl: process.env.SHADOW_DATABASE_URL,

    // Connection pool configuration
    pool: {
      // Minimum number of connections to maintain
      min: parseInt(process.env.DB_POOL_MIN || '2', 10),

      // Maximum number of connections
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),

      // Max time (ms) to wait for connection from pool
      acquireTimeoutMillis: parseInt(process.env.DB_ACQUIRE_TIMEOUT || '30000', 10),

      // Time (ms) before idle connection is closed
      idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000', 10),

      // Time (ms) to wait for initial connection
      connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000', 10),
    },

    // Logging configuration
    logging: {
      enabled: process.env.DB_LOGGING_ENABLED !== 'false',
      slowQueryThreshold: parseInt(process.env.DB_SLOW_QUERY_THRESHOLD || '100', 10),
    },
  }),
);
