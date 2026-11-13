import { Injectable } from '@nestjs/common';
import { WorkloadAnalyticsDto, EmployeeWorkItemDto } from '../dto/employee-command.dto';

@Injectable()
export class WorkloadAnalyticsService {
  /**
   * Compute personal workday execution telemetry and progress percentage
   */
  calculateWorkloadAnalytics(items: EmployeeWorkItemDto[], baseEffectiveness: number = 92.5): WorkloadAnalyticsDto {
    const totalPendingTasks = items.filter((i) => i.bucket !== 'COMPLETED').length;
    const criticalTasksCount = items.filter((i) => i.bucket === 'CRITICAL').length;
    const completedTodayCount = items.filter((i) => i.bucket === 'COMPLETED').length;

    const totalTasks = totalPendingTasks + completedTodayCount;
    const workdayProgressPct =
      totalTasks > 0 ? Math.round((completedTodayCount / totalTasks) * 1000) / 10 : 100;

    // Average simulated response speed
    const avgResponseSpeedMinutes = criticalTasksCount > 0 ? 25 : 40;

    return {
      totalPendingTasks,
      criticalTasksCount,
      completedTodayCount,
      avgResponseSpeedMinutes,
      workdayProgressPct,
      personalEffectivenessScore: baseEffectiveness,
    };
  }
}
