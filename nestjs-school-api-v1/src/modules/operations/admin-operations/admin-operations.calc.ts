import { Prisma } from '@prisma/client';

/** Pure calculations for admin operations — unit-tested, no DB. */

export function allocateCapacity(
  capacity: number | null | undefined,
  alreadyRegistered: number,
  candidateCount: number,
): { registered: number; waitlisted: number } {
  if (capacity === null || capacity === undefined) {
    return { registered: candidateCount, waitlisted: 0 };
  }
  const free = Math.max(0, capacity - alreadyRegistered);
  const registered = Math.min(free, candidateCount);
  return { registered, waitlisted: candidateCount - registered };
}

/**
 * Absence deduction = base / workDaysPerMonth * (absentDays*rate + lateDays*lateRate),
 * rounded half-up to 2dp, never above base salary. Paid leave / permission
 * days are excluded by the caller (only absent/late counts arrive here).
 */
export function computeAbsenceDeduction(input: {
  baseSalary: number | string | Prisma.Decimal;
  absentDays: number;
  lateDays?: number;
  workDaysPerMonth: number;
  absenceRate: number | string | Prisma.Decimal;
  lateRate?: number | string | Prisma.Decimal;
}): Prisma.Decimal {
  const base = new Prisma.Decimal(input.baseSalary);
  const divisor = input.workDaysPerMonth > 0 ? input.workDaysPerMonth : 30;
  const weighted = new Prisma.Decimal(input.absentDays)
    .mul(new Prisma.Decimal(input.absenceRate))
    .plus(new Prisma.Decimal(input.lateDays ?? 0).mul(new Prisma.Decimal(input.lateRate ?? 0)));
  const raw = base.div(divisor).mul(weighted);
  const capped = Prisma.Decimal.min(raw, base);
  return capped.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function stocktakeDiff(expectedAvailableIds: string[], countedIds: string[]) {
  const counted = new Set(countedIds);
  const expected = new Set(expectedAvailableIds);
  return {
    counted: countedIds.length,
    missing: expectedAvailableIds.filter((id) => !counted.has(id)),
    unexpected: countedIds.filter((id) => !expected.has(id)),
  };
}

/** Late when gate scan time (HH:mm local string) is after the cutoff. */
export function isLateArrival(scanHHmm: string, cutoffHHmm: string): boolean {
  return scanHHmm > cutoffHHmm;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').replace(/^00/, '+');
}
