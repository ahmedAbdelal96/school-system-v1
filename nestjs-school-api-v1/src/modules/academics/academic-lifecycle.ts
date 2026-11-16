import { BadRequestException, ConflictException } from '@nestjs/common';

export const ACADEMIC_YEAR_STATUSES = ['draft', 'active', 'closed', 'archived'] as const;
export type AcademicYearStatus = (typeof ACADEMIC_YEAR_STATUSES)[number];

export const ACADEMIC_TERM_STATUSES = ['draft', 'active', 'closed', 'archived'] as const;
export type AcademicTermStatus = (typeof ACADEMIC_TERM_STATUSES)[number];

const TRANSITIONS: Record<string, readonly string[]> = {
  draft: ['active', 'archived'],
  active: ['closed'],
  closed: ['active', 'archived'],
  archived: [],
};

export function normalizeAcademicStatus(status: string | null | undefined): string {
  return String(status || 'active')
    .trim()
    .toLowerCase();
}

export function assertValidAcademicStatus(status: string | undefined, label: string): void {
  if (status && !ACADEMIC_YEAR_STATUSES.includes(status as AcademicYearStatus)) {
    throw new BadRequestException(
      `${label} status must be one of: ${ACADEMIC_YEAR_STATUSES.join(', ')}`,
    );
  }
}

export function assertAcademicStatusTransition(
  currentStatus: string | null | undefined,
  nextStatus: string | undefined,
  label: string,
): void {
  if (!nextStatus) return;
  assertValidAcademicStatus(nextStatus, label);
  const current = normalizeAcademicStatus(currentStatus);
  if (current === nextStatus) return;
  if (!TRANSITIONS[current]?.includes(nextStatus)) {
    throw new ConflictException(`${label} cannot transition from ${current} to ${nextStatus}`);
  }
}

export function assertDateRangeInside(
  startDate: Date,
  endDate: Date,
  containerStart: Date,
  containerEnd: Date,
  label: string,
): void {
  if (startDate > endDate) {
    throw new BadRequestException(`${label} start date must be on or before end date`);
  }
  if (startDate < containerStart || endDate > containerEnd) {
    throw new BadRequestException(`${label} dates must be within the academic year range`);
  }
}

export function rangesOverlap(
  firstStart: Date,
  firstEnd: Date,
  secondStart: Date,
  secondEnd: Date,
): boolean {
  return firstStart <= secondEnd && firstEnd >= secondStart;
}
