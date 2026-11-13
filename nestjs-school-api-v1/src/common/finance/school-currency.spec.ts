import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  assertSchoolCurrencyChangeAllowed,
  assertCurrencyMatches,
  assertSupportedCurrencyCode,
  isSchoolFinanciallyActivated,
  resolveSchoolCurrency,
} from './school-currency';

describe('school currency ownership', () => {
  it('resolves and normalizes the configured school currency', async () => {
    const client = {
      schoolSettings: {
        findUnique: jest.fn().mockResolvedValue({ currency: ' egp ' }),
      },
    } as any;

    await expect(resolveSchoolCurrency(client, 'school-a')).resolves.toBe('EGP');
  });

  it('rejects a missing school currency', async () => {
    const client = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue(null) },
    } as any;

    await expect(resolveSchoolCurrency(client, 'school-a')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects unsupported currency codes', () => {
    expect(() => assertSupportedCurrencyCode('ABC')).toThrow(BadRequestException);
  });

  it('rejects a transaction assertion that differs from school currency', () => {
    expect(() => assertCurrencyMatches('EGP', 'USD')).toThrow(BadRequestException);
  });

  it.each(['feeInvoices', 'feePayments', 'walletTransactions', 'ledgerJournal'])(
    'locks currency after activity in %s', async (activationTable) => {
      const client = {
        [activationTable]: { count: jest.fn().mockResolvedValue(1) },
      } as any;

      await expect(isSchoolFinanciallyActivated(client, 'school-a')).resolves.toBe(true);
      await expect(assertSchoolCurrencyChangeAllowed(client, 'school-a')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(client[activationTable].count).toHaveBeenCalledWith({
        where: { schoolId: 'school-a' },
      });
    },
  );

  it('allows currency changes before financial activation', async () => {
    const client = {
      feeInvoices: { count: jest.fn().mockResolvedValue(0) },
      feePayments: { count: jest.fn().mockResolvedValue(0) },
      walletTransactions: { count: jest.fn().mockResolvedValue(0) },
      ledgerJournal: { count: jest.fn().mockResolvedValue(0) },
    } as any;

    await expect(assertSchoolCurrencyChangeAllowed(client, 'school-a')).resolves.toBeUndefined();
  });
});
