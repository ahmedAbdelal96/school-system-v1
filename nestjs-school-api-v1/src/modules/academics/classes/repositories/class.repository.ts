import { Injectable, Logger } from '@nestjs/common';
import { Prisma, Classes } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';

/**
 * ============================================================================
 * CLASS REPOSITORY (DATA ACCESS LAYER)
 * ============================================================================
 *
 * **Purpose**: Abstract all Prisma queries for Classes
 *
 * **Responsibilities**:
 * - All database queries for Classes
 * - Soft delete filtering
 * - Transaction support
 * - Include relations
 * - Bulk operations
 *
 * **Benefits**:
 * ✅ Single source of truth for data access
 * ✅ Easy to mock for testing
 * ✅ Type-safe with Prisma types
 * ✅ Transaction support
 * ✅ Centralized soft delete logic
 *
 * **Design Pattern**: Repository Pattern
 *
 * ============================================================================
 */

/**
 * Type-safe Prisma Transaction
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class ClassRepository {
  private readonly logger = new Logger(ClassRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Base where clause for soft delete filtering
   *
   * **Usage**:
   * ```ts
   * const where = { ...this.baseWhere(), schoolId: 'xxx' }
   * ```
   *
   * @param includeDeleted - If true, returns all records (including deleted)
   * @returns Prisma where clause
   */
  private baseWhere(includeDeleted = false): Prisma.ClassesWhereInput {
    if (includeDeleted) {
      return {};
    }
    return {
      isDeleted: false,
    };
  }

  /**
   * Get Prisma client (for transactions)
   *
   * @param tx - Optional transaction client
   * @returns Prisma client or transaction client
   */
  private getClient(tx?: PrismaTransaction) {
    return tx || this.prisma;
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new class
   *
   * **Transaction Support**: Yes (via tx parameter)
   *
   * @param data - Prisma create input
   * @param tx - Optional transaction
   * @returns Created class
   */
  async create(data: Prisma.ClassesCreateInput, tx?: PrismaTransaction): Promise<Classes> {
    this.logger.debug(`Creating class`);

    const client = this.getClient(tx);
    return client.classes.create({ data });
  }

  /**
   * Create multiple classes in bulk
   *
   * **Performance**: Use transactions for atomicity
   *
   * @param dataArray - Array of create inputs
   * @param tx - Optional transaction
   * @returns Array of created classes
   */
  async createMany(
    dataArray: Prisma.ClassesCreateInput[],
    tx?: PrismaTransaction,
  ): Promise<Classes[]> {
    this.logger.debug(`Creating ${dataArray.length} classes`);

    const client = this.getClient(tx);

    // Use Promise.all for parallel creation
    return Promise.all(dataArray.map((data) => client.classes.create({ data })));
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  /**
   * Find class by ID
   *
   * @param id - Class UUID
   * @param includeDeleted - Include soft-deleted records
   * @returns Class or null
   */
  async findById(id: string, includeDeleted = false): Promise<Classes | null> {
    this.logger.debug(`Finding class by ID: ${id}`);

    return this.prisma.classes.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  /**
   * Find class by ID with relations
   *
   * @param id - Class UUID
   * @param includeDeleted - Include soft-deleted records
   * @returns Class with relations or null
   */
  async findByIdWithRelations(id: string, includeDeleted = false): Promise<any> {
    this.logger.debug(`Finding class by ID with relations: ${id}`);

    return this.prisma.classes.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
      include: {
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        _count: {
          select: {
            students: {
              where: { isDeleted: false },
            },
          },
        },
      },
    });
  }

  /**
   * Find many classes with filters
   *
   * @param where - Prisma where clause
   * @param skip - Skip N records
   * @param take - Take N records
   * @param orderBy - Prisma orderBy clause
   * @param includeRelations - Include gradeLevels relation
   * @returns Array of classes
   */
  async findMany(
    where: Prisma.ClassesWhereInput,
    skip?: number,
    take?: number,
    orderBy?: Prisma.ClassesOrderByWithRelationInput,
    includeRelations = false,
  ): Promise<any[]> {
    this.logger.debug(`Finding classes with filters`);

    return this.prisma.classes.findMany({
      where: {
        ...where,
        ...this.baseWhere(where.isDeleted === true),
      },
      skip,
      take,
      orderBy,
      include: includeRelations
        ? {
            gradeLevels: {
              select: {
                id: true,
                name: true,
                nameAr: true,
                code: true,
              },
            },
            _count: {
              select: {
                students: {
                  where: { isDeleted: false },
                },
              },
            },
          }
        : undefined,
    });
  }

  /**
   * Count classes
   *
   * @param where - Prisma where clause
   * @returns Count
   */
  async count(where: Prisma.ClassesWhereInput): Promise<number> {
    return this.prisma.classes.count({
      where: {
        ...where,
        ...this.baseWhere(where.isDeleted === true),
      },
    });
  }

  /**
   * Find classes by school
   *
   * @param schoolId - School UUID
   * @param includeDeleted - Include soft-deleted records
   * @returns Array of classes
   */
  async findBySchool(schoolId: string, includeDeleted = false): Promise<Classes[]> {
    this.logger.debug(`Finding classes by school: ${schoolId}`);

    return this.prisma.classes.findMany({
      where: {
        schoolId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Find all classes assigned to a specific teacher in a school
   *
   * Teacher assignment is derived from class-subject relationships.
   *
   * @param teacherId - Teacher user ID
   * @param schoolId - School UUID
   * @returns Array of classes assigned to the teacher
   */
  async findTeacherClasses(teacherId: string, schoolId: string): Promise<any[]> {
    this.logger.debug(`Finding classes for teacher ${teacherId} in school ${schoolId}`);

    return this.prisma.classes.findMany({
      where: {
        schoolId,
        isDeleted: false,
        classSubjects: {
          some: {
            teacherId,
            schoolId,
          },
        },
      },
      include: {
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            code: true,
          },
        },
        _count: {
          select: {
            students: {
              where: { isDeleted: false },
            },
            classSubjects: {
              where: {
                teacherId,
                schoolId,
              },
            },
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Find classes by grade level
   *
   * @param gradeLevelId - GradeLevel UUID
   * @param includeDeleted - Include soft-deleted records
   * @returns Array of classes
   */
  async findByGradeLevel(gradeLevelId: string, includeDeleted = false): Promise<Classes[]> {
    this.logger.debug(`Finding classes by grade level: ${gradeLevelId}`);

    return this.prisma.classes.findMany({
      where: {
        gradeLevelId,
        ...this.baseWhere(includeDeleted),
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Find class by name and school
   *
   * **Use Case**: Check for duplicate names
   *
   * @param schoolId - School UUID
   * @param name - Class name
   * @param excludeId - Exclude this class ID (for updates)
   * @returns Class or null
   */
  async findByNameAndSchool(
    schoolId: string,
    name: string,
    excludeId?: string,
  ): Promise<Classes | null> {
    this.logger.debug(`Finding class by name "${name}" in school ${schoolId}`);

    return this.prisma.classes.findFirst({
      where: {
        schoolId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
        ...this.baseWhere(),
        ...(excludeId && { id: { not: excludeId } }),
      },
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update class
   *
   * **Transaction Support**: Yes (via tx parameter)
   *
   * @param id - Class UUID
   * @param data - Prisma update input
   * @param tx - Optional transaction
   * @returns Updated class
   */
  async update(
    id: string,
    data: Prisma.ClassesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<Classes> {
    this.logger.debug(`Updating class: ${id}`);

    const client = this.getClient(tx);
    return client.classes.update({
      where: { id },
      data,
    });
  }

  /**
   * Bulk update classes
   *
   * **Performance**: Use transactions for atomicity
   *
   * @param updates - Array of {id, data}
   * @param tx - Optional transaction
   * @returns Number of updated classes
   */
  async bulkUpdate(
    updates: Array<{ id: string; data: Prisma.ClassesUpdateInput }>,
    tx?: PrismaTransaction,
  ): Promise<number> {
    this.logger.debug(`Bulk updating ${updates.length} classes`);

    const client = this.getClient(tx);

    const results = await Promise.all(
      updates.map(({ id, data }) =>
        client.classes.update({
          where: { id },
          data,
        }),
      ),
    );

    return results.length;
  }

  // =========================================================================
  // SOFT DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete class
   *
   * **Transaction Support**: Yes (via tx parameter)
   *
   * @param id - Class UUID
   * @param deletedBy - User ID who deleted
   * @param tx - Optional transaction
   * @returns Updated class
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Classes> {
    this.logger.debug(`Soft deleting class: ${id}`);

    const client = this.getClient(tx);
    return client.classes.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Bulk soft delete classes
   *
   * **Performance**: Use transactions for atomicity
   *
   * @param ids - Array of class IDs
   * @param deletedBy - User ID who deleted
   * @param tx - Optional transaction
   * @returns Number of deleted classes
   */
  async bulkSoftDelete(ids: string[], deletedBy: string, tx?: PrismaTransaction): Promise<number> {
    this.logger.debug(`Bulk soft deleting ${ids.length} classes`);

    const client = this.getClient(tx);

    const result = await client.classes.updateMany({
      where: {
        id: { in: ids },
        isDeleted: false,
      },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });

    return result.count;
  }

  /**
   * Restore soft-deleted class
   *
   * **Transaction Support**: Yes (via tx parameter)
   *
   * @param id - Class UUID
   * @param tx - Optional transaction
   * @returns Updated class
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Classes> {
    this.logger.debug(`Restoring class: ${id}`);

    const client = this.getClient(tx);
    return client.classes.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Bulk restore classes
   *
   * @param ids - Array of class IDs
   * @param tx - Optional transaction
   * @returns Number of restored classes
   */
  async bulkRestore(ids: string[], tx?: PrismaTransaction): Promise<number> {
    this.logger.debug(`Bulk restoring ${ids.length} classes`);

    const client = this.getClient(tx);

    const result = await client.classes.updateMany({
      where: {
        id: { in: ids },
        isDeleted: true,
      },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });

    return result.count;
  }

  // =========================================================================
  // HARD DELETE OPERATIONS
  // =========================================================================

  /**
   * Hard delete class (DANGEROUS - Admin only)
   *
   * **Warning**: Permanently deletes the record
   * **Use Case**: GDPR compliance, data cleanup
   *
   * @param id - Class UUID
   * @param tx - Optional transaction
   * @returns Deleted class
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<Classes> {
    this.logger.warn(`Hard deleting class: ${id}`);

    const client = this.getClient(tx);
    return client.classes.delete({
      where: { id },
    });
  }

  // =========================================================================
  // AGGREGATE OPERATIONS
  // =========================================================================

  /**
   * Get student count for a class
   *
   * @param classId - Class UUID
   * @returns Student count
   */
  async getStudentCount(classId: string): Promise<number> {
    return this.prisma.students.count({
      where: {
        classId,
        isDeleted: false,
      },
    });
  }

  /**
   * Get student counts for multiple classes
   *
   * **Performance**: More efficient than N individual queries
   *
   * @param classIds - Array of class IDs
   * @returns Map of classId → student count
   */
  async getStudentCounts(classIds: string[]): Promise<Map<string, number>> {
    const counts = await this.prisma.students.groupBy({
      by: ['classId'],
      where: {
        classId: { in: classIds },
        isDeleted: false,
      },
      _count: true,
    });

    const countMap = new Map<string, number>();
    counts.forEach((item) => {
      if (item.classId) {
        countMap.set(item.classId, item._count);
      }
    });

    return countMap;
  }

  // =========================================================================
  // RELATION CHECKS
  // =========================================================================

  /**
   * Check if school exists
   *
   * @param schoolId - School UUID
   * @returns Boolean
   */
  async schoolExists(schoolId: string): Promise<boolean> {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, isDeleted: true },
    });

    return !!school && !school.isDeleted;
  }

  /**
   * Check if grade level exists
   *
   * @param gradeLevelId - GradeLevel UUID
   * @returns Boolean
   */
  async gradeLevelExists(gradeLevelId: string): Promise<boolean> {
    const gradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id: gradeLevelId },
      select: { id: true, isDeleted: true },
    });

    return !!gradeLevel && !gradeLevel.isDeleted;
  }

  /**
   * Get grade level with school check
   *
   * @param gradeLevelId - GradeLevel UUID
   * @returns GradeLevel or null
   */
  async getGradeLevel(gradeLevelId: string): Promise<any> {
    return this.prisma.gradeLevels.findUnique({
      where: { id: gradeLevelId },
      select: {
        id: true,
        schoolId: true,
        name: true,
        nameAr: true,
        isDeleted: true,
      },
    });
  }

  // =========================================================================
  // CAPACITY OPERATIONS
  // =========================================================================

  /**
   * Get class with capacity info
   *
   * @param classId - Class UUID
   * @returns Class with student count
   */
  async getClassWithCapacity(classId: string): Promise<any> {
    const classEntity = await this.findById(classId);
    if (!classEntity) return null;

    const studentCount = await this.getStudentCount(classId);

    return {
      ...classEntity,
      currentStudents: studentCount,
      availableSlots: (classEntity.maxStudents || 35) - studentCount,
      isFull: studentCount >= (classEntity.maxStudents || 35),
      meetsMinimum: studentCount >= (classEntity.minStudents || 10),
    };
  }
}
