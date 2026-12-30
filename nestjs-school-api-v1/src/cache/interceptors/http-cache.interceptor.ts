/**
 * HTTP Cache Interceptor
 *
 * Automatically caches HTTP responses based on:
 * - Request method (GET only)
 * - Request URL
 * - Query parameters
 * - User context (optional)
 *
 * Usage:
 * @UseInterceptors(HttpCacheInterceptor)
 * @CacheTTL(300) // 5 minutes
 * async findAll() { ... }
 */

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { CacheService } from '../cache.service';
import { AppLoggerService } from '../../logger/logger.service';

// Metadata keys
export const CACHE_KEY_METADATA = 'cache:key';
export const CACHE_TTL_METADATA = 'cache:ttl';
export const CACHE_EXCLUDE_METADATA = 'cache:exclude';

@Injectable()
export class HttpCacheInterceptor implements NestInterceptor {
  constructor(
    private readonly cacheService: CacheService,
    private readonly reflector: Reflector,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(HttpCacheInterceptor.name);
  }

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    // Check if caching is excluded for this route
    const isExcluded = this.reflector.get<boolean>(CACHE_EXCLUDE_METADATA, context.getHandler());

    if (isExcluded) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    // Only cache GET requests
    if (request.method !== 'GET') {
      return next.handle();
    }

    // Generate cache key
    const cacheKey = this.getCacheKey(context, request);

    // Get TTL from metadata or use default (60 seconds)
    const ttl = this.reflector.get<number>(CACHE_TTL_METADATA, context.getHandler()) || 60;

    // Try to get from cache
    const cachedResponse = await this.cacheService.get<any>(cacheKey);

    if (cachedResponse !== undefined) {
      // Set cache headers
      response.setHeader('X-Cache', 'HIT');
      response.setHeader('X-Cache-Key', cacheKey);

      this.logger.debug(`Cache HIT for ${cacheKey}`);

      return of(cachedResponse);
    }

    // Cache miss - proceed with request
    response.setHeader('X-Cache', 'MISS');
    response.setHeader('X-Cache-Key', cacheKey);

    this.logger.debug(`Cache MISS for ${cacheKey}`);

    return next.handle().pipe(
      tap(async (responseData) => {
        // Don't cache undefined, null, or StreamableFile
        if (
          responseData === undefined ||
          responseData === null ||
          responseData instanceof StreamableFile
        ) {
          return;
        }

        // Cache the response
        await this.cacheService.set(cacheKey, responseData, { ttl });
        this.logger.debug(`Cached response for ${cacheKey} (TTL: ${ttl}s)`);
      }),
    );
  }

  /**
   * Generate cache key from request
   */
  private getCacheKey(context: ExecutionContext, request: any): string {
    // Check for custom cache key from metadata
    const customKey = this.reflector.get<string>(CACHE_KEY_METADATA, context.getHandler());

    const schoolId = request.effectiveSchoolId ?? request.user?.schoolId ?? 'no-school';
    const scopedUserId = request.user?.id || 'anonymous';

    if (customKey) {
      // Custom keys must never be shared across schools or users.
      return `${customKey}:school:${schoolId}:user:${scopedUserId}`;
    }

    // Generate key from URL and query params
    const url = request.url.split('?')[0];
    const queryParams = request.query;
    const userId = request.user?.id || 'anonymous';

    // Create a deterministic query string
    const sortedQuery = Object.keys(queryParams)
      .sort()
      .map((key) => `${key}=${queryParams[key]}`)
      .join('&');

    const keyParts = ['http', `school:${schoolId}`, `user:${scopedUserId}`, url];

    if (sortedQuery) {
      keyParts.push(sortedQuery);
    }

    // Include user context for personalized endpoints
    if (url.includes('/me') || url.includes('/my-')) {
      keyParts.push(`user:${userId}`);
    }

    return keyParts.join(':');
  }
}
