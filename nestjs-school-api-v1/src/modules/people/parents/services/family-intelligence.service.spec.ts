import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { NotFoundException } from '@nestjs/common';
import { FamilyIntelligenceService } from './family-intelligence.service';
import { ParentEngagementService } from './parent-engagement.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';

describe('FamilyIntelligenceService', () => {
  let service: FamilyIntelligenceService;
  let prisma: any;
  let cacheManager: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockParentId = '22222222-2222-2222-2222-222222222222';
  const mockParentUserId = '33333333-3333-3333-3333-333333333333';
  const mockStudent1Id = '44444444-4444-4444-4444-444444444441';
  const mockStudent2Id = '44444444-4444-4444-4444-444444444442';

  const mockParentRecord = {
    id: mockParentId,
    userId: mockParentUserId,
    schoolId: mockSchoolId,
    relationship: 'Father',
    isDeleted: false,
    users: {
      id: mockParentUserId,
      fullName: 'Ahmed Mohamed',
      nameAr: 'أحمد محمد',
      email: 'ahmed.m@example.com',
      phone: '+201000000001',
      avatar: 'https://avatar.url/parent.jpg',
    },
  };

  const mockParentStudents = [
    {
      id: 'link-1',
      parentId: mockParentUserId,
      studentId: mockStudent1Id,
      schoolId: mockSchoolId,
      students: {
        id: mockStudent1Id,
        schoolId: mockSchoolId,
        status: 'Active',
        isDeleted: false,
        birthDate: new Date('2014-05-10'),
        createdAt: new Date('2022-09-01'),
        users: { fullName: 'Ali Ahmed', nameAr: 'علي أحمد', avatar: null },
        gradeLevels: { name: 'Grade 6' },
        classes: { name: 'Grade 6-A' },
        studentWallets: { balance: 150 },
      },
    },
    {
      id: 'link-2',
      parentId: mockParentUserId,
      studentId: mockStudent2Id,
      schoolId: mockSchoolId,
      status: 'Active',
      isDeleted: false,
      students: {
        id: mockStudent2Id,
        schoolId: mockSchoolId,
        status: 'Active',
        isDeleted: false,
        birthDate: new Date('2017-08-20'),
        createdAt: new Date('2024-09-01'),
        users: { fullName: 'Sara Ahmed', nameAr: 'سارة أحمد', avatar: null },
        gradeLevels: { name: 'Grade 3' },
        classes: { name: 'Grade 3-B' },
        studentWallets: { balance: 80 },
      },
    },
  ];

  const mockInvoices = [
    {
      id: 'inv-1',
      schoolId: mockSchoolId,
      studentId: mockStudent1Id,
      invoiceNumber: 'INV-2026-001',
      title: 'Tuition Fee 2026 Term 1',
      totalAmount: 10000,
      paidAmount: 10000,
      balanceAmount: 0,
      status: 'Paid',
      dueDate: new Date('2026-09-01'),
      isVoided: false,
    },
    {
      id: 'inv-2',
      schoolId: mockSchoolId,
      studentId: mockStudent2Id,
      invoiceNumber: 'INV-2026-002',
      title: 'Tuition Fee 2026 Term 1',
      totalAmount: 10000,
      paidAmount: 2000,
      balanceAmount: 7000,
      status: 'PartiallyPaid',
      dueDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000), // 40 days overdue
      isVoided: false,
    },
  ];

  const mockPayments = [
    {
      id: 'pmt-1',
      schoolId: mockSchoolId,
      studentId: mockStudent1Id,
      receiptNumber: 'REC-2026-001',
      amount: 10000,
      paymentDate: new Date('2026-09-05'),
      method: 'Card',
    },
    {
      id: 'pmt-2',
      schoolId: mockSchoolId,
      studentId: mockStudent2Id,
      receiptNumber: 'REC-2026-002',
      amount: 2000,
      paymentDate: new Date('2026-09-10'),
      method: 'Cash',
    },
  ];

  const mockAdjustments = [
    {
      id: 'adj-1',
      schoolId: mockSchoolId,
      studentId: mockStudent2Id,
      invoiceId: 'inv-2',
      type: 'Credit',
      amount: 1000,
      reason: 'Sibling Discount (10% for 2nd Child)',
      effectiveDate: new Date('2026-09-01'),
      auditMeta: { siblingRank: 2, discountPercent: 10, appliedRule: 'SIBLING_DISCOUNT_APPLIED' },
    },
  ];

  const mockGrades = [
    { studentId: mockStudent1Id, score: 92 },
    { studentId: mockStudent2Id, score: 88 },
  ];

  const mockAttendance = [
    { studentId: mockStudent1Id, status: 'Present', date: new Date() },
    { studentId: mockStudent2Id, status: 'Present', date: new Date() },
  ];

  beforeEach(async () => {
    prisma = {
      parents: {
        findFirst: jest.fn().mockResolvedValue(mockParentRecord),
      },
      parentStudents: {
        findMany: jest.fn().mockResolvedValue(mockParentStudents),
      },
      feeInvoices: {
        findMany: jest.fn().mockResolvedValue(mockInvoices),
      },
      feePayments: {
        findMany: jest.fn().mockResolvedValue(mockPayments),
      },
      feeAdjustments: {
        findMany: jest.fn().mockResolvedValue(mockAdjustments),
      },
      grades: {
        findMany: jest.fn().mockResolvedValue(mockGrades),
      },
      classAttendance: {
        findMany: jest.fn().mockResolvedValue(mockAttendance),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ amount: 7000, dueDate: new Date(Date.now() - 40 * 86400000), total: 0 }]),
      schoolSettings: {

        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
      schools: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
    };


    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const mockParentEngagementService = {
      evaluateParentEngagement: jest.fn().mockResolvedValue({
        engagement: {
          familyId: mockParentId,
          engagementScore: 88,
          status: 'HIGH',
          signals: ['High engagement and active institutional participation'],
          signalsAr: ['تفاعل مؤسسي متميز'],
        },
        healthRadar: {
          dimensions: [
            { key: 'communication', label: 'Communication', score: 90, maxScore: 100, status: 'EXCELLENT' },
            { key: 'academic', label: 'Academic', score: 88, maxScore: 100, status: 'EXCELLENT' },
            { key: 'financial', label: 'Financial', score: 85, maxScore: 100, status: 'EXCELLENT' },
            { key: 'participation', label: 'Participation', score: 90, maxScore: 100, status: 'EXCELLENT' },
            { key: 'satisfaction', label: 'Satisfaction', score: 95, maxScore: 100, status: 'EXCELLENT' },
          ],
          relationshipIndex: 88,
        },
        opportunities: [],
        risks: [],
        engagementTimeline: [],
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FamilyIntelligenceService,
        { provide: ParentEngagementService, useValue: mockParentEngagementService },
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

    service = module.get<FamilyIntelligenceService>(FamilyIntelligenceService);
  });

  describe('getFamilyIntelligence', () => {
    it('successfully aggregates family identity, children network, finances, and risks', async () => {
      const res = await service.getFamilyIntelligence(mockParentId, mockSchoolId, ['ADMIN']);

      expect(res).toBeDefined();
      expect(res.family.fullName).toBe('Ahmed Mohamed');
      expect(res.family.activeChildrenCount).toBe(2);
      expect(res.family.totalChildrenCount).toBe(2);

      // Children ranking
      expect(res.children).toHaveLength(2);
      expect(res.children[0].studentId).toBe(mockStudent1Id);
      expect(res.children[0].siblingRank).toBe(1); // Eldest
      expect(res.children[1].studentId).toBe(mockStudent2Id);
      expect(res.children[1].siblingRank).toBe(2); // Younger sibling

      // Sibling discount consumption
      expect(res.siblingDiscounts).toHaveLength(1);
      expect(res.siblingDiscounts[0].studentId).toBe(mockStudent2Id);
      expect(res.siblingDiscounts[0].discountPercent).toBe(10);
      expect(res.siblingDiscounts[0].discountAmount).toBe(1000);

      // Consolidated Finances
      expect(res.financial.totalBilled).toBe(20000);
      expect(res.financial.totalPaid).toBe(12000);
      expect(res.financial.totalOutstanding).toBe(7000);
      expect(res.financial.totalSiblingDiscounts).toBe(1000);
      expect(res.financial.totalWalletBalance).toBe(230); // 150 + 80
      expect(res.financial.agingBuckets.days30To60).toBe(7000);

      // Risk Center
      expect(res.risks.length).toBeGreaterThan(0);
      expect(res.risks.some((r) => r.domain === 'FINANCE')).toBe(true);

      // Timeline events
      expect(res.timeline.length).toBeGreaterThan(0);
      expect(res.timeline.some((t) => t.category === 'FINANCE')).toBe(true);
    });

    it('throws NotFoundException when parent profile does not exist', async () => {
      prisma.parents.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.getFamilyIntelligence('non-existent-id', mockSchoolId, ['ADMIN']),
      ).rejects.toThrow(NotFoundException);
    });

    it('applies role-based masking for teacher roles', async () => {
      const res = await service.getFamilyIntelligence(mockParentId, mockSchoolId, ['TEACHER']);

      expect(res.financial.isMasked).toBe(true);
      expect(res.financial.totalBilled).toBe(0);
      expect(res.financial.totalPaid).toBe(0);
      expect(res.financial.totalOutstanding).toBe(0);
      expect(res.financial.invoices).toEqual([]);
      expect(res.financial.payments).toEqual([]);
      expect(res.siblingDiscounts).toEqual([]);
      expect(res.risks.every((r) => r.domain !== 'FINANCE')).toBe(true);
      expect(res.timeline.every((t) => t.category !== 'FINANCE')).toBe(true);
    });
  });
});
