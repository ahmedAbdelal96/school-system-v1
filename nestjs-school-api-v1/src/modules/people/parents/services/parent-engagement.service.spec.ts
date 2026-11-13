import { Test, TestingModule } from '@nestjs/testing';
import { ParentEngagementService } from './parent-engagement.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';

describe('ParentEngagementService', () => {
  let service: ParentEngagementService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      userNotifications: {
        findMany: jest.fn(),
      },
      announcementReadStatus: {
        findMany: jest.fn(),
      },
      eventRsvps: {
        findMany: jest.fn(),
      },
      complaints: {
        findMany: jest.fn(),
      },
      absenceRequests: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParentEngagementService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            error: jest.fn(),
            warn: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ParentEngagementService>(ParentEngagementService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('evaluates high-engagement VIP family and generates VIP retention opportunity', async () => {
    prisma.userNotifications.findMany.mockResolvedValue([
      { id: 'n1', isRead: true, readAt: new Date(), type: 'Academic', title: 'Exam', createdAt: new Date() },
      { id: 'n2', isRead: true, readAt: new Date(), type: 'General', title: 'Notice', createdAt: new Date() },
    ]);
    prisma.announcementReadStatus.findMany.mockResolvedValue([{ id: 'a1', announcementId: 'ann1', readAt: new Date() }]);
    prisma.eventRsvps.findMany.mockResolvedValue([
      { id: 'r1', rsvpStatus: 'Going', attendeesCount: 3, respondedAt: new Date(), event: { title: 'Annual Gala' } },
    ]);
    prisma.complaints.findMany.mockResolvedValue([]);
    prisma.absenceRequests.findMany.mockResolvedValue([
      { id: 'abs1', type: 'Absence', reason: 'Medical appointment', status: 'Approved', createdAt: new Date() },
    ]);

    const result = await service.evaluateParentEngagement({
      parentUserId: 'user-vip-1',
      parentId: 'parent-vip-1',
      schoolId: 'school-1',
      studentIds: ['st-1', 'st-2'],
      totalBilled: 10000,
      totalPaid: 10000,
      totalOutstanding: 0,
      totalSiblingDiscounts: 1000,
      agingBuckets: { current: 0, days30To60: 0, days60To90: 0, days90Plus: 0 },
      childrenMetrics: [
        { studentId: 'st-1', fullName: 'Student One', academicAverage: 92, attendanceRate: 98 },
        { studentId: 'st-2', fullName: 'Student Two', academicAverage: 88, attendanceRate: 96 },
      ],
    });

    expect(result.engagement.engagementScore).toBeGreaterThanOrEqual(80);
    expect(result.engagement.status).toBe('HIGH');
    expect(result.healthRadar.dimensions).toHaveLength(5);

    const vipOpportunity = result.opportunities.find((o) => o.tier === 'VIP_RETENTION');
    expect(vipOpportunity).toBeDefined();
    expect(vipOpportunity?.title).toContain('VIP Family Retention');
  });

  it('detects disengagement risk and unresolved complaint alert for low-engagement family', async () => {
    prisma.userNotifications.findMany.mockResolvedValue([
      { id: 'n1', isRead: false, readAt: null, type: 'Alert', title: 'Warning', createdAt: new Date() },
      { id: 'n2', isRead: false, readAt: null, type: 'Payment', title: 'Overdue', createdAt: new Date() },
      { id: 'n3', isRead: false, readAt: null, type: 'Payment', title: 'Overdue', createdAt: new Date() },
      { id: 'n4', isRead: false, readAt: null, type: 'Payment', title: 'Overdue', createdAt: new Date() },
      { id: 'n5', isRead: false, readAt: null, type: 'Payment', title: 'Overdue', createdAt: new Date() },
    ]);
    prisma.announcementReadStatus.findMany.mockResolvedValue([]);
    prisma.eventRsvps.findMany.mockResolvedValue([]);
    prisma.complaints.findMany.mockResolvedValue([
      {
        id: 'cmp-1',
        status: 'SUBMITTED',
        subject: 'Transport bus delayed repeatedly',
        createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000), // 20 days ago
        category: { name: 'Transport', nameAr: 'المواصلات' },
      },
    ]);
    prisma.absenceRequests.findMany.mockResolvedValue([]);

    const result = await service.evaluateParentEngagement({
      parentUserId: 'user-low-1',
      parentId: 'parent-low-1',
      schoolId: 'school-1',
      studentIds: ['st-3'],
      totalBilled: 8000,
      totalPaid: 0,
      totalOutstanding: 8000,
      totalSiblingDiscounts: 0,
      agingBuckets: { current: 0, days30To60: 0, days60To90: 8000, days90Plus: 0 },
      childrenMetrics: [
        { studentId: 'st-3', fullName: 'Student Three', academicAverage: 58, attendanceRate: 72 },
      ],
    });

    expect(result.engagement.status).toBe('LOW');
    expect(result.engagement.engagementScore).toBeLessThan(55);

    const complaintRisk = result.risks.find((r) => r.domain === 'COMPLAINTS');
    expect(complaintRisk).toBeDefined();
    expect(complaintRisk?.severity).toBe('WARNING');

    const disengagementRisk = result.risks.find((r) => r.domain === 'ENGAGEMENT');
    expect(disengagementRisk).toBeDefined();
  });
});
