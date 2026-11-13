import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { OperationalIntelligenceService } from './operational-intelligence.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ManagementIntelligenceReadModelService } from './management-intelligence-read-model.service';

describe('OperationalIntelligenceService', () => {
  let service: OperationalIntelligenceService;
  let prisma: any;
  let cacheManager: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';

  beforeEach(async () => {
    prisma = {
      schools: {
        findUnique: jest.fn().mockResolvedValue({ id: mockSchoolId, name: 'Al-Rowad Academy', nameAr: 'أكاديمية الرواد' }),
        findFirst: jest.fn().mockResolvedValue({ id: mockSchoolId, name: 'Al-Rowad Academy' }),
      },
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      students: {
        count: jest.fn().mockResolvedValue(1),
      },
      complaints: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      academicYears: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      timetables: {
        count: jest.fn().mockResolvedValue(0),
      },
      leaves: {
        count: jest.fn().mockResolvedValue(0),
      },
      partnerSettlements: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: null } }),
      },
      $queryRawUnsafe: jest.fn().mockImplementation((query: string) => {
        if (query.includes('"grades"')) {
          return Promise.resolve([
            { at_risk_count: 1, high_achiever_count: 1 },
          ]);
        }
        if (query.includes('"attendance"')) {
          return Promise.resolve([
            { total_checks: 2, present_checks: 1, absent_students: 1 },
          ]);
        }
        if (query.includes('"fee_invoices"')) {
          return Promise.resolve([
            {
              total_billed: 10000,
              total_collected: 2000,
              total_outstanding: 8000,
              overdue_60_plus_amount: 8000,
              delinquent_student_count: 1,
            },
          ]);
        }
      if (query.includes('"parentStudents"')) {
          return Promise.resolve([
            { multi_child_family_count: 1, sibling_discount_count: 0 },
          ]);
        }
        return Promise.resolve([]);
      }),
    };

    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OperationalIntelligenceService,
        ManagementIntelligenceReadModelService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            debug: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
          },
        },
        { provide: CACHE_MANAGER, useValue: cacheManager },
      ],
    }).compile();

    service = module.get<OperationalIntelligenceService>(OperationalIntelligenceService);
  });

  describe('getOperationalIntelligence', () => {
    it('synthesizes prioritized cross-domain risks, opportunities, AI signals, and daily executive brief', async () => {
      const user = {
        userId: 'user-1',
        email: 'admin@school.com',
        schoolId: mockSchoolId,
        roles: ['ADMIN'],
      } as any;

      const res = await service.getOperationalIntelligence(user);

      expect(res).toBeDefined();
      expect(res.summary).toBeDefined();
      expect(res.summary.campusHealthScore).toBeGreaterThan(0);

      // Financial Risk (>60d overdue)
      expect(res.risks.some((r) => r.domain === 'FINANCE' && r.severity === 'CRITICAL')).toBe(true);

      // Academic Risk (<60%)
      expect(res.risks.some((r) => r.domain === 'ACADEMIC')).toBe(true);

      // Placement Risk (Unplaced student st-1)
      expect(res.risks.some((r) => r.domain === 'OPERATIONS')).toBe(true);

      // Sibling Policy Opportunity (2 active children under p-1 without discount)
      expect(res.opportunities.some((o) => o.domain.includes('FAMILY'))).toBe(true);

      // AI Readiness Signals
      expect(res.signals.length).toBeGreaterThan(0);
      expect(res.signals.some((s) => s.entityType === 'FINANCE')).toBe(true);

      // Daily Executive Brief
      expect(res.dailyBrief).toBeDefined();
      expect(res.dailyBrief.financial).toBeDefined();
      expect(res.dailyBrief.academic).toBeDefined();
      expect(res.dailyBrief.attendance).toBeDefined();
      expect(res.dailyBrief.family).toBeDefined();
    });

    it('accurately aggregates large-scale attendance (>1000 rows) without arbitrary truncation', async () => {
      prisma.$queryRawUnsafe.mockImplementation((query: string) => {
        if (query.includes('"attendance"')) {
          // Large school with 2,500 checks (2,300 present/late, 200 absent) -> 92% attendance rate
          return Promise.resolve([
            { total_checks: 2500, present_checks: 2300, absent_students: 200 },
          ]);
        }
        if (query.includes('"grades"')) return Promise.resolve([{ at_risk_count: 0, high_achiever_count: 50 }]);
        if (query.includes('"fee_invoices"')) return Promise.resolve([{ total_billed: 50000, total_collected: 50000, total_outstanding: 0, overdue_60_plus_amount: 0, delinquent_student_count: 0 }]);
        if (query.includes('"parent_students"')) return Promise.resolve([{ multi_child_family_count: 10, sibling_discount_count: 10 }]);
        return Promise.resolve([]);
      });

      const user = { userId: 'u1', schoolId: mockSchoolId, roles: ['ADMIN'] } as any;
      const res = await service.getOperationalIntelligence(user);

      expect(res.dailyBrief.attendance.status).toBe('Nominal');
      expect(res.dailyBrief.attendance.metric).toBe('92% Attendance');
      expect(res.dailyBrief.attendance.highlight).toContain('92%');
      // Rate is >= 88%, so no attendance drop risk alert should be triggered
      expect(res.risks.some((r) => r.domain === 'ATTENDANCE')).toBe(false);
    });

    it('triggers critical attendance risk alert when campus attendance drops below 88%', async () => {
      prisma.$queryRawUnsafe.mockImplementation((query: string) => {
        if (query.includes('"attendance"')) {
          // 1,000 checks, 800 present -> 80% attendance rate (<88%)
          return Promise.resolve([
            { total_checks: 1000, present_checks: 800, absent_students: 200 },
          ]);
        }
        if (query.includes('"grades"')) return Promise.resolve([{ at_risk_count: 0, high_achiever_count: 0 }]);
        if (query.includes('"fee_invoices"')) return Promise.resolve([{ total_billed: 0, total_collected: 0, total_outstanding: 0, overdue_60_plus_amount: 0, delinquent_student_count: 0 }]);
        if (query.includes('"parent_students"')) return Promise.resolve([{ multi_child_family_count: 0, sibling_discount_count: 0 }]);
        return Promise.resolve([]);
      });

      const user = { userId: 'u1', schoolId: mockSchoolId, roles: ['ADMIN'] } as any;
      const res = await service.getOperationalIntelligence(user);

      expect(res.dailyBrief.attendance.status).toBe('Warning');
      expect(res.dailyBrief.attendance.metric).toBe('80% Attendance');
      expect(res.risks.some((r) => r.domain === 'ATTENDANCE' && r.id === 'risk-att-drop')).toBe(true);
      expect(res.signals.some((s) => s.signalType === 'CAMPUS_ATTENDANCE_DROP')).toBe(true);
    });

    it('handles empty attendance gracefully before morning roll-call with 95% nominal benchmark', async () => {
      prisma.$queryRawUnsafe.mockImplementation((query: string) => {
        if (query.includes('"attendance"')) {
          return Promise.resolve([
            { total_checks: 0, present_checks: 0, absent_students: 0 },
          ]);
        }
        if (query.includes('"grades"')) return Promise.resolve([{ at_risk_count: 0, high_achiever_count: 0 }]);
        if (query.includes('"fee_invoices"')) return Promise.resolve([{ total_billed: 0, total_collected: 0, total_outstanding: 0, overdue_60_plus_amount: 0, delinquent_student_count: 0 }]);
        if (query.includes('"parent_students"')) return Promise.resolve([{ multi_child_family_count: 0, sibling_discount_count: 0 }]);
        return Promise.resolve([]);
      });

      const user = { userId: 'u1', schoolId: mockSchoolId, roles: ['ADMIN'] } as any;
      const res = await service.getOperationalIntelligence(user);

      expect(res.dailyBrief.attendance.status).toBe('Nominal');
      expect(res.dailyBrief.attendance.metric).toBe('95% Attendance');
      expect(res.risks.some((r) => r.domain === 'ATTENDANCE')).toBe(false);
    });

    it('masks financial intelligence for teachers while preserving operational and attendance signals', async () => {
      const teacherUser = {
        userId: 'teacher-1',
        email: 'teacher@school.com',
        schoolId: mockSchoolId,
        roles: ['TEACHER'],
      } as any;

      const res = await service.getOperationalIntelligence(teacherUser);

      expect(res.risks.every((r) => r.domain !== 'FINANCE')).toBe(true);
      expect(res.opportunities.every((o) => !o.domain.includes('REVENUE'))).toBe(true);
      expect(res.signals.every((s) => s.entityType !== 'FINANCE')).toBe(true);
      expect(res.dailyBrief.financial.metric).toBe('••••••');
      expect(res.dailyBrief.attendance).toBeDefined();
    });

    it('masks financial intelligence for the title-cased role returned by the auth context', async () => {
      const teacherUser = {
        userId: 'teacher-1',
        email: 'teacher@school.com',
        schoolId: mockSchoolId,
        roles: ['Teacher'],
      } as any;

      const res = await service.getOperationalIntelligence(teacherUser);

      expect(res.risks.every((risk) => risk.domain !== 'FINANCE')).toBe(true);
      expect(res.opportunities.every((opportunity) => !opportunity.domain.includes('REVENUE'))).toBe(true);
      expect(res.signals.every((signal) => signal.entityType !== 'FINANCE')).toBe(true);
      expect(res.dailyBrief.financial.metric).toBe('••••••');
    });
  });
});
