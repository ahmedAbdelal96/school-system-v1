/**
 * Cache Control Middleware
 *
 * Automatically sets appropriate HTTP cache headers for different types of responses:
 * - Static assets: Long-term caching (1 year)
 * - Reference data: Medium-term caching with revalidation
 * - User data: Short-term caching with must-revalidate
 * - Frequently changing data: Minimal caching with stale-while-revalidate
 *
 * Benefits:
 * - Reduces server load by enabling browser/CDN caching
 * - Improves perceived performance for end users
 * - Balances freshness and performance
 *
 * Usage:
 * Apply globally in main.ts or use @CacheControl() decorator for specific routes
 */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Cache control options
 */
export interface CacheControlOptions {
  /** Max age in seconds */
  maxAge?: number;
  /** S-maxage for shared caches (CDN) */
  sMaxAge?: number;
  /** Whether cache is public (shareable) or private (user-specific) */
  public?: boolean;
  /** Require revalidation */
  mustRevalidate?: boolean;
  /** Allow serving stale content while revalidating */
  staleWhileRevalidate?: number;
  /** Allow serving stale content if error occurs */
  staleIfError?: number;
  /** No cache at all */
  noCache?: boolean;
  /** No store (don't save to disk) */
  noStore?: boolean;
}

/**
 * Default cache strategies for different content types
 */
const CACHE_STRATEGIES = {
  // Static assets (images, fonts, etc.)
  STATIC_ASSETS: {
    maxAge: 31536000, // 1 year
    public: true,
  },

  // Reference data (rarely changes)
  REFERENCE_DATA: {
    maxAge: 3600, // 1 hour
    public: false,
    staleWhileRevalidate: 600, // 10 minutes
  },

  // User-specific data
  USER_DATA: {
    maxAge: 300, // 5 minutes
    public: false,
    mustRevalidate: true,
  },

  // Frequently changing data
  DYNAMIC_DATA: {
    maxAge: 30, // 30 seconds
    public: false,
    staleWhileRevalidate: 60, // 1 minute
  },

  // No caching
  NO_CACHE: {
    noCache: true,
    noStore: true,
  },
} as const;

/**
 * Build Cache-Control header value from options
 */
export function buildCacheControlHeader(options: CacheControlOptions): string {
  const directives: string[] = [];

  if (options.noCache) {
    directives.push('no-cache');
  }

  if (options.noStore) {
    directives.push('no-store');
  }

  // If no-cache or no-store, don't add other directives
  if (options.noCache || options.noStore) {
    return directives.join(', ');
  }

  // Public or private
  if (options.public) {
    directives.push('public');
  } else {
    directives.push('private');
  }

  // Max age
  if (options.maxAge !== undefined) {
    directives.push(`max-age=${options.maxAge}`);
  }

  // S-maxage
  if (options.sMaxAge !== undefined) {
    directives.push(`s-maxage=${options.sMaxAge}`);
  }

  // Must revalidate
  if (options.mustRevalidate) {
    directives.push('must-revalidate');
  }

  // Stale while revalidate
  if (options.staleWhileRevalidate !== undefined) {
    directives.push(`stale-while-revalidate=${options.staleWhileRevalidate}`);
  }

  // Stale if error
  if (options.staleIfError !== undefined) {
    directives.push(`stale-if-error=${options.staleIfError}`);
  }

  return directives.join(', ');
}

/**
 * Cache Control Middleware
 */
@Injectable()
export class CacheControlMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const path = req.path;
    const method = req.method;

    // Only apply caching to GET requests
    if (method !== 'GET') {
      return next();
    }

    let cacheOptions: CacheControlOptions;

    // Determine cache strategy based on path
    if (this.isStaticAsset(path)) {
      cacheOptions = CACHE_STRATEGIES.STATIC_ASSETS;
    } else if (this.isReferenceData(path)) {
      cacheOptions = CACHE_STRATEGIES.REFERENCE_DATA;
    } else if (this.isUserData(path)) {
      cacheOptions = CACHE_STRATEGIES.USER_DATA;
    } else if (this.isDynamicData(path)) {
      cacheOptions = CACHE_STRATEGIES.DYNAMIC_DATA;
    } else {
      // Default: minimal caching
      cacheOptions = CACHE_STRATEGIES.DYNAMIC_DATA;
    }

    // Set Cache-Control header
    const cacheControlValue = buildCacheControlHeader(cacheOptions);
    res.setHeader('Cache-Control', cacheControlValue);

    // Set Vary header to avoid cache collisions
    res.setHeader('Vary', 'Accept-Encoding, Authorization');

    next();
  }

  /**
   * Check if path is for static assets
   */
  private isStaticAsset(path: string): boolean {
    return (
      path.startsWith('/uploads/') ||
      path.startsWith('/static/') ||
      /\.(jpg|jpeg|png|gif|ico|css|js|woff|woff2|ttf|svg)$/i.test(path)
    );
  }

  /**
   * Check if path is for reference data
   */
  private isReferenceData(path: string): boolean {
    return (
      path.includes('/roles') ||
      path.includes('/permissions') ||
      path.includes('/grade-levels') ||
      path.includes('/subjects') ||
      path.includes('/grading-scales')
    );
  }

  /**
   * Check if path is for user-specific data
   */
  private isUserData(path: string): boolean {
    return path.includes('/users/') || path.includes('/profile') || path.includes('/me');
  }

  /**
   * Check if path is for dynamic data
   */
  private isDynamicData(path: string): boolean {
    return (
      path.includes('/attendance') ||
      path.includes('/grades') ||
      path.includes('/exams') ||
      path.includes('/notifications')
    );
  }
}

/**
 * Decorator to set custom cache control on specific routes
 */
export const CACHE_CONTROL_METADATA = 'cache-control';

export function CacheControl(options: CacheControlOptions) {
  return (target: any, propertyKey?: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) {
      // Method decorator
      Reflect.defineMetadata(CACHE_CONTROL_METADATA, options, descriptor.value);
      return descriptor;
    }
    // Class decorator
    Reflect.defineMetadata(CACHE_CONTROL_METADATA, options, target);
    return target;
  };
}

// Export cache strategies for reuse
export { CACHE_STRATEGIES };
