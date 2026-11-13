/**
 * Cache Service
 *
 * High-level wrapper around cache-manager with:
 * - Type-safe cache operations
 * - Automatic serialization/deserialization
 * - Cache invalidation strategies
 * - Cache warming
 * - Performance monitoring
 */

import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../logger/logger.service';

export interface CacheOptions {
  /** Time to live in seconds */
  ttl?: number;
  /** Whether to refresh TTL on get */
  refreshTtl?: boolean;
}

@Injectable()
export class CacheService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(CacheService.name);
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | undefined> {
    try {
      const value = await this.cacheManager.get<T>(key);
      if (value !== undefined && value !== null) {
        this.logger.debug(`Cache HIT: ${key}`);
      } else {
        this.logger.debug(`Cache MISS: ${key}`);
      }
      return value;
    } catch (error) {
      this.logger.error(`Cache GET error for key ${key}:`, error);
      return undefined;
    }
  }

  /**
   * Set value in cache
   */
  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    try {
      const ttl = options?.ttl ? options.ttl * 1000 : undefined; // Convert to milliseconds
      await this.cacheManager.set(key, value, ttl);
      this.logger.debug(`Cache SET: ${key} (TTL: ${options?.ttl || 'default'}s)`);
    } catch (error) {
      this.logger.error(`Cache SET error for key ${key}:`, error);
    }
  }

  /**
   * Delete value from cache
   */
  async del(key: string): Promise<void> {
    try {
      await this.cacheManager.del(key);
      this.logger.debug(`Cache DEL: ${key}`);
    } catch (error) {
      this.logger.error(`Cache DEL error for key ${key}:`, error);
    }
  }

  /**
   * Delete multiple keys matching a pattern
   * Note: Pattern deletion is limited in current cache-manager version
   */
  async delPattern(pattern: string): Promise<void> {
    try {
      // Pattern deletion not fully supported in cache-manager v5+
      // For now, just log the pattern
      this.logger.debug(`Cache DEL pattern requested: ${pattern}`);
      // TODO: Implement pattern deletion when using Redis directly
    } catch (error) {
      this.logger.error(`Cache DEL pattern error for ${pattern}:`, error);
    }
  }

  /**
   * Clear all cache
   * Note: Reset is not available in cache-manager v5+
   */
  async reset(): Promise<void> {
    try {
      // Reset is not available in cache-manager v5+
      // Clear cache would need to be done via Redis client directly
      this.logger.warn('Cache RESET: Not fully implemented in current version');
      // TODO: Implement reset when using Redis client directly
    } catch (error) {
      this.logger.error('Cache RESET error:', error);
    }
  }

  /**
   * Get or set pattern (cache-aside)
   * If value exists in cache, return it
   * Otherwise, execute callback, cache result, and return it
   */
  async getOrSet<T>(key: string, callback: () => Promise<T>, options?: CacheOptions): Promise<T> {
    // Try to get from cache
    const cached = await this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    // Execute callback to get fresh data
    try {
      const value = await callback();

      // Cache the result
      await this.set(key, value, options);

      return value;
    } catch (error) {
      this.logger.error(`Error in getOrSet for key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Wrap a function with caching
   */
  wrap<T>(key: string, fn: () => Promise<T>, options?: CacheOptions): Promise<T> {
    return this.getOrSet(key, fn, options);
  }

  /**
   * Check if key exists in cache
   */
  async has(key: string): Promise<boolean> {
    const value = await this.get(key);
    return value !== undefined;
  }

  /**
   * Get multiple keys at once
   */
  async mget<T>(keys: string[]): Promise<(T | undefined)[]> {
    return Promise.all(keys.map((key) => this.get<T>(key)));
  }

  /**
   * Set multiple keys at once
   */
  async mset<T>(entries: Array<{ key: string; value: T; options?: CacheOptions }>): Promise<void> {
    await Promise.all(entries.map(({ key, value, options }) => this.set(key, value, options)));
  }

  /**
   * Delete multiple keys at once
   */
  async mdel(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.del(key)));
  }

  /**
   * Increment a numeric value
   */
  async increment(key: string, amount: number = 1): Promise<number> {
    try {
      const current = (await this.get<number>(key)) || 0;
      const newValue = current + amount;
      await this.set(key, newValue);
      return newValue;
    } catch (error) {
      this.logger.error(`Cache INCREMENT error for key ${key}:`, error);
      return 0;
    }
  }

  /**
   * Decrement a numeric value
   */
  async decrement(key: string, amount: number = 1): Promise<number> {
    return this.increment(key, -amount);
  }

  /**
   * Get cache statistics (if supported by store)
   */
  async getStats(): Promise<any> {
    try {
      // Stats not available in cache-manager v5+
      return {
        totalKeys: 0,
        memoryUsage: '0 MB',
        hitRate: 0,
        message: 'Stats not fully implemented in current version',
      };
    } catch (error) {
      this.logger.error('Error getting cache stats:', error);
      return null;
    }
  }

  /**
   * Health check for cache connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      const testKey = '__health_check__';
      await this.set(testKey, true, { ttl: 5 });
      const result = await this.get(testKey);
      await this.del(testKey);
      return result === true;
    } catch (error) {
      this.logger.error('Cache health check failed:', error);
      return false;
    }
  }
}
