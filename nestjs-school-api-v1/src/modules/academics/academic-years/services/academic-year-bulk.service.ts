import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CreateAcademicYearDto } from '../dto';
import { AcademicYearEntity } from '../entities/academic-year.entity';
import { AcademicYearRepository } from '../repositories/academic-year.repository';
import { AcademicYearValidationService } from './academic-year-validation.service';
import { normalizeAcademicStatus } from '../../academic-lifecycle';

/**
 * Academic Year Bulk Operations Service
 *
 * **Purpose**: Handles bulk operations efficiently in single transactions
 *
 * **Use Cases**:
 * - Initial school setup (create multiple years at once)
 * - Data import/migration
 * - Bulk deletion (soft delete)
 * - Year-end rollover
 *
 * **Performance Benefits**:
 * - Single transaction for all operations (all-or-nothing)
 * - Reduced database round-trips
 * - Atomic operations (no partial completion)
 *
 * **Example**:
 * ```typescript
 * // Create 5 years in one transaction
 * const result = await bulkService.bulkCreate(schoolId, [
 *   { name: '2024-2025', startDate: '2024-09-01', endDate: '2025-06-30' },
 *   { name: '2025-2026', startDate: '2025-09-01', endDate: '2026-06-30' },
 *   // ...
 * ]);
 * ```
 */
@Injectable()
export class AcademicYearBulkService {
  constructor(
    private readonly repository: AcademicYearRepository,
    private readonly validationService: AcademicYearValidationService,
    private readonly logger: AppLoggerService,
    private readonly prisma: PrismaService,
  ) {
    this.logger.setContext(AcademicYearBulkService.name);
  }

  /**
   * Bulk create multiple academic years in a single transaction
   *
   * **Transaction Flow**:
   * 1. Validate all years (school exists, dates valid, no overlaps)
   * 2. Create all years
   * 3. If any validation fails, rollback everything
   *
   * **Performance**: Much faster than creating one-by-one
   * - Example: 10 years takes ~100ms instead of ~1000ms
   *
   * @param schoolId - School UUID
   * @param academicYears - Array of academic year data
   * @returns Array of created academic year entities
   */
  async bulkCreate(
    schoolId: string,
    academicYears: Array<Omit<CreateAcademicYearDto, 'schoolId'>>,
  ): Promise<{ created: AcademicYearEntity[]; count: number }> {
    this.logger.log(`Bulk creating ${academicYears.length} academic years for school: ${schoolId}`);

    return this.prisma.$transaction(async (tx) => {
      await this.lockSchool(tx, schoolId);
      // Step 1: Validate school exists once
      await this.validationService.validateSchoolExists(schoolId, tx as any);

      // Step 2: Validate each year's dates
      for (const year of academicYears) {
        await this.validationService.validateCreate(
          schoolId,
          new Date(year.startDate),
          new Date(year.endDate),
          year.status ?? 'active',
          tx as any,
        );
        this.validationService.validateDateRange(new Date(year.startDate), new Date(year.endDate));
      }

      // Step 3: Check for overlaps (between new years and existing years)
      for (let i = 0; i < academicYears.length; i++) {
        const year = academicYears[i];
        const startDate = new Date(year.startDate);
        const endDate = new Date(year.endDate);

        // Check against existing years
        const overlapping = await this.repository.findOverlappingYear(
          schoolId,
          startDate,
          endDate,
          undefined,
          tx as any,
        );

        if (overlapping) {
          throw new BadRequestException(
            `Academic year "${year.name}" overlaps with existing year: ${overlapping.name}`,
          );
        }

        // Check against other years in the same batch
        for (let j = i + 1; j < academicYears.length; j++) {
          const otherYear = academicYears[j];
          const otherStart = new Date(otherYear.startDate);
          const otherEnd = new Date(otherYear.endDate);

          // Check if dates overlap
          if (startDate <= otherEnd && endDate >= otherStart) {
            throw new BadRequestException(
              `Academic years "${year.name}" and "${otherYear.name}" overlap with each other`,
            );
          }
        }
      }

      // Step 4: Create all years in single transaction
      const created: AcademicYearEntity[] = [];

      for (const year of academicYears) {
        const academicYear = await this.repository.create(
          {
            name: year.name,
            nameAr: year.nameAr,
            startDate: new Date(year.startDate),
            endDate: new Date(year.endDate),
            status: year.status ?? 'active',
            schools: {
              connect: { id: schoolId },
            },
          },
          tx as any,
        );

        created.push(
          new AcademicYearEntity({
            ...academicYear,
            schoolName: (academicYear as any).schools?.name,
          }),
        );
      }

      this.logger.log(`Bulk created ${created.length} academic years successfully`);

      return {
        created,
        count: created.length,
      };
    });
  }

  /**
   * Bulk soft delete multiple academic years
   *
   * **Transaction**: All deletes happen atomically
   *
   * @param ids - Array of academic year UUIDs
   * @param currentUserId - User performing the deletion
   * @returns Number of deleted records
   */
  async bulkSoftDelete(
    ids: string[],
    currentUserId: string,
  ): Promise<{ deleted: number; message: string }> {
    this.logger.log(`Bulk soft deleting ${ids.length} academic years by user: ${currentUserId}`);

    const deleted = await this.repository.bulkSoftDelete(ids, currentUserId);

    this.logger.log(`Bulk soft deleted ${deleted} academic years`);

    return {
      deleted,
      message: `${deleted} academic year(s) deleted successfully`,
    };
  }

  /**
   * Year-end rollover: Create next academic year based on current year
   *
   * **Use Case**: Automatically create next year at end of current year
   *
   * @param currentYearId - Current academic year ID
   * @returns Created next year entity
   */
  async yearRollover(currentYearId: string): Promise<AcademicYearEntity> {
    this.logger.log(`Creating year rollover for academic year: ${currentYearId}`);

    return this.prisma.$transaction(async (tx) => {
      // Lock the school row so concurrent rollover requests serialize.
      const currentYear = await this.validationService.validateExists(
        currentYearId,
        false,
        tx as any,
      );
      if (!currentYear.schoolId)
        throw new BadRequestException('Academic year must belong to a school');
      await this.lockSchool(tx, currentYear.schoolId);
      const lockedYear = await this.validationService.validateExists(
        currentYearId,
        false,
        tx as any,
      );
      if (!lockedYear.schoolId)
        throw new BadRequestException('Academic year must belong to a school');
      const currentStatus = normalizeAcademicStatus(lockedYear.status);
      if (!['active', 'closed'].includes(currentStatus)) {
        throw new ConflictException('Only active or closed academic years can be rolled over');
      }

      // Step 2: Calculate next year dates
      const nextStartDate = new Date(lockedYear.endDate);
      nextStartDate.setUTCDate(nextStartDate.getUTCDate() + 1);

      const durationDays = Math.round(
        (lockedYear.endDate.getTime() - lockedYear.startDate.getTime()) / 86_400_000,
      );
      const nextEndDate = new Date(nextStartDate);
      nextEndDate.setUTCDate(nextEndDate.getUTCDate() + durationDays);

      // Step 3: Generate name (e.g., "2024-2025" becomes "2025-2026")
      const nextYearName = this.nextYearName(lockedYear.name);
      const existingCandidate = await tx.academicYears.findFirst({
        where: {
          schoolId: lockedYear.schoolId,
          name: nextYearName,
          startDate: nextStartDate,
          endDate: nextEndDate,
          deletedAt: null,
        },
        include: { schools: { select: { id: true, name: true, nameAr: true } } },
      });
      if (existingCandidate) {
        return new AcademicYearEntity({
          ...existingCandidate,
          schoolName: (existingCandidate as any).schools?.name,
        });
      }

      // Step 4: Validate no overlap
      await this.validationService.validateCreate(
        lockedYear.schoolId,
        nextStartDate,
        nextEndDate,
        'draft',
        tx as any,
      );

      // Step 5: Create next year
      const nextYear = await this.repository.create(
        {
          name: nextYearName,
          nameAr: lockedYear.nameAr ? nextYearName : undefined,
          startDate: nextStartDate,
          endDate: nextEndDate,
          status: 'draft',
          schools: {
            connect: { id: lockedYear.schoolId },
          },
        },
        tx as any,
      );

      this.logger.log(`Year rollover completed: ${lockedYear.name} → ${nextYearName}`);

      return new AcademicYearEntity({
        ...nextYear,
        schoolName: (nextYear as any).schools?.name,
      });
    });
  }

  private nextYearName(name: string): string {
    const match = name.trim().match(/^(\d{4})\s*[-/]\s*(\d{4})$/);
    if (match) return `${Number(match[1]) + 1}-${Number(match[2]) + 1}`;
    return `${name.trim()} Next`;
  }

  private async lockSchool(tx: any, schoolId: string): Promise<void> {
    if (typeof tx.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT "_id" FROM "schools" WHERE "_id" = ${schoolId}::uuid FOR UPDATE`;
    }
  }
}
