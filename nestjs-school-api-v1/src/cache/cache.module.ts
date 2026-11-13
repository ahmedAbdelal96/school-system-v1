/**
 * Cache Module
 *
 * Provides caching functionality using Redis
 * - Centralized cache configuration
 * - Cache service wrapper
 * - Cache interceptors
 * - Cache key management
 * - Cache warming
 *
 * Features:
 * - Redis support with fallback to in-memory cache
 * - Automatic cache warming on startup (production only)
 * - Cache invalidation strategies
 * - Performance monitoring
 */

import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-redis-yet';
import { CacheService } from './cache.service';
import { CacheKeyService } from './cache-key.service';
import { CacheInvalidationStrategy } from './strategies/cache-invalidation.strategy';
import { CacheWarmingService } from './cache-warming.service';

@Global()
@Module({
  imports: [
    NestCacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService): Promise<any> => {
        const nodeEnv = configService.get<string>('NODE_ENV', 'development');
        const useRedis = configService.get<boolean>('REDIS_ENABLED', nodeEnv === 'production');

        // Use Redis in production or if explicitly enabled
        if (useRedis) {
          try {
            return {
              store: await redisStore({
                socket: {
                  host: configService.get<string>('REDIS_HOST', 'localhost'),
                  port: configService.get<number>('REDIS_PORT', 6379),
                },
                password: configService.get<string>('REDIS_PASSWORD'),
                database: configService.get<number>('REDIS_DB', 0),
                ttl: 60 * 1000, // 1 minute default (in milliseconds)
              }),
            };
          } catch (error) {
            console.error('Failed to connect to Redis, falling back to in-memory cache:', error);
            // Fallback to in-memory cache
            return {
              ttl: 60 * 1000, // 1 minute default
              max: 1000, // Maximum number of items
            };
          }
        }

        // Use in-memory cache for development
        return {
          ttl: 60 * 1000, // 1 minute default
          max: 1000, // Maximum number of items
        };
      },
    }),
  ],
  providers: [CacheService, CacheKeyService, CacheInvalidationStrategy, CacheWarmingService],
  exports: [CacheService, CacheKeyService, CacheWarmingService, NestCacheModule],
})
export class CacheModule {}
