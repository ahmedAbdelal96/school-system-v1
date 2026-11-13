import { ManagementIntelligenceReadModelService } from './management-intelligence-read-model.service';

describe('ManagementIntelligenceReadModelService', () => {
  const schoolId = '11111111-1111-1111-1111-111111111111';
  const now = new Date('2026-09-28T12:00:00.000Z');
  let prisma: any;
  let service: ManagementIntelligenceReadModelService;

  beforeEach(() => {
    prisma = {
      complaints: {
        count: jest.fn().mockResolvedValue(2),
        findFirst: jest.fn().mockResolvedValue({ createdAt: new Date('2026-09-28T00:00:00.000Z') }),
        groupBy: jest.fn().mockResolvedValue([
          { status: 'SUBMITTED', _count: { _all: 1 } },
          { status: 'UNDER_REVIEW', _count: { _all: 1 } },
        ]),
      },
      academicYears: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1', name: '2026-2027' }),
      },
      timetables: {
        count: jest.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(1),
      },
      leaves: {
        count: jest.fn().mockResolvedValue(4),
      },
      partnerSettlements: {
        count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValueOnce(3),
        aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 1250 } }),
      },
    };
    service = new ManagementIntelligenceReadModelService(prisma);
  });

  it('builds approved metrics from bounded aggregates and existing Phase A snapshots', async () => {
    const result = await service.build(
      {
        schoolId,
        roles: ['ADMIN'],
        permissions: [
          'complaints:view',
          'complaints:manage',
          'requests:view:management',
          'partners:settlements:view',
          'finance:reports:read',
        ],
      } as any,
      schoolId,
      {
        finance: { overdue60PlusAmount: 1250, currency: 'EGP' },
        academic: { atRiskStudentCount: 2 },
        attendance: { totalChecks: 10, presentChecks: 9, absentStudentCount: 1 },
      },
      now,
    );

    expect(result.generatedAt).toBe(now.toISOString());
    expect(
      result.indicators.find((indicator) => indicator.key === 'complaints_open'),
    ).toMatchObject({
      value: 2,
      status: 'attention',
      actionUrl: '/admin/complaints/manage',
    });
    expect(
      result.indicators.find((indicator) => indicator.key === 'staff_timetable_coverage'),
    ).toMatchObject({
      value: 75,
      status: 'attention',
    });
    expect(
      result.indicators.find(
        (indicator) => indicator.key === 'partner_settlements_approved_unpaid',
      ),
    ).toMatchObject({
      value: 1,
      actionUrl: '/admin/partner-management',
    });
    expect(
      result.indicators.find((indicator) => indicator.key === 'staff_timetable_coverage'),
    ).toMatchObject({ actionUrl: '/admin/timetables/classes' });
    expect(
      result.indicators.find((indicator) => indicator.key === 'staff_pending_requests'),
    ).toMatchObject({ actionUrl: '/admin/requests' });
    expect(
      result.indicators.find((indicator) => indicator.key === 'complaints_sla_policy')?.status,
    ).toBe('not_configured');
    expect(
      result.indicators.find((indicator) => indicator.key === 'health_attendance_today'),
    ).toMatchObject({
      value: 90,
      status: 'attention',
    });
    expect(
      result.indicators.find((indicator) => indicator.key === 'health_finance_overdue_60d')?.value,
    ).toBe(1250);
  });

  it('does not query or expose protected domain aggregates without permission', async () => {
    const result = await service.build(
      { schoolId, roles: ['TEACHER'], permissions: [] } as any,
      schoolId,
      {
        finance: { overdue60PlusAmount: 1250, currency: 'EGP' },
        academic: { atRiskStudentCount: 0 },
        attendance: { totalChecks: 0, presentChecks: 0, absentStudentCount: 0 },
      },
      now,
    );

    expect(result.indicators.find((indicator) => indicator.key === 'complaints')?.status).toBe(
      'restricted',
    );
    expect(
      result.indicators.find((indicator) => indicator.key === 'staff_operations')?.status,
    ).toBe('restricted');
    expect(result.indicators.find((indicator) => indicator.key === 'partners')?.status).toBe(
      'restricted',
    );
    expect(
      result.indicators.find((indicator) => indicator.key === 'health_finance_overdue_60d'),
    ).toMatchObject({
      status: 'restricted',
      value: null,
    });
    expect(prisma.complaints.count).not.toHaveBeenCalled();
    expect(prisma.partnerSettlements.count).not.toHaveBeenCalled();
  });
});
