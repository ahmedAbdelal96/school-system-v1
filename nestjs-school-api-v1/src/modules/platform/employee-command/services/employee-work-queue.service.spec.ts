import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { EmployeeWorkQueueService } from './employee-work-queue.service';
import { PriorityScoringService } from './priority-scoring.service';
import { DailyBriefService } from './daily-brief.service';
import { WorkloadAnalyticsService } from './workload-analytics.service';
import { InterventionEngineService } from '../../dashboard/services/intervention-engine.service';
import { InterventionOutcomeService } from '../../dashboard/services/intervention-outcome.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';

describe('EmployeeWorkQueueService', () => {
  let service: EmployeeWorkQueueService;
  let priorityScoring: PriorityScoringService;
  let dailyBriefService: DailyBriefService;
  let workloadAnalytics: WorkloadAnalyticsService;

  const mockUser: AuthUserContext = {
    sub: 'teacher-101',
    roles: ['TEACHER'],
    schoolId: '11111111-1111-1111-1111-111111111111',
    email: 'teacher@school.edu',
  };

  const mockInterventions = [
    {
      id: 'task-fin-1',
      domain: 'FINANCE',
      title: 'Tuition Follow-Up: Student A',
      description: 'Invoice overdue > 60 days',
      actionType: 'FEE_RECONCILIATION',
      assignedRole: 'Teacher',
      priority: 'CRITICAL',
      status: 'NEW',
      deadline: '24 hours',
      targetEntityType: 'INVOICE',
      targetEntityId: 'inv-1',
      suggestedChannels: ['WHATSAPP'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const mockCacheManager = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };

  const mockPrisma = {};

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const mockInterventionEngine = {
    getInterventionTasks: jest.fn().mockResolvedValue([...mockInterventions]),
  };

  const mockOutcomeService = {
    recordOutcome: jest.fn().mockResolvedValue({ id: 'out-1', classification: 'SUCCESS' }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockInterventionEngine.getInterventionTasks.mockResolvedValue([...mockInterventions]);
    mockCacheManager.get.mockResolvedValue(null);
    mockCacheManager.set.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeeWorkQueueService,
        PriorityScoringService,
        DailyBriefService,
        WorkloadAnalyticsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AppLoggerService, useValue: mockLogger },
        { provide: InterventionEngineService, useValue: mockInterventionEngine },
        { provide: InterventionOutcomeService, useValue: mockOutcomeService },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();

    service = module.get<EmployeeWorkQueueService>(EmployeeWorkQueueService);
    priorityScoring = module.get<PriorityScoringService>(PriorityScoringService);
    dailyBriefService = module.get<DailyBriefService>(DailyBriefService);
    workloadAnalytics = module.get<WorkloadAnalyticsService>(WorkloadAnalyticsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(priorityScoring).toBeDefined();
    expect(dailyBriefService).toBeDefined();
    expect(workloadAnalytics).toBeDefined();
  });

  describe('PriorityScoringService', () => {
    it('calculates priority score 0-100 combining severity, SLA urgency, and business impact', () => {
      const score = priorityScoring.calculatePriorityScore({
        severity: 'CRITICAL',
        deadlineHoursRemaining: 6,
        isOverdue: false,
        businessImpactLevel: 'HIGH',
        historicalSuccessProbability: 90,
      });

      // Severity (40) + Urgency (28) + Impact (20) + Historical (9) = 97
      expect(score).toBeGreaterThanOrEqual(90);
      expect(score).toBeLessThanOrEqual(100);
    });
  });

  describe('DailyBriefService', () => {
    it('synthesizes personalized daily brief for teacher persona', () => {
      const brief = dailyBriefService.generateDailyBrief({
        userName: 'Ahmed Teacher',
        role: 'TEACHER',
        items: [],
      });

      expect(brief).toBeDefined();
      expect(brief.greeting).toContain('Ahmed');
      expect(brief.bulletPoints.length).toBeGreaterThan(0);
      expect(brief.headline).toBeDefined();
    });
  });

  describe('WorkloadAnalyticsService', () => {
    it('computes workload metrics and workday progress percentage', () => {
      const analytics = workloadAnalytics.calculateWorkloadAnalytics([
        {
          id: 'task-1',
          title: 'Task 1',
          description: 'Desc',
          bucket: 'COMPLETED',
          domain: 'ACADEMIC',
          actionType: 'GRADE',
          severity: 'MEDIUM',
          priorityScore: 70,
          deadline: '24h',
          targetEntityType: 'STUDENT',
          targetEntityId: 'std-1',
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'task-2',
          title: 'Task 2',
          description: 'Desc',
          bucket: 'CRITICAL',
          domain: 'FINANCE',
          actionType: 'CALL',
          severity: 'CRITICAL',
          priorityScore: 95,
          deadline: '12h',
          targetEntityType: 'INVOICE',
          targetEntityId: 'inv-1',
          status: 'NEW',
          createdAt: new Date().toISOString(),
        },
      ]);

      expect(analytics.completedTodayCount).toBe(1);
      expect(analytics.totalPendingTasks).toBe(1);
      expect(analytics.criticalTasksCount).toBe(1);
      expect(analytics.workdayProgressPct).toBe(50);
    });
  });

  describe('EmployeeWorkQueueService', () => {
    it('retrieves employee workspace with prioritized work items', async () => {
      const workspace = await service.getEmployeeWorkspace(mockUser);

      expect(workspace).toBeDefined();
      expect(workspace.dailyBrief).toBeDefined();
      expect(workspace.workload).toBeDefined();
      expect(workspace.queue.length).toBeGreaterThan(0);
      expect(workspace.queue[0].priorityScore).toBeGreaterThanOrEqual(
        workspace.queue[workspace.queue.length - 1].priorityScore,
      );
    });

    it('completes task and connects to closed-loop outcome recording', async () => {
      const completed = await service.completeTask('task-fin-1', mockUser, {
        resolutionNotes: 'Family scheduled installment payment plan',
        outcome: 'SUCCESS',
      });

      expect(completed).toBeDefined();
      expect(completed.status).toBe('COMPLETED');
      expect(completed.bucket).toBe('COMPLETED');
      expect(mockOutcomeService.recordOutcome).toHaveBeenCalledWith(
        'task-fin-1',
        mockUser.schoolId,
        mockUser.sub,
        expect.objectContaining({ classification: 'SUCCESS' }),
      );
    });

    it('adds comments to task', async () => {
      const updated = await service.addTaskComment('task-fin-1', mockUser, {
        comment: 'Attempted phone call, guardian requested callback at 4pm.',
      });

      expect(updated).toBeDefined();
      expect(updated.comments).toBeDefined();
      expect(updated.comments?.length).toBeGreaterThan(0);
      expect(updated.comments?.[0].text).toContain('Attempted phone call');
    });
  });
});
