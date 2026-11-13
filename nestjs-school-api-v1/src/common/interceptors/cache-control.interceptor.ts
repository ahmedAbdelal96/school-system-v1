/**
 * Cache Control Interceptor
 *
 * Applies cache control headers based on @CacheControl() decorator
 * Works in conjunction with CacheControlMiddleware for fine-grained control
 */

import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import {
  CACHE_CONTROL_METADATA,
  CacheControlOptions,
  buildCacheControlHeader,
} from '../middleware/cache-control.middleware';

@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest();
    const response = httpContext.getResponse();

    // Only apply to GET requests
    if (request.method !== 'GET') {
      return next.handle();
    }

    // Get cache control options from decorator
    const cacheOptions = this.reflector.getAllAndOverride<CacheControlOptions>(
      CACHE_CONTROL_METADATA,
      [context.getHandler(), context.getClass()],
    );

    if (cacheOptions) {
      return next.handle().pipe(
        tap(() => {
          // Set Cache-Control header
          const cacheControlValue = buildCacheControlHeader(cacheOptions);
          response.setHeader('Cache-Control', cacheControlValue);

          // Set Vary header
          response.setHeader('Vary', 'Accept-Encoding, Authorization');
        }),
      );
    }

    return next.handle();
  }
}
