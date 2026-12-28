import { Prisma } from '@prisma/client';

/** Returns a percentage from stored invoice amounts, with no invented zero-denominator value. */
export function financePercentage(part: string | number | null | undefined, total: string | number | null | undefined): number | null {
  const denominator = new Prisma.Decimal(total || 0);
  return denominator.gt(0)
    ? new Prisma.Decimal(part || 0).div(denominator).mul(100).toDecimalPlaces(1).toNumber()
    : null;
}
