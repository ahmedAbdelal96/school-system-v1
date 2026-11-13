/**
 * Performance Controller
 *
 * Provides API endpoints to monitor system performance:
 * - GET /api/performance/metrics - Current performance metrics
 * - GET /api/performance/health - Health status check
 * - GET /api/performance/slowest - Slowest endpoints
 * - GET /api/performance/most-called - Most frequently called endpoints
 * - GET /api/performance/report - Comprehensive performance report
 * - POST /api/performance/reset - Reset metrics
 *
 * Security: Protected by JWT authentication and admin role
 */

import { Controller, Get, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Auth } from '../../modules/platform/auth/decorators/auth.decorator';
import { PerformanceMonitorService } from '../services/performance-monitor.service';

@ApiTags('Performance Monitoring')
@ApiBearerAuth()
@Auth({ roles: ['Superadmin', 'ITSupport'] })
@Controller('api/performance')
export class PerformanceController {
  constructor(private readonly performanceMonitor: PerformanceMonitorService) {}

  @Get('metrics')
  @ApiOperation({
    summary: 'Get current performance metrics',
    description:
      'Returns comprehensive performance metrics including HTTP, database, cache, system, and error statistics',
  })
  @ApiResponse({
    status: 200,
    description: 'Performance metrics retrieved successfully',
  })
  getMetrics() {
    return {
      success: true,
      data: this.performanceMonitor.getMetrics(),
    };
  }

  @Get('health')
  @ApiOperation({
    summary: 'Get system health status',
    description: 'Returns health status based on performance thresholds',
  })
  @ApiResponse({
    status: 200,
    description: 'Health status retrieved successfully',
  })
  getHealthStatus() {
    return {
      success: true,
      data: this.performanceMonitor.getHealthStatus(),
    };
  }

  @Get('slowest')
  @ApiOperation({
    summary: 'Get slowest endpoints',
    description: 'Returns the top 10 slowest API endpoints by average response time',
  })
  @ApiResponse({
    status: 200,
    description: 'Slowest endpoints retrieved successfully',
  })
  getSlowestEndpoints() {
    return {
      success: true,
      data: this.performanceMonitor.getSlowestEndpoints(10),
    };
  }

  @Get('most-called')
  @ApiOperation({
    summary: 'Get most frequently called endpoints',
    description: 'Returns the top 10 most frequently called API endpoints',
  })
  @ApiResponse({
    status: 200,
    description: 'Most called endpoints retrieved successfully',
  })
  getMostCalledEndpoints() {
    return {
      success: true,
      data: this.performanceMonitor.getMostCalledEndpoints(10),
    };
  }

  @Get('report')
  @ApiOperation({
    summary: 'Get comprehensive performance report',
    description:
      'Returns a detailed performance report including metrics, health status, and endpoint statistics',
  })
  @ApiResponse({
    status: 200,
    description: 'Performance report generated successfully',
  })
  getPerformanceReport() {
    return {
      success: true,
      data: this.performanceMonitor.getPerformanceReport(),
    };
  }

  @Post('reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset performance metrics',
    description: 'Clears all collected performance metrics and starts fresh',
  })
  @ApiResponse({
    status: 200,
    description: 'Performance metrics reset successfully',
  })
  resetMetrics() {
    this.performanceMonitor.reset();
    return {
      success: true,
      message: 'Performance metrics have been reset',
    };
  }
}
