import { FinanceReportsService } from './finance-reports.service';

describe('FinanceReportsService currency context', () => {
  it('returns the school currency in report metadata', async () => {
    const prisma: any = {
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }),
      },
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
