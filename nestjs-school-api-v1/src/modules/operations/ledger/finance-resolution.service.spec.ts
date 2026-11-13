import { ConflictException } from '@nestjs/common';
import { LedgerService } from './ledger.service';

describe('LedgerService historical finance resolution', () => {
  const createPrisma = () => {
    const prisma: any = {
      financeCurrencyResolutions: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'resolution-1', resolvedCurrency: 'EGP' }),
      },
      feeInvoices: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn() },
      feePayments: { findMany: jest.fn().mockResolvedValue([]) },
      feePaymentAllocations: { findMany: jest.fn().mockResolvedValue([]) },
      feeAdjustments: { findMany: jest.fn().mockResolvedValue([]) },
      feePaymentReversals: { findMany: jest.fn().mockResolvedValue([]) },
      auditLogs: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prisma)),
    };
    return prisma;
  };

  it('inherits a currency only when the related invoice is unambiguous', async () => {
    const prisma = createPrisma();
    prisma.feePayments.findMany.mockResolvedValue([
      {
        id: 'payment-1',
        receiptNumber: 'REC-1',
        paymentDate: new Date('2026-01-02'),
        amount: '20.00',
        currency: null,
        invoice: { currency: 'EGP' },
      },
    ]);
    const service = new LedgerService(prisma);

    const result = await service.getHistoricalCurrencyDryRun('school-a', { includeDetails: true });

    expect(result.deterministicCount).toBe(1);
    expect(result.ambiguousCount).toBe(0);
    expect(result.rows[0]).toEqual(expect.objectContaining({ entityType: 'FeePayment', status: 'DETERMINISTIC' }));
  });

  it('keeps an explicit human resolution immutable', async () => {
    const prisma = createPrisma();
    prisma.feeInvoices.findFirst.mockResolvedValue({ currency: null });
    const service = new LedgerService(prisma);

    await service.resolveHistoricalCurrency('school-a', {
      entityType: 'FeeInvoice',
      entityId: '11111111-1111-4111-8111-111111111111',
      resolvedCurrency: 'EGP',
      reason: 'Original paper receipt confirms the currency',
    }, 'user-a');

    prisma.financeCurrencyResolutions.findUnique.mockResolvedValue({ resolvedCurrency: 'SAR' });
    await expect(service.resolveHistoricalCurrency('school-a', {
      entityType: 'FeeInvoice',
      entityId: '11111111-1111-4111-8111-111111111111',
      resolvedCurrency: 'EGP',
      reason: 'Conflicting second decision',
    }, 'user-a')).rejects.toBeInstanceOf(ConflictException);
  });
});
