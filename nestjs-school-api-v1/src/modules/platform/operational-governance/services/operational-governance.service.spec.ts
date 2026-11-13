import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { OperationalEventService } from './operational-event.service';
import { SLAComplianceService } from './sla-compliance.service';
import { DecisionContextService } from './decision-context.service';
import { GovernanceReportService } from './governance-report.service';
import { AuditSearchService } from './audit-search.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';

describe('OperationalGovernanceServices', () => {
  let eventService: OperationalEventService;
  let slaService: SLAComplianceService;
  let decisionService: DecisionContextService;
  let reportService: GovernanceReportService;
  let searchService: AuditSearchService;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';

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

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCacheManager.get.mockResolvedValue(null);
    mockCacheManager.set.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OperationalEventService,
        SLAComplianceService,
        DecisionContextService,
        GovernanceReportService,
        AuditSearchService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AppLoggerService, useValue: mockLogger },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();

    eventService = module.get<OperationalEventService>(OperationalEventService);
    slaService = module.get<SLAComplianceService>(SLAComplianceService);
    decisionService = module.get<DecisionContextService>(DecisionContextService);
    reportService = module.get<GovernanceReportService>(GovernanceReportService);
    searchService = module.get<AuditSearchService>(AuditSearchService);
  });

  it('should be defined', () => {
    expect(eventService).toBeDefined();
    expect(slaService).toBeDefined();
    expect(decisionService).toBeDefined();
    expect(reportService).toBeDefined();
    expect(searchService).toBeDefined();
  });

  describe('OperationalEventService', () => {
    it('records an immutable operational lifecycle event', async () => {
      const event = await eventService.recordEvent(
        mockSchoolId,
        'usr-1',
        'Principal',
        'Dr. Abdulaziz',
        {
          entityType: 'STUDENT',
          entityId: 'std-555',
          entityName: 'Student 555',
          eventType: 'INTERVENTION_COMPLETED',
          reason: 'Target attendance milestone achieved',
          newState: { status: 'RESOLVED' },
        },
      );

      expect(event).toBeDefined();
      expect(event.eventType).toBe('INTERVENTION_COMPLETED');
      expect(event.actorRole).toBe('Principal');
      expect(event.actorName).toBe('Dr. Abdulaziz');
      expect(event.entityId).toBe('std-555');
    });

    it('returns chronological entity history', async () => {
      const history = await eventService.getEntityHistory(mockSchoolId, 'inv-101');

      expect(history).toBeDefined();
      expect(history.entityId).toBe('inv-101');
      expect(Array.isArray(history.events)).toBe(true);
    });
  });

  describe('SLAComplianceService', () => {
    it('computes departmental and institutional SLA compliance reports', async () => {
      const report = await slaService.getSLAComplianceReport(mockSchoolId);

      expect(report).toBeDefined();
      expect(report.overallComplianceScore).toBeGreaterThan(80);
      expect(report.byDepartment.length).toBeGreaterThan(0);
      expect(report.totalTasksEvaluated).toBeGreaterThan(0);
      expect(report.bottlenecks.length).toBeGreaterThan(0);
    });
  });

  describe('DecisionContextService', () => {
    it('retrieves decision contexts with rationale and outcome verification', async () => {
      const decisions = await decisionService.getDecisionContexts(mockSchoolId);

      expect(decisions).toBeDefined();
      expect(decisions.length).toBeGreaterThan(0);
      expect(decisions[0].rationale).toBeDefined();
      expect(decisions[0].institutionalLearning).toBeDefined();
    });
  });

  describe('GovernanceReportService', () => {
    it('generates operational compliance and financial governance audit packages', async () => {
      const reports = await reportService.generateGovernanceReports(mockSchoolId);

      expect(reports).toBeDefined();
      expect(reports.operationalCompliance).toBeDefined();
      expect(reports.operationalCompliance.slaComplianceScore).toBeGreaterThan(80);
      expect(reports.financialGovernance).toBeDefined();
      expect(reports.financialGovernance.ledgerBalanceStatus).toBe('BALANCED');
      expect(reports.financialGovernance.discrepancyAmount).toBe(0);
    });
  });

  describe('AuditSearchService', () => {
    it('matches natural language inquiries across audit trail', async () => {
      const results = await searchService.searchAuditTrail(mockSchoolId, 'Why was invoice adjusted?');

      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].description).toBeDefined();
      expect(results[0].actorName).toBeDefined();
    });
  });
});
