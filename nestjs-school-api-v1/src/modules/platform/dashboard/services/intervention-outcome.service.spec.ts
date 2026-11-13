import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { InterventionOutcomeService } from './intervention-outcome.service';
import { InterventionEngineService } from './intervention-engine.service';
import { OutcomeCalculator } from './outcome-calculator';
import { LearningDatasetBuilder } from './learning-dataset-builder';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { InterventionTaskDto } from '../dto/intervention-engine.dto';

describe('InterventionOutcomeService', () => {
  let service: InterventionOutcomeService;
  let outcomeCalculator: OutcomeCalculator;
  let datasetBuilder: LearningDatasetBuilder;
  let interventionEngine: InterventionEngineService;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockUserId = 'user-test-999';

  const mockTasks: InterventionTaskDto[] = [
    {
      id: 'task-fin-101',
      domain: 'FINANCE',
      title: 'Tuition Delinquency: Student A',
      description: 'Invoice overdue > 60 days',
      actionType: 'FEE_RECONCILIATION',
      assignedRole: 'Finance Officer',
      priority: 'CRITICAL',
      status: 'NEW',
      deadline: '48 hours',
      targetEntityType: 'INVOICE',
      targetEntityId: 'inv-101',
      suggestedChannels: ['WHATSAPP'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'task-acad-202',
      domain: 'ACADEMIC',
      title: 'Academic Failure: Student B',
      description: 'Math exam score 48%',
      actionType: 'COUNSELOR_INTERVENTION',
      assignedRole: 'Academic Counselor',
      priority: 'HIGH',
      status: 'NEW',
      deadline: '24 hours',
      targetEntityType: 'STUDENT',
      targetEntityId: 'std-202',
      suggestedChannels: ['EMAIL'],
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
    getInterventionTasks: jest.fn().mockResolvedValue([...mockTasks]),
    completeIntervention: jest.fn().mockResolvedValue({
      ...mockTasks[0],
      status: 'COMPLETED',
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockInterventionEngine.getInterventionTasks.mockResolvedValue([...mockTasks]);
    mockInterventionEngine.completeIntervention.mockResolvedValue({
      ...mockTasks[0],
      status: 'COMPLETED',
    });
    mockCacheManager.get.mockResolvedValue(null);
    mockCacheManager.set.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterventionOutcomeService,
        OutcomeCalculator,
        LearningDatasetBuilder,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AppLoggerService, useValue: mockLogger },
        { provide: InterventionEngineService, useValue: mockInterventionEngine },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();

    service = module.get<InterventionOutcomeService>(InterventionOutcomeService);
    outcomeCalculator = module.get<OutcomeCalculator>(OutcomeCalculator);
    datasetBuilder = module.get<LearningDatasetBuilder>(LearningDatasetBuilder);
    interventionEngine = module.get<InterventionEngineService>(InterventionEngineService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(outcomeCalculator).toBeDefined();
    expect(datasetBuilder).toBeDefined();
  });

  describe('OutcomeCalculator', () => {
    it('accurately calculates composite effectiveness score combining risk reduction, response speed, and resolution quality', () => {
      const score = outcomeCalculator.calculateEffectivenessScore({
        classification: 'SUCCESS',
        metricsBefore: { outstandingBalance: 15000, engagementScore: 42 },
        metricsAfter: { outstandingBalance: 5000, engagementScore: 68 },
        firstResponseMinutes: 30, // fast (< 60m) -> 100
        completionMinutes: 120, // well within 48h SLA -> 100
        slaHours: 48,
      });

      // Risk reduction: (66.7% balance red + 65% engagement gain) / 2 ~= 66
      // Response speed: 100
      // Resolution quality: 100
      // Composite: (66 * 0.5) + (100 * 0.25) + (100 * 0.25) = 33 + 25 + 25 = 83
      expect(score).toBeGreaterThanOrEqual(80);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('calculates numerical and categorical metric deltas', () => {
      const deltas = outcomeCalculator.calculateMetricDeltas(
        { outstandingBalance: 12000, status: 'OPEN' },
        { outstandingBalance: 4000, status: 'SETTLED' },
      );

      expect(deltas.outstandingBalanceDelta).toBe(-8000);
      expect(deltas.outstandingBalancePctChange).toBe(-66.7);
      expect(deltas.statusTransition).toBe('OPEN -> SETTLED');
    });
  });

  describe('recordOutcome', () => {
    it('records an outcome, calculates effectiveness, and triggers task completion', async () => {
      const result = await service.recordOutcome('task-fin-101', mockSchoolId, mockUserId, {
        classification: 'SUCCESS',
        metricsBefore: { outstandingBalance: 15000, daysOverdue: 62 },
        metricsAfter: { outstandingBalance: 0, daysOverdue: 0 },
        resolutionNotes: 'Paid in full via mobile gateway',
        firstResponseTimeMinutes: 25,
        completionTimeMinutes: 90,
      });

      expect(result).toBeDefined();
      expect(result.taskId).toBe('task-fin-101');
      expect(result.classification).toBe('SUCCESS');
      expect(result.effectivenessScore).toBeGreaterThan(80);
      expect(result.deltaMetrics.outstandingBalanceDelta).toBe(-15000);
      expect(mockInterventionEngine.completeIntervention).toHaveBeenCalledWith(
        'task-fin-101',
        mockSchoolId,
        mockUserId,
        expect.objectContaining({ outcome: 'SUCCESS' }),
      );
    });
  });

  describe('getEffectivenessOverview', () => {
    it('computes institutional effectiveness overview, employee role intelligence, and AI dataset health', async () => {
      const overview = await service.getEffectivenessOverview(mockSchoolId);

      expect(overview).toBeDefined();
      expect(overview.totalEvaluated).toBeGreaterThan(0);
      expect(overview.overallEffectivenessScore).toBeGreaterThan(50);
      expect(overview.byRole.length).toBeGreaterThan(0);
      expect(overview.byDomain.length).toBeGreaterThan(0);
      expect(overview.aiDatasetSummary).toBeDefined();
      expect(overview.aiDatasetSummary.readinessScore).toBeGreaterThan(50);

      const financeRole = overview.byRole.find((r) => r.role === 'Finance Officer');
      expect(financeRole).toBeDefined();
      expect(financeRole?.successRate).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getLearningDataset', () => {
    it('exports clean tabular AI learning records matching Q3 ML preparation schema', async () => {
      const dataset = await service.getLearningDataset(mockSchoolId);

      expect(Array.isArray(dataset)).toBe(true);
      expect(dataset.length).toBeGreaterThan(0);
      const first = dataset[0];
      expect(first.recordId).toBeDefined();
      expect(first.domain).toBeDefined();
      expect(first.actionType).toBeDefined();
      expect(first.metricsBefore).toBeDefined();
      expect(first.metricsAfter).toBeDefined();
      expect(typeof first.normalizedEffectiveness).toBe('number');
    });
  });
});
