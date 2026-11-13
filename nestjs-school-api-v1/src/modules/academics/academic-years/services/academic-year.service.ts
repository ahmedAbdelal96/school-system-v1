import {
  Injectable,
  forwardRef,
  Inject,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CreateAcademicYearDto, UpdateAcademicYearDto } from '../dto';
import { AcademicYearEntity } from '../entities/academic-year.entity';
import { AcademicYearRepository } from '../repositories/academic-year.repository';
import { AcademicYearValidationService } from './academic-year-validation.service';
import { CountersService } from '../../../platform/counters/counters.service';
import {
  assertAcademicStatusTransition,
  assertValidAcademicStatus,
  normalizeAcademicStatus,
} from '../../academic-lifecycle';

/**
 * Academic Year Service (Enhanced with Transactions + Soft Delete + Cache Invalidation)
 *
 * **Single Responsibility**: CRUD Operations ONLY
 *
 * **Responsibilities**:
 * - Create academic year (with transaction)
 * - Update academic year (with transaction)
 * - Soft delete academic year (with audit trail)
 * - Invalidate cache after mutations
 * - Map entities for presentation
 *
 * **NOT Responsible For**:
 * - ❌ Queries/filtering → AcademicYearQueryService
 * - ❌ Validation → AcademicYearValidationService
 * - ❌ Database access → AcademicYearRepository
 *
 * **Key Enhancements**:
 * ✅ Transaction Support - All write operations run in transactions
 * ✅ Soft Delete - Data safety with audit trail
 * ✅ Rollback Safety - If validation fails after update, transaction rolls back
 * ✅ Cache Invalidation - Clears cache after mutations for data freshness
 *
 * **Benefits**:
 * - Focused on write operations
 * - Data integrity via transactions
 * - Data safety via soft delete
 * - Cache consistency via invalidation
 * - Small and maintainable (~200 lines)
 * - Easy to test
 */
@Injectable()
export class AcademicYearService {
  constructor(
    private readonly repository: AcademicYearRepository,
    private readonly validationService: AcademicYearValidationService,
    private readonly logger: AppLoggerService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => 'AcademicYearQueryService'))
    private readonly queryService: any, // Use any to avoid circular dependency issues
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(AcademicYearService.name);
  }

  /**
   * Create a new academic year
   *
   * **Transaction Flow**:
   * 1. Validate (school exists, dates valid, no overlap)
   * 2. Create in database
   * 3. Invalidate cache for the school
   * 4. If any step fails, nothing is saved (rollback)
   *
   * **Why Transaction?**
   * - Ensures validation and creation are atomic
   * - If creation fails after validation passes, no inconsistent state
   *
   * @param createDto - Academic year data
   * @returns Created academic year entity
   */
  async create(createDto: CreateAcademicYearDto): Promise<AcademicYearEntity> {
    this.logger.log(`Creating academic year: ${createDto.name}`);

    const result = await this.prisma.$transaction(async (tx) => {
      // Step 1: Validate
      await this.validationService.validateCreate(
        createDto.schoolId,
        new Date(createDto.startDate),
        new Date(createDto.endDate),
        createDto.status,
      );

      // Step 2: Create
      const academicYear = await this.repository.create(
        {
          name: createDto.name,
          nameAr: createDto.nameAr,
          startDate: new Date(createDto.startDate),
          endDate: new Date(createDto.endDate),
          status: createDto.status ?? 'active',
          schools: {
            connect: { id: createDto.schoolId },
          },
        },
        tx as any, // Pass transaction
      );
      await this.countersService.incrementCounters(
        createDto.schoolId,
        'academic-years',
        {
          total: 1,
          active: 1,
        },
        'list',
        tx as any,
      );

      this.logger.log(`Academic year created: ${academicYear.id}`);

      return this.toEntity(academicYear);
    });

    // Step 3: Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, createDto.schoolId);
    }

    return result;
  }

  /**
   * Update an academic year
   *
   * **Transaction Flow**:
   * 1. Validate (exists, dates valid, no overlap, school exists)
   * 2. Update in database
   * 3. Invalidate cache
   * 4. If any step fails, changes are rolled back
   *
   * **Why Transaction?**
   * - Prevents partial updates if validation fails
   * - Ensures data consistency
   * - If update fails after validation, database stays unchanged
   *
   * @param id - Academic year UUID
   * @param updateDto - Update data
   * @returns Updated academic year entity
   */
  async update(id: string, updateDto: UpdateAcademicYearDto): Promise<AcademicYearEntity> {
    this.logger.log(`Updating academic year with ID: ${id}`);

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await this.validationService.validateExists(id);
      assertAcademicStatusTransition(existing.status, updateDto.status, 'Academic year');
      assertValidAcademicStatus(updateDto.status, 'Academic year');

      const datesChanged = Boolean(updateDto.startDate || updateDto.endDate);
      const schoolChanged = Boolean(updateDto.schoolId && updateDto.schoolId !== existing.schoolId);
      if (datesChanged || schoolChanged) {
        await this.ensureNoDependentRecords(id, tx);
      }

      // Step 1: Validate
      await this.validationService.validateUpdate(
        id,
        updateDto.schoolId,
        updateDto.startDate ? new Date(updateDto.startDate) : undefined,
        updateDto.endDate ? new Date(updateDto.endDate) : undefined,
      );
      if (updateDto.status === 'active') {
        await this.validationService.validateOnlyActiveYear(
          updateDto.schoolId ?? existing.schoolId!,
          id,
        );
      }

      // Step 2: Build update data
      const updateData: any = {};
      if (updateDto.name) updateData.name = updateDto.name;
      if (updateDto.nameAr !== undefined) updateData.nameAr = updateDto.nameAr;
      if (updateDto.startDate) updateData.startDate = new Date(updateDto.startDate);
      if (updateDto.endDate) updateData.endDate = new Date(updateDto.endDate);
      if (updateDto.status) updateData.status = updateDto.status;
      if (updateDto.schoolId) {
        updateData.schools = {
          connect: { id: updateDto.schoolId },
        };
      }

      // Step 3: Update
      const updatedYear = await this.repository.update(id, updateData, tx as any);

      this.logger.log(`Academic year updated: ${updatedYear.id}`);

      return this.toEntity(updatedYear);
    });

    // Step 4: Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.schoolId);
    }

    return result;
  }

  /**
   * Soft delete an academic year
   *
   * **IMPORTANT**: This does NOT permanently delete the record.
   * Instead, it marks it as deleted with timestamp and user info.
   *
   * **Benefits**:
   * - Can be recovered if deleted by mistake
   * - Audit trail (who deleted, when)
   * - Related data (students, grades) is preserved
   *
   * **Transaction**: Runs in transaction for consistency
   *
   * @param id - Academic year UUID
   * @param currentUserId - ID of user performing deletion (for audit)
   * @returns Success message
   *
   * @example
   * // In controller, pass current user ID
   * await service.remove(yearId, req.user.id);
   */
  async remove(id: string, currentUserId: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting academic year with ID: ${id} by user: ${currentUserId}`);

    // Get academic year before deletion (for cache invalidation)
    const academicYear = await this.validationService.validateExists(id);
    const schoolId = academicYear.schoolId;
    if (!schoolId) {
      throw new BadRequestException('Academic year must belong to a school');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await this.ensureNoDependentRecords(id, tx);
      // Step 1: Soft delete (mark as deleted)
      await this.repository.softDelete(id, currentUserId, tx as any);
      await this.countersService.incrementCounters(
        schoolId,
        'academic-years',
        {
          deleted: 1,
          active: -1,
        },
        'list',
        tx as any,
      );

      this.logger.log(`Academic year soft deleted: ${id}`);

      return { message: 'Academic year deleted successfully' };
    });

    // Step 2: Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache && schoolId) {
      await this.queryService.clearCache(id, schoolId);
    }

    return result;
  }

  /**
   * Restore a soft-deleted academic year
   *
   * **Use Case**: Admin recovery of accidentally deleted academic year
   *
   * **Transaction**: Runs in transaction for consistency
   *
   * @param id - Academic year UUID
   * @returns Restored academic year entity
   */
  async restore(id: string): Promise<AcademicYearEntity> {
    this.logger.log(`Restoring academic year with ID: ${id}`);

    const result = await this.prisma.$transaction(async (tx) => {
      // Find including deleted records
      const academicYear = await this.repository.findById(id, true);

      if (!academicYear) {
        this.logger.error(`Academic year not found for restoration: ${id}`);
        throw new NotFoundException(`Academic year with ID ${id} not found`);
      }

      if (!academicYear.deletedAt) {
        this.logger.warn(`Academic year is not deleted: ${id}`);
        throw new BadRequestException(`Academic year with ID ${id} is not deleted`);
      }

      if (normalizeAcademicStatus(academicYear.status) === 'active') {
        await this.validationService.validateOnlyActiveYear(academicYear.schoolId!, id);
      }
      await this.validationService.validateNoOverlap(
        academicYear.schoolId!,
        academicYear.startDate,
        academicYear.endDate,
        id,
      );

      // Restore
      const restored = await this.repository.restore(id, tx as any);
      await this.countersService.incrementCounters(
        restored.schoolId!,
        'academic-years',
        {
          deleted: -1,
          active: 1,
        },
        'list',
        tx as any,
      );

      this.logger.log(`Academic year restored: ${id}`);

      return this.toEntity(restored);
    });

    // Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache) {
      await this.queryService.clearCache(result.id, result.schoolId);
    }

    return result;
  }

  /**
   * HARD delete an academic year
   *
   * **⚠️ DANGER**: This PERMANENTLY deletes the record.
   * Use this ONLY when absolutely necessary (e.g., GDPR compliance, data cleanup).
   *
   * **Recommendation**: Use remove() (soft delete) in 99% of cases.
   *
   * @param id - Academic year UUID
   * @param currentUserId - ID of user performing deletion (for logging)
   * @returns Success message
   */
  async hardDelete(id: string, currentUserId: string): Promise<{ message: string }> {
    this.logger.warn(`⚠️ HARD DELETE requested for academic year: ${id} by user: ${currentUserId}`);

    // Get academic year before deletion (for cache invalidation)
    const academicYear = await this.validationService.validateExists(id);
    const schoolId = academicYear.schoolId;

    const result = await this.prisma.$transaction(async (tx) => {
      // Hard delete
      await this.repository.hardDelete(id, tx as any);
      await this.countersService.incrementCounters(
        schoolId!,
        'academic-years',
        {
          total: -1,
          active: -1,
        },
        'list',
        tx as any,
      );

      this.logger.warn(`⚠️ Academic year PERMANENTLY deleted: ${id}`);

      return { message: 'Academic year permanently deleted' };
    });

    // Invalidate cache (after successful transaction)
    if (this.queryService?.clearCache && schoolId) {
      await this.queryService.clearCache(id, schoolId);
    }

    return result;
  }

  /**
   * Map Prisma model to Entity
   *
   * **Purpose**: Presentation layer transformation
   * - Adds computed fields (schoolName)
   * - Hides internal fields
   *
   * @param academicYear - Prisma model with school relation
   * @returns AcademicYearEntity for API response
   */
  private toEntity(academicYear: any): AcademicYearEntity {
    return new AcademicYearEntity({
      ...academicYear,
      schoolName: academicYear.schools?.name,
    });
  }

  private async ensureNoDependentRecords(id: string, tx: any): Promise<void> {
    const [grades, studentAcademicYears, studentSubjects, timetables, exams, calendar, terms] =
      await Promise.all([
        tx.grades.count({ where: { academicYearId: id } }),
        tx.studentAcademicYears.count({ where: { academicYearId: id } }),
        tx.studentSubjects.count({ where: { academicYearId: id } }),
        tx.timetables.count({ where: { academicYearId: id } }),
        tx.exams.count({ where: { academicYearId: id } }),
        tx.academicCalendar.count({ where: { academicYearId: id } }),
        tx.academicTerms.count({ where: { academicYearId: id, isDeleted: false } }),
      ]);

    const total =
      grades + studentAcademicYears + studentSubjects + timetables + exams + calendar + terms;
    if (total > 0) {
      throw new ConflictException(
        'Academic year has dependent records; delete or change dates only after those records are migrated',
      );
    }
  }
}
