/**
 * Common Module
 *
 * Provides common services, controllers, and utilities used across the application:
 * - Performance monitoring
 * - Middleware and interceptors
 * - Shared utilities
 */

import { Module, Global } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PerformanceMonitorService } from './services/performance-monitor.service';
import { PerformanceController } from './controllers/performance.controller';
import { PerformanceTrackingInterceptor } from './interceptors/performance-tracking.interceptor';
import { CacheControlInterceptor } from './interceptors/cache-control.interceptor';

@Global()
@Module({
  providers: [
    PerformanceMonitorService,
    // Global interceptors
    {
      provide: APP_INTERCEPTOR,
      useClass: PerformanceTrackingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: CacheControlInterceptor,
    },
  ],
  controllers: [PerformanceController],
  exports: [PerformanceMonitorService],
})
export class CommonModule {}
