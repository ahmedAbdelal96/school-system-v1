import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RateLimitsService } from './rate-limits.service';
import { RateLimitType } from './entities/rate-limit.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, AuditEntity } from '../audit-logs/dto';

/**
 * Rate Limit Guard
 * Automatically applies rate limiting based on configured policies
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly rateLimitsService: RateLimitsService,
    private readonly reflector: Reflector,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const ip = this.getClientIP(request);
    const endpoint = request.route?.path;

    // Check if rate limiting is enabled for this endpoint
    const skipRateLimit = this.reflector.getAllAndOverride<boolean>('skipRateLimit', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipRateLimit) {
      return true;
    }

    // Determine what rate limits to check based on endpoint type
    const rateLimitTypes = this.determineRateLimitTypes(endpoint, user, request);

    // Check each applicable rate limit
    for (const { type, key } of rateLimitTypes) {
      try {
        const isAllowed = await this.rateLimitsService.checkLimit(key, type);

        if (!isAllowed) {
          // Log the violation attempt
          console.warn(`Rate limit exceeded for ${type}:${key} from IP: ${ip}`);

          // Audit log for security violation
          try {
            await this.auditLogsService.createAuditLog({
              action: AuditAction.RATE_LIMIT_EXCEEDED,
              entity: AuditEntity.SECURITY,
              entityId: `${type}:${key}`,
              userId: request.user?.id || undefined,
              schoolId: request.user?.schoolId || undefined,
              ipAddress: ip,
              userAgent: request.headers['user-agent'],
              metadata: {
                endpoint: request.route?.path,
                method: request.method,
                type,
                key,
                description: 'Rate limit exceeded - request blocked',
              },
            });
          } catch (auditError) {
            // Don't fail the rate limit check if audit logging fails
            console.error('Failed to log rate limit violation:', auditError.message);
          }

          throw new HttpException(
            {
              statusCode: HttpStatus.TOO_MANY_REQUESTS,
              message: 'Too many requests',
              error: 'Rate Limit Exceeded',
              details: {
                type,
                key,
                retryAfter: this.getRetryAfter(key, type),
              },
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      } catch (error) {
        // If it's already an HttpException from rate limiting, re-throw it
        if (error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS) {
          throw error;
        }

        // For other errors, allow the request to proceed to avoid blocking legitimate traffic
        console.error(`Rate limit check failed for ${type}:${key}:`, error.message);
      }
    }

    return true;
  }

  /**
   * Determine which rate limits to apply based on endpoint and user
   */
  private determineRateLimitTypes(
    endpoint: string,
    user: any,
    request: any,
  ): Array<{ type: RateLimitType; key: string }> {
    const types: Array<{ type: RateLimitType; key: string }> = [];

    // Always check IP-based limits
    const ip = this.getClientIP(request);
    if (ip && ip !== 'unknown') {
      types.push({
        type: RateLimitType.IP,
        key: `ip:${ip}`,
      });
    }

    // Check user-based limits if user is authenticated
    if (user?.id) {
      types.push({
        type: RateLimitType.USER,
        key: `user:${user.id}`,
      });
    }

    // Check endpoint-based limits for sensitive endpoints
    if (this.isSensitiveEndpoint(endpoint)) {
      types.push({
        type: RateLimitType.ENDPOINT,
        key: `endpoint:${endpoint}`,
      });
    }

    // Check school-based limits if user belongs to a school
    if (user?.schoolId) {
      types.push({
        type: RateLimitType.SCHOOL,
        key: `school:${user.schoolId}`,
      });
    }

    return types;
  }

  /**
   * Check if endpoint is sensitive and needs stricter rate limiting
   */
  private isSensitiveEndpoint(endpoint: string): boolean {
    const sensitiveEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/users/change-password',
    ];

    return sensitiveEndpoints.some((sensitive) => endpoint.includes(sensitive));
  }

  /**
   * Get client IP address from request
   */
  private getClientIP(request: any): string {
    const xForwardedFor = request.headers['x-forwarded-for'];
    if (xForwardedFor) {
      // Take the first IP if there are multiple
      return xForwardedFor.split(',')[0].trim();
    }

    const xRealIP = request.headers['x-real-ip'];
    if (xRealIP) {
      return xRealIP;
    }

    // Fall back to connection remote address
    return (
      request.connection?.remoteAddress ||
      request.socket?.remoteAddress ||
      request.connection?.socket?.remoteAddress ||
      'unknown'
    );
  }

  /**
   * Get retry-after time for rate limited requests
   */
  private async getRetryAfter(key: string, type: RateLimitType): Promise<number> {
    try {
      const status = await this.rateLimitsService.getStatus(key);
      return status?.resetIn || 60; // Default 60 seconds
    } catch {
      return 60; // Default fallback
    }
  }
}
