import { FinanceReportsService } from './finance-reports.service';

describe('FinanceReportsService currency context', () => {
  it('loads student codes and both names within the school scope', async () => {
    const prisma: any = { students: { findMany: jest.fn().mockResolvedValue([{ id: 'student-1', studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } }]) } };
    const service = new FinanceReportsService(prisma, { setContext: jest.fn() } as any);
    const result = await (service as any).getStudentNameMap(['student-1'], 'school-1');
    expect(prisma.students.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['student-1'] }, schoolId: 'school-1' } }));
    expect(result.get('student-1')).toEqual({ name: 'Student', nameAr: 'الطالب', code: 'ST-000001' });
  });
  it('returns the school currency in report metadata', async () => {
    const prisma: any = {
      schoolSettings: {
        findUnique: jest.fn(async ({ select }: any) =>
          select?.timezone ? { timezone: 'Africa/Cairo' } : { currency: 'EGP' },
        ),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          total: 600,
          gross: 400,
          payments_count: 1,
          reversals: 0,
          reversals_count: 0,
          overdue_total: 0,
          overdue_obligations: 0,
          overdue_invoices: 0,
          overdue_students: 0,
          due_today_total: 0,
          obligations_total: 600,
        },
      ]),
      feeInvoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { totalAmount: 1000, balanceAmount: 600 },
        }),
        count: jest.fn().mockResolvedValue(1),
      },
      feePayments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 400 } }),
      },
      feePaymentReversals: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
      },
    };
    const logger = { setContext: jest.fn() } as any;
    const service = new FinanceReportsService(prisma, logger);

    const result = await service.getOverview(
      { dateFrom: '2026-01-01', dateTo: '2026-01-31' } as any,
      { roles: ['Admin'], schoolId: 'school-1' },
    );

    expect(result.metadata.currency).toBe('EGP');
    expect(prisma.schoolSettings.findUnique).toHaveBeenCalledWith({
      where: { schoolId: 'school-1' },
      select: { currency: true },
    });
  });
});
