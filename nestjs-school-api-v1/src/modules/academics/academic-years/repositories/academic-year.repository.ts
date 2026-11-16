import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AcademicYears, Prisma } from '@prisma/client';

/**
 * Type alias for Prisma Transaction Client
 * Used for running multiple operations in a single transaction
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * Academic Year Repository (Enhanced with Soft Delete + Transactions)
 *
 * **Responsibility**: Data Access Layer for Academic Years
 * - Abstracts Prisma queries from business logic
 * - Provides consistent query patterns (includes, selects)
 * - Single source of truth for database operations
 * - Makes service layer easier to test (mock repository instead of Prisma)
 * - Supports Soft Delete for data safety
 * - Supports Transactions for data consistency
 *
 * **Design Pattern**: Repository Pattern
 *
 * **Benefits**:
 * - DRY: No repeated Prisma queries across services
 * - Testability: Easy to mock in unit tests
 * - Flexibility: Can swap database without changing services
 * - Consistency: All queries use same include/select patterns
 * - Safety: Soft delete prevents accidental data loss
 * - Integrity: Transactions ensure data consistency
 *
 * **Key Enhancements**:
 * ✅ Soft Delete Support - All queries automatically filter deleted records
 * ✅ Transaction Support - Methods can run inside transactions
 * ✅ Audit Trail - Track who deleted what and when
 */
@Injectable()
export class AcademicYearRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include pattern for Academic Year queries
   *
   * **Centralized Pattern**: This ensures ALL queries return the same shape
   * If you need to add/remove fields, change it HERE ONLY
   */
  private defaultIncludes(): Prisma.AcademicYearsInclude {
    return {
      schools: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
    };
  }

  /**
   * Base where clause for filtering out soft-deleted records
   *
   * **IMPORTANT**: This is automatically added to ALL queries
   * to prevent returning deleted academic years
   *
   * @param includeDeleted - Set to true to include deleted records (for admin recovery)
   */
  private baseWhere(includeDeleted = false): Prisma.AcademicYearsWhereInput {
    if (includeDeleted) {
      return {};
    }
    return {
      deletedAt: null, // Only return non-deleted records
    };
  }

  /**
   * Create a new academic year
   *
   * **Transaction Support**: Can run inside a transaction
   *
   * @param data - Academic year data (without relations)
   * @param tx - Optional Prisma transaction client
   * @returns Created academic year with school relation
   *
   * @example
   * // Without transaction
   * const year = await repository.create(data);
   *
   * // With transaction
   * await prisma.$transaction(async (tx) => {
   *   const year = await repository.create(data, tx);
   *   // ... other operations
   * });
   */
  async create(
    data: Prisma.AcademicYearsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<AcademicYears> {
    const prismaClient = tx || this.prisma;

    return prismaClient.academicYears.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Find academic year by ID
   *
   * **Soft Delete**: Returns null if record is soft-deleted
   *
   * @param id - Academic year UUID
   * @param includeDeleted - Set to true to include deleted records
   * @returns Academic year with school relation, or null if not found
   */
  async findById(
    id: string,
    includeDeleted = false,
    tx?: PrismaTransaction,
  ): Promise<AcademicYears | null> {
    const client = tx || this.prisma;
    const academicYear = await client.academicYears.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });

    // Filter out soft-deleted records unless explicitly requested
    if (academicYear && !includeDeleted && academicYear.deletedAt) {
      return null;
    }

    return academicYear;
  }

  /**
   * Find all academic years with filtering and pagination
   *
   * **Soft Delete**: Automatically excludes deleted records
   *
   * @param where - Prisma where clause for filtering
   * @param options - Pagination and sorting options
   * @param includeDeleted - Set to true to include deleted records
   * @returns Array of academic years with school relation
   */
  async findMany(
    where: Prisma.AcademicYearsWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.AcademicYearsOrderByWithRelationInput;
    },
    includeDeleted = false,
  ): Promise<AcademicYears[]> {
    return this.prisma.academicYears.findMany({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
      include: this.defaultIncludes(),
      ...options,
    });
  }

  /**
   * Count academic years matching filter
   *
   * **Soft Delete**: Automatically excludes deleted records
   *
   * @param where - Prisma where clause for filtering
   * @param includeDeleted - Set to true to include deleted records
   * @returns Total count
   */
  async count(where: Prisma.AcademicYearsWhereInput, includeDeleted = false): Promise<number> {
    return this.prisma.academicYears.count({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find first academic year matching criteria
   *
   * **Use Case**: Finding current year, finding overlapping year
   * **Soft Delete**: Automatically excludes deleted records
   *
   * @param where - Prisma where clause
   * @param includeDeleted - Set to true to include deleted records
   * @returns First matching academic year, or null
   */
  async findFirst(
    where: Prisma.AcademicYearsWhereInput,
    includeDeleted = false,
  ): Promise<AcademicYears | null> {
    return this.prisma.academicYears.findFirst({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Update academic year by ID
   *
   * **Transaction Support**: Can run inside a transaction
   *
   * @param id - Academic year UUID
   * @param data - Update data
   * @param tx - Optional Prisma transaction client
   * @returns Updated academic year with school relation
   */
  async update(
    id: string,
    data: Prisma.AcademicYearsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<AcademicYears> {
    const prismaClient = tx || this.prisma;

    return prismaClient.academicYears.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Soft delete academic year by ID
   *
   * **IMPORTANT**: This does NOT permanently delete the record.
   * Instead, it sets deletedAt and deletedBy fields.
   *
   * **Benefits**:
   * - Data can be recovered if deleted by mistake
   * - Audit trail of who deleted what and when
   * - Related records (students, grades, etc.) are preserved
   *
   * **Transaction Support**: Can run inside a transaction
   *
   * @param id - Academic year UUID
   * @param deletedBy - User ID who performed the deletion
   * @param tx - Optional Prisma transaction client
   * @returns Soft-deleted academic year
   *
   * @example
   * // Soft delete with user tracking
   * const deleted = await repository.softDelete(yearId, currentUser.id);
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<AcademicYears> {
    const prismaClient = tx || this.prisma;

    return prismaClient.academicYears.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy,
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Restore soft-deleted academic year
   *
   * **Use Case**: Admin recovery of accidentally deleted records
   *
   * @param id - Academic year UUID
   * @param tx - Optional Prisma transaction client
   * @returns Restored academic year
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<AcademicYears> {
    const prismaClient = tx || this.prisma;

    return prismaClient.academicYears.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * HARD delete academic year by ID
   *
   * **⚠️ DANGER**: This PERMANENTLY deletes the record.
   * Use this ONLY when absolutely necessary (e.g., GDPR compliance).
   *
   * **Recommendation**: Use softDelete() instead in 99% of cases.
   *
   * @param id - Academic year UUID
   * @param tx - Optional Prisma transaction client
   * @returns Deleted academic year
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<AcademicYears> {
    const prismaClient = tx || this.prisma;

    return prismaClient.academicYears.delete({
      where: { id },
    });
  }

  /**
   * Find current academic year for a school
   *
   * **Business Rule**: Current year = startDate <= now <= endDate
   * **Soft Delete**: Automatically excludes deleted records
   *
   * @param schoolId - School UUID
   * @returns Current academic year, or null if none active
   */
  async findCurrentYear(schoolId: string): Promise<AcademicYears | null> {
    const now = new Date();

    return this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
        startDate: { lte: now },
        endDate: { gte: now },
        ...this.baseWhere(), // Exclude deleted
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Find overlapping academic year
   *
   * **Business Rule**: Overlap occurs when:
   * - New start is within existing year range, OR
   * - New end is within existing year range
   *
   * **Soft Delete**: Automatically excludes deleted records from overlap check
   *
   * @param schoolId - School UUID
   * @param startDate - New year start date
   * @param endDate - New year end date
   * @param excludeId - Exclude this ID from check (for updates)
   * @returns Overlapping year, or null if none
   */
  async findOverlappingYear(
    schoolId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
    tx?: PrismaTransaction,
  ): Promise<AcademicYears | null> {
    const client = tx || this.prisma;
    return client.academicYears.findFirst({
      where: {
        schoolId,
        id: excludeId ? { not: excludeId } : undefined,
        ...this.baseWhere(), // Exclude deleted from overlap check
        AND: [{ startDate: { lte: endDate } }, { endDate: { gte: startDate } }],
      },
      include: this.defaultIncludes(),
    });
  }

  async findActiveYear(
    schoolId: string,
    excludeId?: string,
    tx?: PrismaTransaction,
  ): Promise<AcademicYears | null> {
    const client = tx || this.prisma;
    return client.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
        id: excludeId ? { not: excludeId } : undefined,
        ...this.baseWhere(),
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Check if school exists
   *
   * **Purpose**: Validation before creating/updating academic year
   *
   * @param schoolId - School UUID
   * @returns true if school exists, false otherwise
   */
  async schoolExists(schoolId: string, tx?: PrismaTransaction): Promise<boolean> {
    const client = tx || this.prisma;
    const count = await client.schools.count({
      where: { id: schoolId },
    });
    return count > 0;
  }

  /**
   * Bulk create multiple academic years in a single transaction
   *
   * **Use Case**: Initial school setup, bulk import
   * **Transaction**: Automatically runs in a transaction (all or nothing)
   *
   * @param data - Array of academic year data
   * @returns Number of created records
   *
   * @example
   * const count = await repository.bulkCreate([
   *   { name: '2023-2024', startDate: ..., endDate: ..., schools: { connect: { id: schoolId } } },
   *   { name: '2024-2025', startDate: ..., endDate: ..., schools: { connect: { id: schoolId } } },
   * ]);
   */
  async bulkCreate(data: Prisma.AcademicYearsCreateInput[]): Promise<number> {
    const result = await this.prisma.$transaction(
      data.map((item) =>
        this.prisma.academicYears.create({
          data: item,
        }),
      ),
    );

    return result.length;
  }

  /**
   * Bulk soft delete multiple academic years
   *
   * **Transaction**: Automatically runs in a transaction (all or nothing)
   *
   * @param ids - Array of academic year IDs
   * @param deletedBy - User ID who performed the deletion
   * @returns Number of deleted records
   */
  async bulkSoftDelete(ids: string[], deletedBy: string): Promise<number> {
    const result = await this.prisma.academicYears.updateMany({
      where: {
        id: { in: ids },
        deletedAt: null, // Only delete non-deleted records
      },
      data: {
        deletedAt: new Date(),
        deletedBy,
      },
    });

    return result.count;
  }
}
