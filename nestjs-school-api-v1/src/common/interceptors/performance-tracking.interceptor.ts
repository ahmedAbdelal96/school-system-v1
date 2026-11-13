/**
 * Performance Tracking Interceptor
 *
 * Automatically tracks HTTP request performance metrics
 * for all requests passing through the application
 */

import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { PerformanceMonitorService } from '../services/performance-monitor.service';

@Injectable()
export class PerformanceTrackingInterceptor implements NestInterceptor {
  constructor(private readonly performanceMonitor: PerformanceMonitorService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest();
    const response = httpContext.getResponse();

    const startTime = Date.now();
    const method = request.method;
    const path = request.path || request.url;

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        const statusCode = response.statusCode;

        this.performanceMonitor.trackRequest({
          method,
          path,
          statusCode,
          duration,
        });
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        const statusCode = response.statusCode || 500;

        this.performanceMonitor.trackRequest({
          method,
          path,
          statusCode,
          duration,
        });

        this.performanceMonitor.trackError(error, error.constructor.name);

        throw error;
      }),
    );
  }
}
