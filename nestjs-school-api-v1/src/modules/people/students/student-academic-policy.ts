import { BadRequestException, ConflictException } from '@nestjs/common';

export type AcademicYearLike = {
  status?: string | null;
  deletedAt?: Date | null;
  startDate: Date;
  endDate: Date;
};

export function normalizeAcademicYearStatus(status: string | null | undefined): string {
  return String(status || 'active')
    .trim()
    .toLowerCase();
}

/**
 * The Students grade/class columns are a current operational projection.
 * Only the active year containing today may update that projection.
 */
export function isCurrentAcademicYear(year: AcademicYearLike, now: Date = new Date()): boolean {
  if (year.deletedAt) return false;
  if (normalizeAcademicYearStatus(year.status) !== 'active') return false;
  return new Date(year.startDate) <= now && new Date(year.endDate) >= now;
}

export function assertAcademicYearCommandAllowed(
  year: AcademicYearLike,
  historicalCorrectionReason?: string,
): void {
  const status = normalizeAcademicYearStatus(year.status);
  if (status === 'archived' && !historicalCorrectionReason?.trim()) {
    throw new ConflictException(
      'Archived academic years are read-only; provide an authorized correction reason',
    );
  }
  if (status === 'closed' && !historicalCorrectionReason?.trim()) {
    throw new ConflictException(
      'Closed academic years are read-only for ordinary operations; provide a correction reason',
    );
  }
}

export function assertPromotionChronology(
  sourceYear: AcademicYearLike,
  targetYear: AcademicYearLike,
  sourceGradeOrder: number,
  targetGradeOrder: number,
): void {
  assertPromotionYearChronology(sourceYear, targetYear);
  if (targetGradeOrder <= sourceGradeOrder) {
    throw new BadRequestException(
      'Promotion must move to a higher configured grade; repetition requires a separate enrollment workflow',
    );
  }
}

export function assertPromotionYearChronology(
  sourceYear: AcademicYearLike,
  targetYear: AcademicYearLike,
): void {
  if (normalizeAcademicYearStatus(targetYear.status) !== 'active') {
    throw new ConflictException('Promotion target academic year must be active');
  }
  if (normalizeAcademicYearStatus(sourceYear.status) === 'archived') {
    throw new ConflictException('Archived source academic years cannot be promoted');
  }
  if (new Date(targetYear.startDate) <= new Date(sourceYear.startDate)) {
    throw new BadRequestException(
      'Promotion target academic year must start after the source academic year',
    );
  }
  if (new Date(targetYear.endDate) <= new Date(sourceYear.endDate)) {
    throw new BadRequestException(
      'Promotion target academic year must end after the source academic year',
    );
  }
}
