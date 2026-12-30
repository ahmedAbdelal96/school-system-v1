/**
 * Cache Warming Service
 *
 * Proactively loads frequently accessed data into cache to prevent cache stampede
 * and improve initial response times after application startup or cache invalidation.
 *
 * Features:
 * - Automatic warming on application startup (production only)
 * - Manual cache warming via API
 * - Configurable warming strategies per data type
 * - Performance monitoring for warming operations
 * - Graceful error handling with fallback mechanisms
 */

import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLoggerService } from '../logger/logger.service';
import { CacheService } from './cache.service';
import { PrismaService } from '../database/prisma/prisma.service';

interface WarmingStrategy {
  /** Cache key pattern */
  key: string;
  /** Time to live in seconds */
  ttl: number;
  /** Function to fetch data */
  fetchFn: () => Promise<any>;
  /** Whether to warm this cache */
  enabled: boolean;
}

interface WarmingStats {
  totalItems: number;
  successCount: number;
  failureCount: number;
  duration: number;
  timestamp: Date;
}

@Injectable()
export class CacheWarmingService implements OnModuleInit {
  private isWarming = false;
  private lastWarmingStats: WarmingStats | null = null;

  constructor(
    private readonly cacheService: CacheService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(CacheWarmingService.name);
  }

  /**
   * Auto-warm cache on application startup (production only)
   */
  async onModuleInit() {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    if (nodeEnv === 'production') {
      this.logger.log('🔥 Auto-warming cache on application startup...');
      // Warm cache in background to not block startup
      this.warmCache().catch((error) => {
        this.logger.error('Failed to auto-warm cache on startup:', error);
      });
    } else {
      this.logger.debug('Cache warming disabled in development mode');
    }
  }

  /**
   * Warm cache with frequently accessed data
   */
  async warmCache(): Promise<WarmingStats> {
    if (this.isWarming) {
      this.logger.warn('Cache warming already in progress, skipping...');
      return this.lastWarmingStats || this.getEmptyStats();
    }

    this.isWarming = true;
    const startTime = Date.now();
    let successCount = 0;
    let failureCount = 0;

    this.logger.log('🔥 Starting cache warming...');

    try {
      const strategies = this.getWarmingStrategies();
      const enabledStrategies = strategies.filter((s) => s.enabled);

      this.logger.log(`Warming ${enabledStrategies.length} cache entries...`);

      // Warm caches in parallel for better performance
      const results = await Promise.allSettled(
        enabledStrategies.map((strategy) => this.warmSingleCache(strategy)),
      );

      // Count successes and failures
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) {
          successCount++;
        } else {
          failureCount++;
          this.logger.error(
            `Failed to warm cache: ${enabledStrategies[index].key}`,
            result.status === 'rejected' ? result.reason : undefined,
          );
        }
      });

      const duration = Date.now() - startTime;
      const stats: WarmingStats = {
        totalItems: enabledStrategies.length,
        successCount,
        failureCount,
        duration,
        timestamp: new Date(),
      };

      this.lastWarmingStats = stats;
      this.logger.log(
        `✅ Cache warming completed in ${duration}ms (Success: ${successCount}, Failed: ${failureCount})`,
      );

      return stats;
    } catch (error) {
      this.logger.error('Cache warming failed:', error);
      throw error;
    } finally {
      this.isWarming = false;
    }
  }

  /**
   * Refresh cache by clearing and re-warming
   */
  async refreshCache(): Promise<WarmingStats> {
    this.logger.log('🔄 Refreshing cache...');

    // Note: We don't clear entire cache to avoid downtime
    // Just re-warm the data which will overwrite existing entries
    return this.warmCache();
  }

  /**
   * Get warming statistics
   */
  getWarmingStats(): WarmingStats | null {
    return this.lastWarmingStats;
  }

  /**
   * Warm a single cache entry
   */
  private async warmSingleCache(strategy: WarmingStrategy): Promise<boolean> {
    try {
      this.logger.debug(`Warming cache: ${strategy.key}`);

      const data = await strategy.fetchFn();

      if (data !== null && data !== undefined) {
        await this.cacheService.set(strategy.key, data, { ttl: strategy.ttl });
        this.logger.debug(`✅ Warmed cache: ${strategy.key}`);
        return true;
      } else {
        this.logger.warn(`No data to warm for: ${strategy.key}`);
        return false;
      }
    } catch (error) {
      this.logger.error(`Failed to warm cache: ${strategy.key}`, error);
      return false;
    }
  }

  /**
   * Define warming strategies for different data types
   */
  private getWarmingStrategies(): WarmingStrategy[] {
    return [
      // Roles (changes rarely, accessed frequently)
      {
        key: 'roles:all',
        ttl: 6 * 60 * 60, // 6 hours
        enabled: true,
        fetchFn: async () => {
          return this.prisma.roles.findMany({
            orderBy: { name: 'asc' },
          });
        },
      },

      // Grade Levels (static reference data)
      {
        key: 'grade-levels:all',
        ttl: 24 * 60 * 60, // 24 hours
        enabled: false, // disabled: school-owned data must not be cached under a school-less key
        fetchFn: async () => {
          return this.prisma.gradeLevels.findMany({
            orderBy: { createdAt: 'asc' },
          });
        },
      },

      // Subjects (static reference data)
      {
        key: 'subjects:all',
        ttl: 24 * 60 * 60, // 24 hours
        enabled: false, // disabled: school-owned data must not be cached under a school-less key
        fetchFn: async () => {
          return this.prisma.subjects.findMany({
            orderBy: { name: 'asc' },
          });
        },
      },

      // Academic Years (changes infrequently)
      {
        key: 'academic-years:all',
        ttl: 1 * 60 * 60, // 1 hour
        enabled: false, // disabled: school-owned data must not be cached under a school-less key
        fetchFn: async () => {
          return this.prisma.academicYears.findMany({
            orderBy: { startDate: 'desc' },
          });
        },
      },

      // Grading Scales (static configuration)
      {
        key: 'grading-scales:all',
        ttl: 24 * 60 * 60, // 24 hours
        enabled: false, // disabled: school-owned data must not be cached under a school-less key
        fetchFn: async () => {
          return this.prisma.gradingScales.findMany({
            include: {
              gradingScaleItems: {
                orderBy: { minScore: 'desc' },
              },
            },
          });
        },
      },

      // Active Schools (for multi-tenant queries)
      {
        key: 'schools:active',
        ttl: 1 * 60 * 60, // 1 hour
        enabled: false, // disabled: school-owned data must not be cached under a school-less key
        fetchFn: async () => {
          return this.prisma.schools.findMany({
            where: {
              status: 'Active',
              isDeleted: false,
            },
            select: {
              id: true,
              name: true,
              nameAr: true,
              status: true,
              logo: true,
            },
          });
        },
      },
    ];
  }

  /**
   * Get empty stats object
   */
  private getEmptyStats(): WarmingStats {
    return {
      totalItems: 0,
      successCount: 0,
      failureCount: 0,
      duration: 0,
      timestamp: new Date(),
    };
  }
}
