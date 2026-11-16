import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { AcademicYearRepository } from '../repositories/academic-year.repository';
import { assertValidAcademicStatus } from '../../academic-lifecycle';
import { PrismaTransaction } from '../repositories/academic-year.repository';

/**
 * Academic Year Validation Service
 *
 * **Single Responsibility**: Business Rule Validation ONLY
 *
 * **Responsibilities**:
 * - Validate school existence
 * - Validate date ranges
 * - Check for overlapping years
 * - Validate academic year existence
 *
 * **NOT Responsible For**:
 * - ❌ CRUD operations → AcademicYearService
 * - ❌ Queries → AcademicYearQueryService
 * - ❌ Database access → AcademicYearRepository
 *
 * **Benefits**:
 * - Business rules are explicit
 * - Easy to test
 * - Reusable validation logic
 * - Changes don't affect other services
 */
@Injectable()
export class AcademicYearValidationService {
  constructor(private readonly repository: AcademicYearRepository) {}

  /**
   * Validate school existence
   *
   * **Business Rule**: Cannot create academic year for non-existent school
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school doesn't exist
   */
  async validateSchoolExists(schoolId: string, tx?: PrismaTransaction): Promise<void> {
    const exists = tx
      ? await this.repository.schoolExists(schoolId, tx)
      : await this.repository.schoolExists(schoolId);

    if (!exists) {
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate date range
   *
   * **Business Rules**:
   * 1. Start date must be on or before the inclusive end date
   * 2. Dates must be valid
   *
   * @param startDate - Academic year start date
   * @param endDate - Academic year end date
   * @throws BadRequestException if dates are invalid
   */
  validateDateRange(startDate: Date, endDate: Date): void {
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Check if dates are valid
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    // Stored calendar dates are inclusive; a one-day year is valid.
    if (start > end) {
      throw new BadRequestException('Start date must be on or before end date');
    }

    // Optional: Check if year span is reasonable (e.g., not more than 2 years)
    const yearSpan = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365);
    if (yearSpan > 2) {
      throw new BadRequestException('Academic year span cannot exceed 2 years');
    }
  }

  /**
   * Validate no overlapping years
   *
   * **Business Rule**: A school cannot have overlapping academic years
   *
   * **Overlap Definition**:
   * - New start is within existing year range, OR
   * - New end is within existing year range
   *
   * **Example**:
   * ```
   * Existing: [2023-09-01] to [2024-06-30]
   * New:      [2024-01-01] to [2024-12-31]
   * Result:   ❌ CONFLICT (2024-01-01 is within existing range)
   * ```
   *
   * @param schoolId - School UUID
   * @param startDate - New year start date
   * @param endDate - New year end date
   * @param excludeId - Optional: exclude this year ID (for updates)
   * @throws ConflictException if overlap detected
   */
  async validateNoOverlap(
    schoolId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
    tx?: PrismaTransaction,
  ): Promise<void> {
    const overlappingYear = tx
      ? await this.repository.findOverlappingYear(
          schoolId,
          new Date(startDate),
          new Date(endDate),
          excludeId,
          tx,
        )
      : await this.repository.findOverlappingYear(
          schoolId,
          new Date(startDate),
          new Date(endDate),
          excludeId,
        );

    if (overlappingYear) {
      throw new ConflictException(
        `Academic year overlaps with existing year: ${overlappingYear.name} ` +
          `(${overlappingYear.startDate.toISOString().split('T')[0]} to ` +
          `${overlappingYear.endDate.toISOString().split('T')[0]})`,
      );
    }
  }

  async validateOnlyActiveYear(
    schoolId: string,
    excludeId?: string,
    tx?: PrismaTransaction,
  ): Promise<void> {
    const findActiveYear = (this.repository as any).findActiveYear;
    if (!findActiveYear) return;
    const activeYear = await findActiveYear.call(this.repository, schoolId, excludeId, tx);
    if (activeYear) {
      throw new ConflictException(`School already has an active academic year: ${activeYear.name}`);
    }
  }

  /**
   * Validate academic year exists
   *
   * @param id - Academic year UUID
   * @throws NotFoundException if not found
   * @returns Academic year (for chaining)
   */
  async validateExists(id: string, includeDeleted = false, tx?: PrismaTransaction) {
    const academicYear = tx
      ? await this.repository.findById(id, includeDeleted, tx)
      : await this.repository.findById(id, includeDeleted);

    if (!academicYear) {
      throw new NotFoundException(`Academic year with ID ${id} not found`);
    }

    return academicYear;
  }

  /**
   * Validate complete create request
   *
   * **Composite Validation**: Runs all creation rules
   *
   * Rules checked:
   * 1. School exists
   * 2. Date range is valid
   * 3. No overlapping years
   *
   * @param schoolId - School UUID
   * @param startDate - Academic year start
   * @param endDate - Academic year end
   */
  async validateCreate(
    schoolId: string,
    startDate: Date,
    endDate: Date,
    status = 'active',
    tx?: PrismaTransaction,
  ): Promise<void> {
    // Rule 1: School must exist
    await this.validateSchoolExists(schoolId, tx);

    // Rule 2: Date range must be valid
    this.validateDateRange(startDate, endDate);

    assertValidAcademicStatus(status, 'Academic year');

    if (status === 'active') {
      await this.validateOnlyActiveYear(schoolId, undefined, tx);
    }

    // Rule 3: No overlapping years
    await this.validateNoOverlap(schoolId, startDate, endDate, undefined, tx);
  }

  /**
   * Validate complete update request
   *
   * **Composite Validation**: Runs all update rules
   *
   * Rules checked:
   * 1. Academic year exists
   * 2. If school changed, new school must exist
   * 3. If dates changed, validate date range
   * 4. If dates or school changed, check no overlap
   *
   * @param id - Academic year UUID
   * @param schoolId - New school ID (optional)
   * @param startDate - New start date (optional)
   * @param endDate - New end date (optional)
   */
  async validateUpdate(
    id: string,
    schoolId?: string,
    startDate?: Date,
    endDate?: Date,
    tx?: PrismaTransaction,
  ): Promise<void> {
    // Rule 1: Must exist
    const existing = await this.validateExists(id, false, tx);

    // Rule 2: If school changed, validate new school
    if (schoolId && schoolId !== existing.schoolId) {
      await this.validateSchoolExists(schoolId, tx);
    }

    // Determine final values (existing or new)
    const finalSchoolId = schoolId || existing.schoolId!;
    const finalStartDate = startDate ? new Date(startDate) : existing.startDate;
    const finalEndDate = endDate ? new Date(endDate) : existing.endDate;

    // Rule 3: Validate date range (if any date changed)
    if (startDate || endDate) {
      this.validateDateRange(finalStartDate, finalEndDate);
    }

    // Rule 4: Check overlap (if dates or school changed)
    if (schoolId || startDate || endDate) {
      await this.validateNoOverlap(finalSchoolId, finalStartDate, finalEndDate, id, tx);
    }
  }
}
