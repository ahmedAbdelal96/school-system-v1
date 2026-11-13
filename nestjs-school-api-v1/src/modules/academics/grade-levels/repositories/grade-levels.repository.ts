import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, GradeLevels } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

/**
 * ============================================================================
 * GRADE LEVELS REPOSITORY (Data Access Layer)
 * ============================================================================
 *
 * **Single Responsibility**: Database operations ONLY
 *
 * **Purpose**:
 * - Abstract all Prisma queries from business logic
 * - Provide transaction support for atomic operations
 * - Standardized include blocks for consistency
 * - Centralized data access patterns
 *
 * **Design Pattern**: Repository Pattern
 * - Separates data access from business logic
 * - Easy to test (can be mocked)
 * - Single place to modify database queries
 * - Transaction support built-in
 *
 * ============================================================================
 */

export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

export type GradeLevelWithRelations = GradeLevels & {
  schools?: { id: string; name: string; nameAr?: string | null } | null;
  _count?: { classes: number; students: number };
};

@Injectable()
export class GradeLevelsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(GradeLevelsRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES (Reusable for consistency)
  // =========================================================================

  private defaultIncludes(): Prisma.GradeLevelsInclude {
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

  private baseWhere(schoolId: string, includeDeleted = false): Prisma.GradeLevelsWhereInput {
    return {
      schoolId,
      ...(includeDeleted ? {} : { isDeleted: false }),
    };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  async create(
    data: Prisma.GradeLevelsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<GradeLevelWithRelations> {
    const client = tx || this.prisma;
    return client.gradeLevels.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  async findById(id: string, includeDeleted = false): Promise<GradeLevelWithRelations | null> {
    const gradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });

    if (!gradeLevel) return null;
    if (!includeDeleted && gradeLevel.isDeleted) return null;

    return gradeLevel;
  }

  async findBySchoolAndCode(
    schoolId: string,
    code: string,
    excludeId?: string,
  ): Promise<GradeLevels | null> {
    const where: Prisma.GradeLevelsWhereInput = {
      schoolId,
      code,
      isDeleted: false,
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    return this.prisma.gradeLevels.findFirst({ where });
  }

  async findBySchoolAndName(
    schoolId: string,
    name: string,
    excludeId?: string,
  ): Promise<GradeLevels | null> {
    const where: Prisma.GradeLevelsWhereInput = {
      schoolId,
      name,
      isDeleted: false,
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    return this.prisma.gradeLevels.findFirst({ where });
  }

  async findMany(
    where: Prisma.GradeLevelsWhereInput,
    skip?: number,
    take?: number,
    orderBy?: Prisma.GradeLevelsOrderByWithRelationInput,
  ): Promise<GradeLevelWithRelations[]> {
    return this.prisma.gradeLevels.findMany({
      where,
      skip,
      take,
      orderBy,
      include: this.defaultIncludes(),
    });
  }

  async findBySchool(schoolId: string, includeDeleted = false): Promise<GradeLevelWithRelations[]> {
    return this.prisma.gradeLevels.findMany({
      where: this.baseWhere(schoolId, includeDeleted),
      include: this.defaultIncludes(),
      orderBy: { displayOrder: 'asc' },
    });
  }

  async count(where: Prisma.GradeLevelsWhereInput): Promise<number> {
    return this.prisma.gradeLevels.count({ where });
  }

  async getMaxDisplayOrder(schoolId: string): Promise<number> {
    const last = await this.prisma.gradeLevels.findFirst({
      where: {
        schoolId,
        isDeleted: false,
      },
      orderBy: { displayOrder: 'desc' },
      select: { displayOrder: true },
    });

    return last?.displayOrder ?? 0;
  }

  async findForReorder(schoolId: string, ids: string[]): Promise<GradeLevels[]> {
    return this.prisma.gradeLevels.findMany({
      where: {
        id: { in: ids },
        schoolId,
        isDeleted: false,
      },
    });
  }

  async findAllForNormalization(schoolId: string): Promise<{ id: string; displayOrder: number }[]> {
    return this.prisma.gradeLevels.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        displayOrder: true,
      },
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  async update(
    id: string,
    data: Prisma.GradeLevelsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<GradeLevelWithRelations> {
    const client = tx || this.prisma;
    return client.gradeLevels.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  async updateDisplayOrder(
    id: string,
    order: number,
    tx?: PrismaTransaction,
  ): Promise<GradeLevels> {
    const client = tx || this.prisma;
    return client.gradeLevels.update({
      where: { id },
      data: { displayOrder: order },
    });
  }

  async softDelete(id: string, deletedBy?: string, tx?: PrismaTransaction): Promise<GradeLevels> {
    const client = tx || this.prisma;
    return client.gradeLevels.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  async restore(
    id: string,
    displayOrder: number,
    tx?: PrismaTransaction,
  ): Promise<GradeLevelWithRelations> {
    const client = tx || this.prisma;
    return client.gradeLevels.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        displayOrder,
      },
      include: this.defaultIncludes(),
    });
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  async bulkUpdateDisplayOrder(
    items: { id: string; order: number }[],
    tx?: PrismaTransaction,
  ): Promise<void> {
    const client = tx || this.prisma;

    await Promise.all(
      items.map((item) =>
        client.gradeLevels.update({
          where: { id: item.id },
          data: { displayOrder: item.order },
        }),
      ),
    );
  }

  // =========================================================================
  // EXISTENCE CHECKS
  // =========================================================================

  async exists(id: string, includeDeleted = false): Promise<boolean> {
    const gradeLevel = await this.prisma.gradeLevels.findUnique({
      where: { id },
      select: { id: true, isDeleted: true },
    });

    if (!gradeLevel) return false;
    if (!includeDeleted && gradeLevel.isDeleted) return false;

    return true;
  }

  async schoolExists(schoolId: string): Promise<boolean> {
    const count = await this.prisma.schools.count({ where: { id: schoolId } });
    return count > 0;
  }

  async hasActiveClasses(id: string): Promise<{ hasClasses: boolean; count: number }> {
    const count = await this.prisma.classes.count({
      where: {
        gradeLevelId: id,
        isDeleted: false,
      },
    });

    return { hasClasses: count > 0, count };
  }

  async hasActiveStudents(id: string): Promise<{ hasStudents: boolean; count: number }> {
    const count = await this.prisma.students.count({
      where: {
        gradeLevelId: id,
        isDeleted: false,
      },
    });

    return { hasStudents: count > 0, count };
  }

  // =========================================================================
  // TRANSACTION SUPPORT
  // =========================================================================

  async executeTransaction<T>(fn: (tx: PrismaTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  async executeTransactionBatch<T>(operations: Prisma.PrismaPromise<T>[]): Promise<T[]> {
    return this.prisma.$transaction(operations);
  }
}
