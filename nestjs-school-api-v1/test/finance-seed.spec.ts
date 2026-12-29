import { Prisma, StageType } from '@prisma/client';
import { seedFinanceDomain } from '../prisma/seed/egypt/finance.seed';
import { makeRng, SchoolRuntime } from '../prisma/seed/egypt/shared';

describe('finance seed consistency', () => {
  it('keeps invoice and installment projections aligned with generated events', async () => {
    const rows: Record<string, any[]> = {};
    const model = (name: string) => ({
      createMany: async ({ data }: { data: any[] }) => {
        (rows[name] ??= []).push(...data);
        return { count: data.length };
      },
    });
    const prisma = Object.fromEntries([
      'feeStructures', 'feeInvoices', 'feeInstallments', 'feePayments',
      'feePaymentAllocations', 'feeAdjustments', 'feePaymentReversals',
    ].map((name) => [name, model(name)]));
    prisma.schoolSettings = { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'AED' }) } as any;
    const school = {
      plan: { key: 'test-school', isNursery: false }, schoolId: 'school',
      adminUsers: ['admin'], activeYearId: 'year',
      gradeLevels: [{ id: 'grade', code: 'G1', stage: StageType.Primary }],
      studentUsers: Array.from({ length: 200 }, (_, index) => ({
        studentId: `student-${index}`, gradeLevelId: 'grade',
      })),
    } as unknown as SchoolRuntime;
    await seedFinanceDomain(prisma as any, makeRng(123), school);
    expect(rows.feeStructures.every((item) => item.currency === 'AED')).toBe(true);
    for (const name of ['feeInvoices', 'feePayments', 'feePaymentAllocations', 'feeAdjustments', 'feePaymentReversals']) {
      expect(rows[name].every((item) => item.currency === 'AED')).toBe(true);
    }

    expect(rows.feeAdjustments.length).toBeGreaterThan(0);
    expect(rows.feePaymentReversals.length).toBeGreaterThan(0);
    expect(rows.feePayments.length).toBeGreaterThan(rows.feeInvoices.length);
    const decimal = (value: any) => new Prisma.Decimal(value);
    const sum = (items: any[], select: (item: any) => any) =>
      items.reduce((total, item) => total.plus(select(item)), new Prisma.Decimal(0));
    for (const invoice of rows.feeInvoices) {
      const installments = rows.feeInstallments.filter((item) => item.invoiceId === invoice.id);
      const payments = rows.feePayments.filter((item) => item.invoiceId === invoice.id);
      const adjustments = rows.feeAdjustments.filter((item) => item.invoiceId === invoice.id);
      const gross = sum(installments, (item) => item.amount);
      const net = gross.plus(sum(adjustments, (item) =>
        item.type === 'Credit' ? decimal(item.amount).negated() : item.amount));
      const paid = sum(payments, (item) => decimal(item.amount).minus(item.reversedAmount));
      expect(decimal(invoice.totalAmount).eq(net)).toBe(true);
      expect(decimal(invoice.paidAmount).eq(paid)).toBe(true);
      expect(decimal(invoice.balanceAmount).eq(net.minus(paid))).toBe(true);
      for (const installment of installments) {
        const allocations = rows.feePaymentAllocations.filter((item) => item.installmentId === installment.id);
        const allocated = sum(allocations, (item) => item.amount);
        expect(decimal(installment.paidAmount).eq(allocated)).toBe(true);
        expect(decimal(installment.balance).eq(decimal(installment.amount).minus(allocated))).toBe(true);
        expect(allocated.lte(installment.amount)).toBe(true);
      }
      for (const payment of payments) {
        const allocations = rows.feePaymentAllocations.filter((item) => item.paymentId === payment.id);
        expect(sum(allocations, (item) => item.amount).eq(decimal(payment.amount).minus(payment.reversedAmount))).toBe(true);
      }
    }
  });
});
