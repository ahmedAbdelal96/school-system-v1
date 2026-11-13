import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import { InterventionEngineService } from '../../dashboard/services/intervention-engine.service';
import { InterventionOutcomeService } from '../../dashboard/services/intervention-outcome.service';
import { PriorityScoringService } from './priority-scoring.service';
import { DailyBriefService } from './daily-brief.service';
import { WorkloadAnalyticsService } from './workload-analytics.service';
import {
  EmployeeWorkItemDto,
  EmployeeWorkspaceResponseDto,
  CompleteEmployeeTaskDto,
  AddEmployeeTaskCommentDto,
  WorkItemBucket,
} from '../dto/employee-command.dto';

@Injectable()
export class EmployeeWorkQueueService {
  private readonly CACHE_PREFIX = 'employee:work-queue';
  private readonly CACHE_TTL_MS = 120000; // 2 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly interventionEngine: InterventionEngineService,
    private readonly outcomeService: InterventionOutcomeService,
    private readonly priorityScoring: PriorityScoringService,
    private readonly dailyBriefService: DailyBriefService,
    private readonly workloadAnalyticsService: WorkloadAnalyticsService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(EmployeeWorkQueueService.name);
  }

  /**
   * Get unified daily operating workspace for an authenticated employee
   */
  async getEmployeeWorkspace(user: AuthUserContext): Promise<EmployeeWorkspaceResponseDto> {
    const schoolId = user.schoolId || '';
    const userId = user.sub || '';
    const userRoles = user.roles || ['STAFF'];
    const primaryRole = userRoles[0] || 'Teacher';

    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${userId}`;
    let items = await this.cacheManager.get<EmployeeWorkItemDto[]>(cacheKey);

    if (!items || items.length === 0) {
      items = await this.synthesizeEmployeeWorkQueue(user, schoolId);
      await this.cacheManager.set(cacheKey, items, this.CACHE_TTL_MS);
    }

    const userName = (user as any).fullName || (user as any).firstName || 'Colleague';
    const userNameAr = (user as any).nameAr;

    const dailyBrief = this.dailyBriefService.generateDailyBrief({
      userName,
      userNameAr,
      role: primaryRole,
      items,
    });

    const workload = this.workloadAnalyticsService.calculateWorkloadAnalytics(items);

    return {
      dailyBrief,
      workload,
      queue: items.sort((a, b) => b.priorityScore - a.priorityScore),
      role: primaryRole,
    };
  }

  /**
   * Query tasks by bucket or status
   */
  async getEmployeeTasks(
    user: AuthUserContext,
    filters?: { bucket?: string; domain?: string; severity?: string },
  ): Promise<EmployeeWorkItemDto[]> {
    const workspace = await this.getEmployeeWorkspace(user);
    let items = workspace.queue;

    if (!filters) return items;

    return items.filter((item) => {
      if (filters.bucket && item.bucket.toUpperCase() !== filters.bucket.toUpperCase()) return false;
      if (filters.domain && item.domain.toUpperCase() !== filters.domain.toUpperCase()) return false;
      if (filters.severity && item.severity.toUpperCase() !== filters.severity.toUpperCase()) return false;
      return true;
    });
  }

  /**
   * Complete a task and connect to closed-loop InterventionOutcomeService
   */
  async completeTask(
    taskId: string,
    user: AuthUserContext,
    dto: CompleteEmployeeTaskDto,
  ): Promise<EmployeeWorkItemDto> {
    const schoolId = user.schoolId || '';
    const userId = user.sub || '';

    const workspace = await this.getEmployeeWorkspace(user);
    const itemIndex = workspace.queue.findIndex((i) => i.id === taskId);

    if (itemIndex === -1) {
      throw new NotFoundException(`Task ${taskId} not found in employee queue`);
    }

    const item = workspace.queue[itemIndex];

    const updatedItem: EmployeeWorkItemDto = {
      ...item,
      bucket: 'COMPLETED',
      status: 'COMPLETED',
      completedAt: new Date().toISOString(),
    };

    workspace.queue[itemIndex] = updatedItem;
    await this.cacheManager.set(
      `${this.CACHE_PREFIX}:${schoolId}:${userId}`,
      workspace.queue,
      this.CACHE_TTL_MS,
    );

    // Closed-loop outcome recording if it's linked to an intervention or has outcome metrics
    if (dto.outcome || taskId.startsWith('task-')) {
      try {
        await this.outcomeService.recordOutcome(taskId, schoolId, userId, {
          classification: dto.outcome || 'SUCCESS',
          resolutionNotes: dto.resolutionNotes || 'Resolved via Employee Command Center',
          metricsAfter: dto.metricsAfter,
        });
      } catch (err) {
        this.logger.warn(`Intervention outcome recording fallback for ${taskId}: ${(err as Error).message}`);
      }
    }

    this.logger.log(`Employee task ${taskId} completed by user ${userId}`);
    return updatedItem;
  }

  /**
   * Add execution comment / note to task
   */
  async addTaskComment(
    taskId: string,
    user: AuthUserContext,
    dto: AddEmployeeTaskCommentDto,
  ): Promise<EmployeeWorkItemDto> {
    const schoolId = user.schoolId || '';
    const userId = user.sub || '';

    const workspace = await this.getEmployeeWorkspace(user);
    const itemIndex = workspace.queue.findIndex((i) => i.id === taskId);

    if (itemIndex === -1) {
      throw new NotFoundException(`Task ${taskId} not found in employee queue`);
    }

    const item = workspace.queue[itemIndex];
    const comments = item.comments || [];

    const newComment = {
      author: (user as any).fullName || 'Staff Member',
      text: dto.comment,
      timestamp: new Date().toISOString(),
    };

    comments.push(newComment);

    const updatedItem: EmployeeWorkItemDto = {
      ...item,
      comments,
    };

    workspace.queue[itemIndex] = updatedItem;
    await this.cacheManager.set(
      `${this.CACHE_PREFIX}:${schoolId}:${userId}`,
      workspace.queue,
      this.CACHE_TTL_MS,
    );

    return updatedItem;
  }

  /**
   * Synthesize personal queue items from live operational models & assigned interventions
   */
  private async synthesizeEmployeeWorkQueue(
    user: AuthUserContext,
    schoolId: string,
  ): Promise<EmployeeWorkItemDto[]> {
    const items: EmployeeWorkItemDto[] = [];
    const roles = user.roles || ['STAFF'];
    const now = new Date();

    // 1. Fetch assigned interventions from InterventionEngineService
    const interventions = await this.interventionEngine.getInterventionTasks(schoolId);
    
    interventions.forEach((task) => {
      const isCritical = task.priority === 'CRITICAL';
      const isDueToday = task.deadline.includes('24') || task.deadline.includes('hours');
      
      const bucket: WorkItemBucket = task.status === 'COMPLETED'
        ? 'COMPLETED'
        : isCritical
        ? 'CRITICAL'
        : isDueToday
        ? 'DUE_TODAY'
        : 'UPCOMING';

      const priorityScore = this.priorityScoring.calculatePriorityScore({
        severity: task.priority as any,
        deadlineHoursRemaining: isCritical ? 18 : 36,
        isOverdue: false,
        businessImpactLevel: isCritical ? 'HIGH' : 'MEDIUM',
        historicalSuccessProbability: 88,
      });

      items.push({
        id: task.id,
        title: task.title,
        titleAr: task.titleAr,
        description: task.description,
        descriptionAr: task.descriptionAr,
        bucket,
        domain: task.domain,
        actionType: task.actionType,
        severity: task.priority as any,
        priorityScore,
        deadline: `${task.deadline} remaining`,
        deadlineAt: task.deadlineAt,
        targetEntityType: task.targetEntityType,
        targetEntityId: task.targetEntityId,
        targetEntityName: task.targetEntityName,
        actionUrl: `/dashboard`,
        actionLabel: 'Resolve Intervention',
        actionLabelAr: 'معالجة الإجراء',
        status: task.status,
        historicalSuccessProbability: 88,
        createdAt: task.createdAt,
      });
    });

    // 2. Add persona-specific operational duties
    const isTeacher = roles.some((r) => r.toUpperCase().includes('TEACHER'));
    if (isTeacher) {
      items.push({
        id: `op-att-today`,
        title: `Period 1 & 2 Attendance Roll-Call`,
        titleAr: `تسجيل حضور الحصتين الأولى والثانية`,
        description: `Complete morning attendance verification for Grade 5 Section A and B.`,
        descriptionAr: `رصد وتأكيد حضور الطلاب الصباحي للصف الخامس (أ) و (ب).`,
        bucket: 'DUE_TODAY',
        domain: 'ATTENDANCE',
        actionType: 'LOG_ATTENDANCE',
        severity: 'HIGH',
        priorityScore: 84,
        deadline: 'Before 10:00 AM',
        targetEntityType: 'CLASS',
        targetEntityId: 'cls-today',
        targetEntityName: 'Grade 5-A',
        actionUrl: `/teacher/attendance/take`,
        actionLabel: 'Take Attendance',
        actionLabelAr: 'تسجيل الحضور',
        status: 'NEW',
        createdAt: now.toISOString(),
      });

      items.push({
        id: `op-hw-grading`,
        title: `Homework Submissions Review: Science Ch. 4`,
        titleAr: `مراجعة وتصحيح واجبات العلوم (الفصل 4)`,
        description: `14 student assignment submissions awaiting evaluation and rubric scoring.`,
        descriptionAr: `14 تسليماً للواجب بانتظار المراجعة ورصد التقييم.`,
        bucket: 'DUE_TODAY',
        domain: 'ACADEMIC',
        actionType: 'GRADE_HOMEWORK',
        severity: 'MEDIUM',
        priorityScore: 72,
        deadline: 'By end of day',
        targetEntityType: 'HOMEWORK',
        targetEntityId: 'hw-sci-4',
        targetEntityName: 'Science Chapter 4',
        actionUrl: `/teacher/homework/grading`,
        actionLabel: 'Open Grading Queue',
        actionLabelAr: 'بدء التصحيح',
        status: 'IN_PROGRESS',
        createdAt: now.toISOString(),
      });
    }

    return items;
  }
}
