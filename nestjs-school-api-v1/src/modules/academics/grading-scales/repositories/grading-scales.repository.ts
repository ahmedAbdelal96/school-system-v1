import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, GradingScales, GradingScaleItems } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

/**
 * ============================================================================
 * GRADING SCALES REPOSITORY (Data Access Layer)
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

export type GradingScaleWithRelations = GradingScales & {
  schools?: { id: string; name: string; nameAr?: string | null } | null;
  gradingScaleItems?: GradingScaleItems[];
  _count?: { gradingScaleItems: number; grades: number };
};

@Injectable()
export class GradingScalesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(GradingScalesRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES (Reusable for consistency)
  // =========================================================================

  private defaultIncludes(): Prisma.GradingScalesInclude {
    return {
      schools: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
      gradingScaleItems: {
        orderBy: { order: 'asc' },
      },
      _count: {
        select: {
          gradingScaleItems: true,
          grades: true,
        },
      },
    };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  async create(
    data: Prisma.GradingScalesCreateInput,
    tx?: PrismaTransaction,
  ): Promise<GradingScaleWithRelations> {
    const client = tx || this.prisma;
    return client.gradingScales.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  async createGradeItem(
    data: Prisma.GradingScaleItemsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<GradingScaleItems> {
    const client = tx || this.prisma;
    return client.gradingScaleItems.create({ data });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  async findById(id: string): Promise<GradingScaleWithRelations | null> {
    return this.prisma.gradingScales.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findBySchool(schoolId: string): Promise<GradingScaleWithRelations[]> {
    return this.prisma.gradingScales.findMany({
      where: { schoolId },
      include: this.defaultIncludes(),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findDefaultBySchool(schoolId: string): Promise<GradingScaleWithRelations | null> {
    return this.prisma.gradingScales.findFirst({
      where: { schoolId, isDefault: true },
      include: this.defaultIncludes(),
    });
  }

  async findMany(
    where: Prisma.GradingScalesWhereInput,
    skip?: number,
    take?: number,
    orderBy?: Prisma.GradingScalesOrderByWithRelationInput,
  ): Promise<GradingScaleWithRelations[]> {
    return this.prisma.gradingScales.findMany({
      where,
      skip,
      take,
      orderBy,
      include: this.defaultIncludes(),
    });
  }

  async count(where: Prisma.GradingScalesWhereInput): Promise<number> {
    return this.prisma.gradingScales.count({ where });
  }

  async findGradeItemById(id: string): Promise<GradingScaleItems | null> {
    return this.prisma.gradingScaleItems.findUnique({ where: { id } });
  }

  async findGradeItemByScaleAndId(
    scaleId: string,
    gradeId: string,
  ): Promise<GradingScaleItems | null> {
    return this.prisma.gradingScaleItems.findFirst({
      where: { id: gradeId, gradingScaleId: scaleId },
    });
  }

  async findGradeItemsByScale(scaleId: string): Promise<GradingScaleItems[]> {
    return this.prisma.gradingScaleItems.findMany({
      where: { gradingScaleId: scaleId },
      orderBy: { order: 'asc' },
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  async update(
    id: string,
    data: Prisma.GradingScalesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<GradingScaleWithRelations> {
    const client = tx || this.prisma;
    return client.gradingScales.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  async updateGradeItem(
    id: string,
    data: Prisma.GradingScaleItemsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<GradingScaleItems> {
    const client = tx || this.prisma;
    return client.gradingScaleItems.update({
      where: { id },
      data,
    });
  }

  async unsetDefaultForSchool(
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.gradingScales.updateMany({
      where: { schoolId, isDefault: true },
      data: { isDefault: false },
    });
  }

  async unsetDefaultExcept(
    schoolId: string,
    excludeId: string,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.gradingScales.updateMany({
      where: {
        schoolId,
        isDefault: true,
        NOT: { id: excludeId },
      },
      data: { isDefault: false },
    });
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  async delete(id: string, tx?: PrismaTransaction): Promise<GradingScales> {
    const client = tx || this.prisma;
    return client.gradingScales.delete({ where: { id } });
  }

  async deleteGradeItem(id: string, tx?: PrismaTransaction): Promise<GradingScaleItems> {
    const client = tx || this.prisma;
    return client.gradingScaleItems.delete({ where: { id } });
  }

  // =========================================================================
  // EXISTENCE CHECKS
  // =========================================================================

  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.gradingScales.count({ where: { id } });
    return count > 0;
  }

  async schoolExists(schoolId: string): Promise<boolean> {
    const count = await this.prisma.schools.count({ where: { id: schoolId } });
    return count > 0;
  }

  async isScaleInUse(id: string): Promise<{ inUse: boolean; gradesCount: number }> {
    const scale = await this.prisma.gradingScales.findUnique({
      where: { id },
      include: {
        _count: {
          select: { grades: true },
        },
      },
    });

    if (!scale) {
      return { inUse: false, gradesCount: 0 };
    }

    return {
      inUse: scale._count.grades > 0,
      gradesCount: scale._count.grades,
    };
  }

  // =========================================================================
  // TRANSACTION SUPPORT
  // =========================================================================

  async executeTransaction<T>(fn: (tx: PrismaTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }
}
