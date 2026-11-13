import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Parents } from '@prisma/client';

export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

export interface ParentWithUser extends Parents {
  users?: {
    id: string;
    fullName: string;
    nameAr: string | null;
    email: string | null;
    phone: string | null;
    avatar: string | null;
  } | null;
  schools?: {
    id: string;
    name: string;
    nameAr: string | null;
  } | null;
}

export interface FindAllOptions {
  schoolId?: string;
  userIds?: string[];
  relationship?: string;
  search?: string;
  includeDeleted?: boolean;
  skip?: number;
  take?: number;
  orderBy?: Prisma.ParentsOrderByWithRelationInput;
}

@Injectable()
export class ParentRepository {
  private readonly includeUser = {
    users: {
      select: {
        id: true,
        fullName: true,
        nameAr: true,
        email: true,
        phone: true,
        avatar: true,
      },
    },
  };

  private readonly includeUserAndSchool = {
    users: {
      select: {
        id: true,
        fullName: true,
        nameAr: true,
        email: true,
        phone: true,
        avatar: true,
      },
    },
    schools: {
      select: {
        id: true,
        name: true,
        nameAr: true,
      },
    },
  };

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new parent
   */
  async create(
    data: Prisma.ParentsUncheckedCreateInput,
    tx?: PrismaTransaction,
  ): Promise<ParentWithUser> {
    const client = tx || this.prisma;
    return client.parents.create({
      data,
      include: this.includeUser,
    });
  }

  /**
   * Find all parents with filtering and pagination
   */
  async findAll(options: FindAllOptions): Promise<ParentWithUser[]> {
    const where = this.buildWhereClause(options);

    return this.prisma.parents.findMany({
      where,
      skip: options.skip,
      take: options.take,
      orderBy: options.orderBy || { createdAt: 'desc' },
      include: this.includeUser,
    });
  }

  /**
   * Count parents matching criteria
   */
  async count(options: Omit<FindAllOptions, 'skip' | 'take' | 'orderBy'>): Promise<number> {
    const where = this.buildWhereClause(options);
    return this.prisma.parents.count({ where });
  }

  /**
   * Find parent by ID
   */
  async findById(id: string): Promise<ParentWithUser | null> {
    return this.prisma.parents.findUnique({
      where: { id },
      include: this.includeUser,
    });
  }

  /**
   * Find parent by ID with school info
   */
  async findByIdWithSchool(id: string): Promise<ParentWithUser | null> {
    return this.prisma.parents.findUnique({
      where: { id },
      include: this.includeUserAndSchool,
    });
  }

  /**
   * Find parent by user ID and school ID
   */
  async findByUserAndSchool(
    userId: string,
    schoolId: string,
    excludeId?: string,
  ): Promise<Parents | null> {
    return this.prisma.parents.findFirst({
      where: {
        userId,
        schoolId,
        isDeleted: false,
        ...(excludeId && { id: { not: excludeId } }),
      },
    });
  }

  /**
   * Find all parents by user ID (across schools)
   */
  async findByUserId(userId: string): Promise<ParentWithUser[]> {
    return this.prisma.parents.findMany({
      where: {
        userId,
        isDeleted: false,
      },
      include: this.includeUserAndSchool,
    });
  }

  /**
   * Find all parents by school ID
   */
  async findBySchoolId(schoolId: string): Promise<ParentWithUser[]> {
    return this.prisma.parents.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      include: this.includeUser,
      orderBy: {
        users: {
          fullName: 'asc',
        },
      },
    });
  }

  /**
   * Update a parent
   */
  async update(
    id: string,
    data: Prisma.ParentsUncheckedUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<ParentWithUser> {
    const client = tx || this.prisma;
    return client.parents.update({
      where: { id },
      data,
      include: this.includeUser,
    });
  }

  /**
   * Soft delete a parent
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Parents> {
    const client = tx || this.prisma;
    return client.parents.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  /**
   * Restore a soft-deleted parent
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<Parents> {
    const client = tx || this.prisma;
    return client.parents.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  /**
   * Check if user exists and has PARENT role
   */
  async getUserWithRole(userId: string): Promise<{
    id: string;
    isDeleted: boolean | null;
    roles: { name: string } | null;
  } | null> {
    return this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        isDeleted: true,
        roles: {
          select: { name: true },
        },
      },
    });
  }

  /**
   * Check if school exists
   */
  async schoolExists(schoolId: string): Promise<boolean> {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, isDeleted: true },
    });
    return !!school && !school.isDeleted;
  }

  /**
   * Check if user exists
   */
  async userExists(userId: string): Promise<boolean> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, isDeleted: true },
    });
    return !!user && !user.isDeleted;
  }

  /**
   * Count parents for a user
   */
  async countByUserId(userId: string): Promise<number> {
    return this.prisma.parents.count({
      where: {
        userId,
        isDeleted: false,
      },
    });
  }

  /**
   * Build where clause from options
   */
  private buildWhereClause(
    options: Omit<FindAllOptions, 'skip' | 'take' | 'orderBy'>,
  ): Prisma.ParentsWhereInput {
    const where: Prisma.ParentsWhereInput = {};

    if (!options.includeDeleted) {
      where.isDeleted = false;
    }

    if (options.schoolId) {
      where.schoolId = options.schoolId;
    }

    if (options.userIds?.length) {
      where.userId = { in: options.userIds };
    }

    if (options.relationship) {
      where.relationship = {
        contains: options.relationship,
        mode: 'insensitive',
      };
    }

    if (options.search) {
      const phoneVariants = this.buildPhoneSearchVariants(options.search);
      where.users = {
        OR: [
          { fullName: { contains: options.search, mode: 'insensitive' } },
          { nameAr: { contains: options.search, mode: 'insensitive' } },
          { email: { contains: options.search, mode: 'insensitive' } },
          ...phoneVariants.map((variant) => ({
            phone: { contains: variant, mode: 'insensitive' as const },
          })),
        ],
      };
    }

    return where;
  }

  private buildPhoneSearchVariants(raw: string): string[] {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return [raw];

    const variants = new Set<string>([raw, digits]);
    if (digits.startsWith('20')) variants.add(`0${digits.slice(2)}`);
    if (digits.startsWith('0')) variants.add(`20${digits.slice(1)}`);
    if (digits.startsWith('20')) variants.add(`+${digits}`);
    if (digits.startsWith('0')) variants.add(`+20${digits.slice(1)}`);
    return [...variants];
  }
}
