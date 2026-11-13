/**
 * Performance Monitor Service
 *
 * Comprehensive performance tracking and monitoring service that collects:
 * - HTTP request/response metrics (latency, status codes, endpoints)
 * - Database query performance (execution time, slow queries, N+1 detection)
 * - Cache hit/miss rates
 * - System resource usage (CPU, memory)
 * - Error rates and types
 *
 * Features:
 * - Real-time metrics collection
 * - Percentile calculations (p95, p99)
 * - Automatic health status detection
 * - Periodic reporting in production
 * - Memory-efficient circular buffers
 */

import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLoggerService } from '../../logger/logger.service';
import * as os from 'os';

interface HttpMetric {
  method: string;
  path: string;
  statusCode: number;
  duration: number;
  timestamp: Date;
}

interface DatabaseMetric {
  query: string;
  duration: number;
  timestamp: Date;
}

interface CacheMetric {
  operation: 'hit' | 'miss' | 'set' | 'del';
  key: string;
  timestamp: Date;
}

interface ErrorMetric {
  type: string;
  message: string;
  stack?: string;
  timestamp: Date;
}

export interface PerformanceMetrics {
  http: {
    totalRequests: number;
    successCount: number;
    failureCount: number;
    averageResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
  };
  database: {
    totalQueries: number;
    slowQueryCount: number;
    averageQueryTime: number;
    nPlusOneDetections: number;
  };
  cache: {
    hits: number;
    misses: number;
    hitRate: number;
    totalKeys: number;
  };
  system: {
    cpuUsage: number;
    memoryUsage: number;
    freeMemory: number;
    uptime: number;
  };
  errors: {
    totalErrors: number;
    errorRate: number;
    errorsByType: Record<string, number>;
  };
}

@Injectable()
export class PerformanceMonitorService implements OnModuleInit {
  private httpMetrics: HttpMetric[] = [];
  private databaseMetrics: DatabaseMetric[] = [];
  private cacheMetrics: CacheMetric[] = [];
  private errorMetrics: ErrorMetric[] = [];

  // Circular buffer size limits
  private readonly MAX_HTTP_METRICS = 10000;
  private readonly MAX_DB_METRICS = 5000;
  private readonly MAX_CACHE_METRICS = 5000;
  private readonly MAX_ERROR_METRICS = 1000;

  // Slow query threshold (milliseconds)
  private readonly SLOW_QUERY_THRESHOLD = 100;

  // N+1 detection threshold
  private readonly N_PLUS_ONE_THRESHOLD = 10;

  private startTime: Date = new Date();
  private reportingInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(PerformanceMonitorService.name);
  }

  async onModuleInit() {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    if (nodeEnv === 'production') {
      // Start periodic reporting in production
      this.startPeriodicReporting();
    }

    this.logger.log('Performance monitoring initialized');
  }

  /**
   * Track HTTP request
   */
  trackRequest(metric: Omit<HttpMetric, 'timestamp'>): void {
    this.httpMetrics.push({
      ...metric,
      timestamp: new Date(),
    });

    // Maintain circular buffer
    if (this.httpMetrics.length > this.MAX_HTTP_METRICS) {
      this.httpMetrics.shift();
    }

    // Log slow requests
    if (metric.duration > 1000) {
      this.logger.warn(
        `Slow request detected: ${metric.method} ${metric.path} (${metric.duration}ms)`,
      );
    }
  }

  /**
   * Track database query
   */
  trackDatabaseQuery(query: string, duration: number): void {
    this.databaseMetrics.push({
      query,
      duration,
      timestamp: new Date(),
    });

    // Maintain circular buffer
    if (this.databaseMetrics.length > this.MAX_DB_METRICS) {
      this.databaseMetrics.shift();
    }

    // Log slow queries
    if (duration > this.SLOW_QUERY_THRESHOLD) {
      this.logger.warn(`Slow query detected: ${query.substring(0, 100)}... (${duration}ms)`);
    }

    // Detect potential N+1 queries
    this.detectNPlusOne(query);
  }

  /**
   * Track cache operation
   */
  trackCacheHit(key: string): void {
    this.trackCacheOperation('hit', key);
  }

  trackCacheMiss(key: string): void {
    this.trackCacheOperation('miss', key);
  }

  private trackCacheOperation(operation: 'hit' | 'miss' | 'set' | 'del', key: string): void {
    this.cacheMetrics.push({
      operation,
      key,
      timestamp: new Date(),
    });

    // Maintain circular buffer
    if (this.cacheMetrics.length > this.MAX_CACHE_METRICS) {
      this.cacheMetrics.shift();
    }
  }

  /**
   * Track error
   */
  trackError(error: Error | any, type: string = 'unknown'): void {
    this.errorMetrics.push({
      type,
      message: error.message || 'Unknown error',
      stack: error.stack,
      timestamp: new Date(),
    });

    // Maintain circular buffer
    if (this.errorMetrics.length > this.MAX_ERROR_METRICS) {
      this.errorMetrics.shift();
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    return {
      http: this.getHttpMetrics(),
      database: this.getDatabaseMetrics(),
      cache: this.getCacheMetrics(),
      system: this.getSystemMetrics(),
      errors: this.getErrorMetrics(),
    };
  }

  /**
   * Get health status
   */
  getHealthStatus(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: Record<string, boolean>;
    metrics: PerformanceMetrics;
  } {
    const metrics = this.getMetrics();
    const checks = {
      httpResponseTime: metrics.http.p95ResponseTime < 500,
      errorRate: metrics.errors.errorRate < 0.05, // 5%
      cacheHitRate: metrics.cache.hitRate > 0.5, // 50%
      slowQueries: metrics.database.slowQueryCount < 10,
    };

    const healthyChecks = Object.values(checks).filter((v) => v).length;
    const totalChecks = Object.values(checks).length;

    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (healthyChecks === totalChecks) {
      status = 'healthy';
    } else if (healthyChecks >= totalChecks / 2) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }

    return { status, checks, metrics };
  }

  /**
   * Get slowest endpoints
   */
  getSlowestEndpoints(limit: number = 10): Array<{
    path: string;
    method: string;
    averageDuration: number;
    count: number;
  }> {
    const endpointMap = new Map<string, { durations: number[]; method: string }>();

    this.httpMetrics.forEach((metric) => {
      const key = `${metric.method} ${metric.path}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, { durations: [], method: metric.method });
      }
      endpointMap.get(key)!.durations.push(metric.duration);
    });

    const results = Array.from(endpointMap.entries())
      .map(([path, data]) => ({
        path,
        method: data.method,
        averageDuration: data.durations.reduce((a, b) => a + b, 0) / data.durations.length,
        count: data.durations.length,
      }))
      .sort((a, b) => b.averageDuration - a.averageDuration)
      .slice(0, limit);

    return results;
  }

  /**
   * Get most called endpoints
   */
  getMostCalledEndpoints(limit: number = 10): Array<{
    path: string;
    method: string;
    count: number;
    averageDuration: number;
  }> {
    const endpointMap = new Map<string, { count: number; totalDuration: number; method: string }>();

    this.httpMetrics.forEach((metric) => {
      const key = `${metric.method} ${metric.path}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, { count: 0, totalDuration: 0, method: metric.method });
      }
      const data = endpointMap.get(key)!;
      data.count++;
      data.totalDuration += metric.duration;
    });

    const results = Array.from(endpointMap.entries())
      .map(([path, data]) => ({
        path,
        method: data.method,
        count: data.count,
        averageDuration: data.totalDuration / data.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return results;
  }

  /**
   * Get comprehensive performance report
   */
  getPerformanceReport(): any {
    return {
      summary: this.getMetrics(),
      health: this.getHealthStatus(),
      slowestEndpoints: this.getSlowestEndpoints(10),
      mostCalledEndpoints: this.getMostCalledEndpoints(10),
      uptime: Math.floor((Date.now() - this.startTime.getTime()) / 1000),
      reportTimestamp: new Date(),
    };
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.httpMetrics = [];
    this.databaseMetrics = [];
    this.cacheMetrics = [];
    this.errorMetrics = [];
    this.startTime = new Date();
    this.logger.log('Performance metrics reset');
  }

  // Private helper methods

  private getHttpMetrics() {
    const total = this.httpMetrics.length;
    const successCount = this.httpMetrics.filter((m) => m.statusCode < 400).length;
    const durations = this.httpMetrics.map((m) => m.duration).sort((a, b) => a - b);

    return {
      totalRequests: total,
      successCount,
      failureCount: total - successCount,
      averageResponseTime: this.calculateAverage(durations),
      p95ResponseTime: this.calculatePercentile(durations, 95),
      p99ResponseTime: this.calculatePercentile(durations, 99),
    };
  }

  private getDatabaseMetrics() {
    const total = this.databaseMetrics.length;
    const slowQueries = this.databaseMetrics.filter((m) => m.duration > this.SLOW_QUERY_THRESHOLD);
    const durations = this.databaseMetrics.map((m) => m.duration);

    return {
      totalQueries: total,
      slowQueryCount: slowQueries.length,
      averageQueryTime: this.calculateAverage(durations),
      nPlusOneDetections: this.detectAllNPlusOne(),
    };
  }

  private getCacheMetrics() {
    const hits = this.cacheMetrics.filter((m) => m.operation === 'hit').length;
    const misses = this.cacheMetrics.filter((m) => m.operation === 'miss').length;
    const total = hits + misses;

    return {
      hits,
      misses,
      hitRate: total > 0 ? hits / total : 0,
      totalKeys: this.cacheMetrics.length,
    };
  }

  private getSystemMetrics() {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();

    return {
      cpuUsage: cpus.length > 0 ? cpus[0].times.user / cpus[0].times.idle : 0,
      memoryUsage: ((totalMem - freeMem) / totalMem) * 100,
      freeMemory: freeMem / 1024 / 1024, // MB
      uptime: os.uptime(),
    };
  }

  private getErrorMetrics() {
    const total = this.errorMetrics.length;
    const httpTotal = this.httpMetrics.length;
    const errorsByType: Record<string, number> = {};

    this.errorMetrics.forEach((error) => {
      errorsByType[error.type] = (errorsByType[error.type] || 0) + 1;
    });

    return {
      totalErrors: total,
      errorRate: httpTotal > 0 ? total / httpTotal : 0,
      errorsByType,
    };
  }

  private calculateAverage(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  }

  private calculatePercentile(sortedNumbers: number[], percentile: number): number {
    if (sortedNumbers.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedNumbers.length) - 1;
    return sortedNumbers[Math.max(0, index)] || 0;
  }

  private detectNPlusOne(query: string): void {
    // Simple N+1 detection: check for rapid similar queries
    const recentQueries = this.databaseMetrics.slice(-this.N_PLUS_ONE_THRESHOLD);
    const similarQueries = recentQueries.filter(
      (m) => m.query.substring(0, 50) === query.substring(0, 50),
    );

    if (similarQueries.length >= this.N_PLUS_ONE_THRESHOLD) {
      this.logger.warn(`Potential N+1 query detected: ${query.substring(0, 100)}...`);
    }
  }

  private detectAllNPlusOne(): number {
    // Count total N+1 patterns
    const count = 0;
    const queryPatterns = new Map<string, number>();

    this.databaseMetrics.forEach((metric) => {
      const pattern = metric.query.substring(0, 50);
      queryPatterns.set(pattern, (queryPatterns.get(pattern) || 0) + 1);
    });

    queryPatterns.forEach((count) => {
      if (count >= this.N_PLUS_ONE_THRESHOLD) {
        count++;
      }
    });

    return count;
  }

  private startPeriodicReporting(): void {
    // Report every 5 minutes in production
    this.reportingInterval = setInterval(
      () => {
        const report = this.getPerformanceReport();
        this.logger.log('📊 Performance Report:', JSON.stringify(report.summary, null, 2));
      },
      5 * 60 * 1000,
    );
  }

  onModuleDestroy() {
    if (this.reportingInterval) {
      clearInterval(this.reportingInterval);
    }
  }
}
