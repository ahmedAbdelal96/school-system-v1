import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

export const SUPPORTED_CURRENCY_CODES = ['AED', 'EGP', 'EUR', 'GBP', 'SAR', 'USD'] as const;
export type SupportedCurrencyCode = (typeof SUPPORTED_CURRENCY_CODES)[number];

type CurrencyClient = PrismaClient | Prisma.TransactionClient;

export const CURRENCY_LOCK_MESSAGE =
  'School currency cannot be changed after financial activation.';

export function normalizeCurrencyCode(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toUpperCase();
}

export function isSupportedCurrencyCode(
  value: string | null | undefined,
): value is SupportedCurrencyCode {
  return SUPPORTED_CURRENCY_CODES.includes(normalizeCurrencyCode(value) as SupportedCurrencyCode);
}

export function assertSupportedCurrencyCode(
  value: string | null | undefined,
): SupportedCurrencyCode {
  const normalized = normalizeCurrencyCode(value);
  if (!isSupportedCurrencyCode(normalized)) {
    throw new BadRequestException(
      `Unsupported currency code. Supported currencies: ${SUPPORTED_CURRENCY_CODES.join(', ')}`,
    );
  }
  return normalized;
}

export function assertCurrencyMatches(
  expectedCurrency: string,
  providedCurrency: string | null | undefined,
): SupportedCurrencyCode {
  const expected = assertSupportedCurrencyCode(expectedCurrency);
  if (
    providedCurrency === undefined ||
    providedCurrency === null ||
    providedCurrency.trim() === ''
  ) {
    return expected;
  }

  const provided = assertSupportedCurrencyCode(providedCurrency);
  if (provided !== expected) {
    throw new BadRequestException(`Currency must match the school's currency (${expected})`);
  }
  return expected;
}

export async function resolveSchoolCurrency(
  client: CurrencyClient,
  schoolId: string,
): Promise<SupportedCurrencyCode> {
  const settings = await client.schoolSettings.findUnique({
    where: { schoolId },
    select: { currency: true },
  });

  if (!settings?.currency) {
    throw new NotFoundException('School currency is not configured');
  }

  return assertSupportedCurrencyCode(settings.currency);
}

/**
 * Currency activation is derived from committed financial records —
 * including PENDING operations (payment/top-up intents, ordered
 * purchases, draft payroll, pending expenses/orders). Changing the
 * currency while any of these exist would silently reinterpret their
 * amounts and strand them in the old currency, so they lock it too.
 */
export async function isSchoolFinanciallyActivated(
  client: CurrencyClient,
  schoolId: string,
): Promise<boolean> {
  const db = client as any;
  const count = async (delegate: any, where: Record<string, unknown> = { schoolId }) =>
    delegate?.count ? delegate.count({ where }) : 0;

  const counts = await Promise.all([
    count(db.feeInvoices),
    count(db.feePayments),
    count(db.feePaymentIntents),
    count(db.feeAdjustments),
    count(db.feeStudentCredits),
    count(db.feeStructures),
    count(db.studentFees),
    count(db.walletTransactions),
    count(db.walletTopUpIntents),
    count(db.studentWallets, { schoolId, balance: { not: 0 } }),
    count(db.ledgerJournal),
    count(db.financeExpense),
    count(db.financePurchase),
    count(db.financePurchasePayment),
    count(db.financePurchaseReturn),
    count(db.payrollRun),
    count(db.salaryStructure),
    count(db.cafeteriaOrders),
    count(db.cafeteriaItems),
    count(db.onlinePayments),
  ]);

  return counts.some((value) => Number(value) > 0);
}

export async function assertSchoolCurrencyChangeAllowed(
  client: CurrencyClient,
  schoolId: string,
): Promise<void> {
  if (await isSchoolFinanciallyActivated(client, schoolId)) {
    throw new ConflictException(CURRENCY_LOCK_MESSAGE);
  }
}
