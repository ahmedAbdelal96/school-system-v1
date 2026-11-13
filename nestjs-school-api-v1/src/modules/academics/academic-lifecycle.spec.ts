import { ConflictException, BadRequestException } from '@nestjs/common';
import {
  assertAcademicStatusTransition,
  assertDateRangeInside,
  rangesOverlap,
} from './academic-lifecycle';

describe('academic lifecycle rules', () => {
  it('allows the supported status transitions and rejects unsafe ones', () => {
    expect(() => assertAcademicStatusTransition('draft', 'active', 'Academic year')).not.toThrow();
    expect(() => assertAcademicStatusTransition('active', 'closed', 'Academic year')).not.toThrow();
    expect(() => assertAcademicStatusTransition('closed', 'active', 'Academic year')).not.toThrow();
    expect(() => assertAcademicStatusTransition('archived', 'active', 'Academic year')).toThrow(
      ConflictException,
    );
  });

  it('requires dates to be ordered and contained by the academic year', () => {
    expect(() =>
      assertDateRangeInside(
        new Date('2024-10-01'),
        new Date('2024-09-01'),
        new Date('2024-09-01'),
        new Date('2025-06-30'),
        'Term',
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      assertDateRangeInside(
        new Date('2024-08-01'),
        new Date('2024-10-01'),
        new Date('2024-09-01'),
        new Date('2025-06-30'),
        'Term',
      ),
    ).toThrow('within the academic year range');
  });

  it('uses half-open overlap semantics so adjacent terms are valid', () => {
    expect(
      rangesOverlap(
        new Date('2024-09-01'),
        new Date('2024-12-15'),
        new Date('2024-12-15'),
        new Date('2025-02-01'),
      ),
    ).toBe(false);
    expect(
      rangesOverlap(
        new Date('2024-09-01'),
        new Date('2024-12-15'),
        new Date('2024-12-14'),
        new Date('2025-02-01'),
      ),
    ).toBe(true);
  });
});
