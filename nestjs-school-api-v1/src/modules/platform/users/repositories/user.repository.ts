import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Users, UserStatus } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

/**
 * ============================================================================
 * USER REPOSITORY (Data Access Layer)
 * ============================================================================
 *
 * **Single Responsibility**: Database operations ONLY
 *
 * **Purpose**:
 * - Abstract all Prisma queries from business logic
 * - Provide transaction support for atomic operations
 * - Automatic soft delete filtering
 * - Standardized include blocks for consistency
 *
 * **Note**: This module handles User accounts ONLY.
 * Student/Teacher/Parent profiles are managed by their respective modules.
 *
 * ============================================================================
 */

/**
 * Prisma Transaction Type
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

/**
 * User with relations type
 * Using a flexible type to accommodate Prisma's return types
 */
export type UserWithRelations = Users & {
  roles?: { id: string; name: any } | null;
  schools?: { id: string; name: string; nameAr?: string | null } | null;
  userPermissions?: Array<{
    permissions?: { id: string; name: string } | null;
    granted: boolean | null;
    isRoleDefault: boolean;
    [key: string]: any;
  }>;
  userPersonas?: Array<{
    id: string;
    type: any;
    isPrimary: boolean;
    schoolId?: string | null;
    [key: string]: any;
  }>;
  [key: string]: any;
};

@Injectable()
export class UserRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(UserRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES
  // =========================================================================

  /**
   * Default include block for user queries
   */
  private defaultIncludes(): Prisma.UsersInclude {
    return {
      roles: {
        select: {
          id: true,
          name: true,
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
  }

  /**
   * Extended include with permissions
   */
  private extendedIncludes(): Prisma.UsersInclude {
    return {
      ...this.defaultIncludes(),
      userPermissions: {
        include: {
          permissions: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    };
  }

  // =========================================================================
  // SOFT DELETE FILTERING
  // =========================================================================

  /**
   * Base WHERE clause for soft delete filtering
   */
  private baseWhere(includeDeleted = false): Prisma.UsersWhereInput {
    if (includeDeleted) return {};
    return { isDeleted: false };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new user
   */
  async create(
    data: {
      fullName: string;
      email: string;
      passwordHash: string;
      nameAr?: string;
      phone?: string;
      avatar?: string;
      roleId?: string;
      schoolId?: string;
      status?: UserStatus;
      createdBy?: string;
      mustChangePassword?: boolean;
    },
    tx?: PrismaTransaction,
  ): Promise<UserWithRelations> {
    const client = tx || this.prisma;

    this.logger.log(`Creating user with email: ${data.email}`);

    return client.users.create({
      data: {
        fullName: data.fullName,
        nameAr: data.nameAr,
        email: data.email,
        passwordHash: data.passwordHash,
        phone: data.phone,
        avatar: data.avatar,
        roleId: data.roleId,
        schoolId: data.schoolId,
        status: data.status || UserStatus.Active,
        tokenVersion: 0,
        mustChangePassword: data.mustChangePassword ?? false,
        createdBy: data.createdBy,
        updatedBy: data.createdBy,
      },
      include: this.defaultIncludes(),
    });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  /**
   * Find user by ID
   */
  async findById(
    id: string,
    includeDeleted = false,
    includePermissions = false,
  ): Promise<UserWithRelations | null> {
    return this.prisma.users.findFirst({
      where: {
        id,
        ...this.baseWhere(includeDeleted),
      },
      include: includePermissions ? this.extendedIncludes() : this.defaultIncludes(),
    });
  }

  /**
   * Find user by email
   */
  async findByEmail(email: string, includeDeleted = false): Promise<UserWithRelations | null> {
    return this.prisma.users.findFirst({
      where: {
        email,
        ...this.baseWhere(includeDeleted),
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Find many users with pagination
   */
  async findMany(
    where: Prisma.UsersWhereInput,
    skip = 0,
    take = 10,
    orderBy: Prisma.UsersOrderByWithRelationInput = { createdAt: 'desc' },
    includeDeleted = false,
  ): Promise<UserWithRelations[]> {
    return this.prisma.users.findMany({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
      include: this.defaultIncludes(),
      skip,
      take,
      orderBy,
    });
  }

  /**
   * Count users
   */
  async count(where: Prisma.UsersWhereInput, includeDeleted = false): Promise<number> {
    return this.prisma.users.count({
      where: {
        ...where,
        ...this.baseWhere(includeDeleted),
      },
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update user
   */
  async update(
    id: string,
    data: Partial<{
      fullName: string;
      nameAr: string;
      email: string;
      passwordHash: string;
      phone: string;
      avatar: string;
      roleId: string;
      schoolId: string;
      status: UserStatus;
      tokenVersion: number;
      failedAttempts: number;
      lockedUntil: Date | null;
      lastLogin: Date;
      lastFailedLogin: Date;
      twoFactorEnabled: boolean;
      twoFactorSecret: string;
      emailVerified: boolean;
      emailVerifiedAt: Date;
      phoneVerified: boolean;
      phoneVerifiedAt: Date;
      updatedBy: string;
    }>,
    tx?: PrismaTransaction,
  ): Promise<UserWithRelations> {
    const client = tx || this.prisma;

    return client.users.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Increment token version (invalidate all sessions)
   */
  async incrementTokenVersion(id: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;

    await client.users.update({
      where: { id },
      data: {
        tokenVersion: { increment: 1 },
      },
    });
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete user
   */
  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;

    this.logger.log(`Soft deleting user: ${id}`);

    await client.users.update({
      where: { id },
      data: {
        isDeleted: true,
        updatedBy: deletedBy,
        status: UserStatus.Inactive,
      },
    });
  }

  /**
   * Restore soft-deleted user
   */
  async restore(id: string, tx?: PrismaTransaction): Promise<UserWithRelations> {
    const client = tx || this.prisma;

    this.logger.log(`Restoring user: ${id}`);

    return client.users.update({
      where: { id },
      data: {
        isDeleted: false,
        status: UserStatus.Active,
      },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Hard delete user (GDPR compliance)
   */
  async hardDelete(id: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;

    this.logger.warn(`Hard deleting user: ${id}`);

    await client.users.delete({
      where: { id },
    });
  }

  // =========================================================================
  // ROLE & PERMISSION OPERATIONS
  // =========================================================================

  /**
   * Assign role to user
   */
  async assignRole(id: string, roleId: string, tx?: PrismaTransaction): Promise<UserWithRelations> {
    const client = tx || this.prisma;

    return client.users.update({
      where: { id },
      data: { roleId },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Assign permissions to user (replace all)
   */
  async assignPermissions(
    userId: string,
    permissionIds: string[],
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;

    // Replace only explicit user decisions. Role-derived upload defaults remain
    // intact and are resolved below explicit decisions by the auth snapshot.
    await client.userPermissions.deleteMany({
      where: { userId, isRoleDefault: false },
    });

    // Create new permissions
    const result = await client.userPermissions.createMany({
      data: permissionIds.map((permissionId) => ({
        userId,
        permissionId,
        granted: true,
        isRoleDefault: false,
      })),
    });

    return result.count;
  }

  // =========================================================================
  // AUTH OPERATIONS
  // =========================================================================

  /**
   * Get user for authentication (includes all auth-related data)
   */
  async findForAuth(userId: string): Promise<
    | (Users & {
        roles: { id: string; name: string } | null;
        userPermissions: Array<{
          granted: boolean | null;
          isRoleDefault: boolean;
          permissions: { name: string } | null;
        }>;
        userPersonas: Array<{
          type: string;
          isPrimary: boolean;
          schoolId: string | null;
        }>;
      })
    | null
  > {
    return this.prisma.users.findFirst({
      where: { id: userId, isDeleted: false, status: UserStatus.Active },
      include: {
        roles: {
          select: {
            id: true,
            name: true,
          },
        },
        userPermissions: {
          include: {
            permissions: {
              select: {
                name: true,
              },
            },
          },
        },
        userPersonas: {
          select: {
            type: true,
            isPrimary: true,
            schoolId: true,
          },
        },
      },
    });
  }

  /**
   * Update login tracking
   */
  async updateLoginSuccess(id: string): Promise<void> {
    await this.prisma.users.update({
      where: { id },
      data: {
        lastLogin: new Date(),
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
  }

  /**
   * Update failed login attempt
   */
  async updateLoginFailure(id: string, lockUntil?: Date): Promise<void> {
    await this.prisma.users.update({
      where: { id },
      data: {
        failedAttempts: { increment: 1 },
        lastFailedLogin: new Date(),
        lockedUntil: lockUntil,
      },
    });
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get user stats
   */
  async getUserStats(userId: string): Promise<{
    refreshTokens: number;
    userPermissions: number;
  } | null> {
    const result = await this.prisma.users.findUnique({
      where: { id: userId },
      include: {
        _count: {
          select: {
            refreshTokens: true,
            userPermissions: true,
          },
        },
      },
    });

    if (!result) return null;

    return {
      refreshTokens: result._count.refreshTokens,
      userPermissions: result._count.userPermissions,
    };
  }

  /**
   * Count users by role
   */
  async countByRole(roleName: string, schoolId?: string): Promise<number> {
    const where: Prisma.UsersWhereInput = {
      roles: { name: roleName as any },
      status: UserStatus.Active,
      isDeleted: false,
    };

    if (schoolId) {
      where.schoolId = schoolId;
    }

    return this.prisma.users.count({ where });
  }

  /**
   * Count users by status
   */
  async countByStatus(schoolId?: string): Promise<Record<string, number>> {
    const where: Prisma.UsersWhereInput = schoolId
      ? { schoolId, isDeleted: false }
      : { isDeleted: false };

    const results = await this.prisma.users.groupBy({
      by: ['status'],
      where,
      _count: true,
    });

    const counts: Record<string, number> = {};
    for (const result of results) {
      if (result.status) {
        counts[result.status] = result._count;
      }
    }

    return counts;
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk soft delete users
   */
  async bulkSoftDelete(ids: string[], deletedBy: string, tx?: PrismaTransaction): Promise<number> {
    const client = tx || this.prisma;

    const result = await client.users.updateMany({
      where: { id: { in: ids }, isDeleted: false },
      data: {
        isDeleted: true,
        updatedBy: deletedBy,
        status: UserStatus.Inactive,
        tokenVersion: { increment: 1 },
      },
    });

    return result.count;
  }

  /**
   * Bulk update status
   */
  async bulkUpdateStatus(
    ids: string[],
    status: UserStatus,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;

    const result = await client.users.updateMany({
      where: { id: { in: ids }, isDeleted: false },
      data: {
        status,
        tokenVersion: { increment: 1 },
      },
    });

    return result.count;
  }
}
