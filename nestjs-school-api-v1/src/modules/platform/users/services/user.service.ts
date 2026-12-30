import {
  Injectable,
  Inject,
  forwardRef,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { UserRepository } from '../repositories/user.repository';
import { UserValidationService } from './user-validation.service';
import { UserQueryService } from './user-query.service';
import { UserStatus } from '@prisma/client';
import { CountersService } from '../../counters/counters.service';
import { SubscriptionService } from '../../platform-ops/subscription.service';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import {
  ManagedUserTarget,
  UserManagementAuthorizationService,
} from './user-management-authorization.service';
import * as bcrypt from 'bcrypt';

const UPLOAD_PERMISSION_NAMES = [
  'uploads:read',
  'uploads:upload',
  'uploads:manage',
  'uploads:restore',
  'uploads:hard-delete',
] as const;
const UPLOAD_MANAGEMENT_ROLES = new Set(['Admin', 'Manager']);
const USER_MANAGEMENT_PERMISSION_NAMES = [
  'VIEW_USERS',
  'CREATE_USERS',
  'UPDATE_USERS',
  'DELETE_USERS',
  'MANAGE_USERS',
] as const;
const COMPLAINT_PERMISSION_NAMES = [
  'complaints:create',
  'complaints:view-own',
  'complaints:view',
  'complaints:manage',
  'complaints:respond',
  'complaints:internal-note',
] as const;
/** Roles whose holders handle complaints for their school by default. */
const COMPLAINT_HANDLER_ROLES = new Set(['Counselor', 'Admin', 'Manager']);

/**
 * ============================================================================
 * USER SERVICE (CRUD Operations)
 * ============================================================================
 *
 * **Single Responsibility**: Create, Update, Delete operations ONLY
 *
 * **Purpose**:
 * - Handle user account creation (NO profile creation - that's for other modules)
 * - Handle user updates with validation
 * - Handle soft delete with audit trail
 * - Handle restore functionality
 * - Password management
 * - Role assignment
 *
 * **Note**: This service does NOT create Student/Teacher/Parent profiles.
 * Those are handled by their respective modules.
 *
 * ============================================================================
 */

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: UserRepository,
    private readonly validationService: UserValidationService,
    @Inject(forwardRef(() => UserQueryService))
    private readonly queryService: UserQueryService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
    private readonly authorizationService: UserManagementAuthorizationService,
    @Optional() private readonly subscriptions?: SubscriptionService,
  ) {
    this.logger.setContext(UserService.name);
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create a new user account
   *
   * **Important**: This creates a User account ONLY.
   * To create Student/Teacher/Parent profiles, use their respective modules.
   */
  async create(
    data: {
      fullName: string;
      email: string;
      password: string;
      nameAr?: string;
      phone?: string;
      avatar?: string;
      roleId?: string;
      schoolId?: string;
      status?: UserStatus;
      createdBy?: string;
      mustChangePassword?: boolean;
    },
    actor?: AuthUserContext,
  ) {
    this.logger.log(`Creating user: ${data.email}`);

    if (actor) {
      const requestedRole = data.roleId
        ? await this.prisma.roles.findUnique({ where: { id: data.roleId }, select: { name: true } })
        : undefined;
      this.authorizationService.assertCanCreate(actor, data.schoolId, requestedRole?.name);
    }

    // Plan limit for school users (platform users have no school).
    if (data.schoolId) {
      await this.subscriptions?.assertCanAdd(data.schoolId, 'users', 1);
    }

    // Validate all requirements
    const createValidation = await this.validationService.validateCreate({
      email: data.email,
      phone: data.phone,
      roleId: data.roleId,
      schoolId: data.schoolId,
    });
    const normalizedEmail = createValidation.normalizedEmail;

    // Validate password strength
    this.validationService.validatePasswordStrength(data.password);

    // Hash password
    const passwordHash = await bcrypt.hash(data.password, 10);

    // Create user in transaction
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          fullName: data.fullName,
          nameAr: data.nameAr,
          email: normalizedEmail,
          passwordHash,
          phone: data.phone,
          avatar: data.avatar,
          roleId: data.roleId,
          schoolId: data.schoolId,
          status: data.status || UserStatus.Active,
          createdBy: data.createdBy,
          mustChangePassword: data.mustChangePassword ?? false,
        },
        tx,
      );

      if (created.schoolId) {
        await this.countersService.incrementCounters(
          created.schoolId,
          'users',
          {
            total: 1,
            [String(created.status).toLowerCase()]: 1,
          },
          'list',
          tx as any,
        );

        await this.syncUploadPermissions(tx, created.id, data.roleId, created.schoolId);
        await this.syncUserManagementPermissions(tx, created.id, data.roleId);
        await this.syncComplaintPermissions(tx, created.id, data.roleId, created.schoolId);
      }

      return created;
    });

    // Clear cache
    await this.queryService.clearCache(user.id, data.schoolId);

    this.logger.log(`User created successfully: ${user.id}`);

    return this.toResponse(user);
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update user
   */
  async update(
    id: string,
    data: {
      fullName?: string;
      nameAr?: string;
      email?: string;
      phone?: string;
      updatedBy?: string;
    },
    actor: AuthUserContext,
  ) {
    this.logger.log(`Updating user: ${id}`);

    const existing = await this.validationService.validateExists(id);
    this.authorizationService.assertCanManageTarget(
      actor,
      this.toManagedTarget(existing),
      'profile-update',
    );

    // Validate update
    const { user: existingUser, normalizedEmail } = await this.validationService.validateUpdate(
      id,
      data,
    );
    const currentUser = await this.prisma.users.findUnique({
      where: { id },
      select: { schoolId: true, status: true, isDeleted: true },
    });

    // Update in transaction
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(
        id,
        {
          fullName: data.fullName,
          nameAr: data.nameAr,
          email: normalizedEmail ?? data.email,
          phone: data.phone,
          updatedBy: data.updatedBy,
        },
        tx,
      );

      if (currentUser && !currentUser.isDeleted) {
        const fromSchoolId = currentUser.schoolId || undefined;
        const toSchoolId = updated.schoolId || undefined;
        const fromStatus = String(currentUser.status).toLowerCase();
        const toStatus = String(updated.status).toLowerCase();

        if (fromSchoolId && toSchoolId && fromSchoolId !== toSchoolId) {
          await this.countersService.incrementCounters(
            fromSchoolId,
            'users',
            { total: -1, [fromStatus]: -1 },
            'list',
            tx as any,
          );
          await this.countersService.incrementCounters(
            toSchoolId,
            'users',
            { total: 1, [toStatus]: 1 },
            'list',
            tx as any,
          );
        } else if (toSchoolId && fromStatus !== toStatus) {
          await this.countersService.transitionStatus(
            toSchoolId,
            'users',
            fromStatus,
            toStatus,
            'list',
            tx as any,
          );
        }
      }

      return updated;
    });

    // Clear cache
    await this.queryService.clearCache(id, existingUser.schoolId || undefined);

    this.logger.log(`User updated successfully: ${id}`);

    return this.toResponse(user);
  }

  async updateStatus(id: string, status: UserStatus, actor: AuthUserContext, updatedBy: string) {
    const existing = await this.validationService.validateExists(id);
    this.authorizationService.assertCanManageTarget(
      actor,
      this.toManagedTarget(existing),
      'status-update',
    );
    this.validationService.validateStatusTransition(existing.status ?? UserStatus.Active, status);

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(id, { status, updatedBy }, tx);
      await this.repository.incrementTokenVersion(id, tx);
      if (updated.schoolId && existing.status !== status) {
        await this.countersService.transitionStatus(
          updated.schoolId,
          'users',
          String(existing.status).toLowerCase(),
          String(status).toLowerCase(),
          'list',
          tx as any,
        );
      }
      return updated;
    });

    await this.queryService.clearCache(id, existing.schoolId || undefined);
    return this.toResponse(user);
  }

  async updateAvatar(id: string, avatar: string, actor: AuthUserContext) {
    const existing = await this.validationService.validateExists(id);
    this.authorizationService.assertCanManageTarget(
      actor,
      this.toManagedTarget(existing),
      'avatar-update',
    );

    const user = await this.repository.update(id, { avatar, updatedBy: actor.sub });
    await this.queryService.clearCache(id, existing.schoolId || undefined);
    return this.toResponse(user);
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Soft delete user
   */
  async remove(id: string, deletedBy: string, actor: AuthUserContext) {
    this.logger.log(`Soft deleting user: ${id}`);

    // Validate can delete
    await this.validationService.validateCanDelete(id);

    const user = await this.validationService.validateExists(id);
    this.authorizationService.assertCanManageTarget(actor, this.toManagedTarget(user), 'delete');

    // Soft delete in transaction
    await this.prisma.$transaction(async (tx) => {
      await this.repository.softDelete(id, deletedBy, tx);
      // Invalidate all sessions
      await this.repository.incrementTokenVersion(id, tx);

      if (user.schoolId) {
        await this.countersService.incrementCounters(
          user.schoolId,
          'users',
          {
            total: -1,
            [String(user.status).toLowerCase()]: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    // Clear cache
    await this.queryService.clearCache(id, user.schoolId || undefined);

    this.logger.log(`User soft deleted: ${id}`);

    return { message: 'User deleted successfully', id };
  }

  /**
   * Restore soft-deleted user
   */
  async restore(id: string, actor: AuthUserContext) {
    this.logger.log(`Restoring user: ${id}`);

    // Validate can restore
    const deletedUser = await this.validationService.validateCanRestore(id);
    this.authorizationService.assertCanManageTarget(
      actor,
      this.toManagedTarget(deletedUser),
      'restore',
    );

    // Restore in transaction
    const user = await this.prisma.$transaction(async (tx) => {
      const restored = await this.repository.restore(id, tx);

      if (restored.schoolId) {
        await this.countersService.incrementCounters(
          restored.schoolId,
          'users',
          {
            total: 1,
            [String(restored.status).toLowerCase()]: 1,
          },
          'list',
          tx as any,
        );
      }

      return restored;
    });

    // Clear cache
    await this.queryService.clearCache(id, deletedUser.schoolId || undefined);

    this.logger.log(`User restored: ${id}`);

    return this.toResponse(user);
  }

  /**
   * Hard delete user (GDPR compliance)
   */
  async hardDelete(id: string, actor: AuthUserContext) {
    this.logger.warn(`Hard deleting user: ${id}`);

    // Validate exists (can be deleted)
    const user = await this.validationService.validateExists(id, true);
    this.authorizationService.assertCanManageTarget(
      actor,
      this.toManagedTarget(user),
      'hard-delete',
    );

    // Hard delete
    await this.prisma.$transaction(async (tx) => {
      // Delete related records first
      await tx.refreshTokens.deleteMany({ where: { userId: id } });
      await tx.userPermissions.deleteMany({ where: { userId: id } });
      await tx.userPersonas.deleteMany({ where: { userId: id } });
      // Delete user
      await this.repository.hardDelete(id, tx);

      if (user.schoolId && !user.isDeleted) {
        await this.countersService.incrementCounters(
          user.schoolId,
          'users',
          {
            total: -1,
            [String(user.status).toLowerCase()]: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    // Clear cache
    await this.queryService.clearCache(id, user.schoolId || undefined);

    this.logger.warn(`User hard deleted: ${id}`);

    return { message: 'User permanently deleted', id };
  }

  // =========================================================================
  // PASSWORD OPERATIONS
  // =========================================================================

  /**
   * Change user password
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
    actor: AuthUserContext,
  ) {
    this.logger.log(`Changing password for user: ${userId}`);

    // Get user with password
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        schoolId: true,
        status: true,
        isDeleted: true,
        roles: { select: { name: true } },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.authorizationService.assertCanChangePassword(actor, this.toManagedTarget(user));

    if (newPassword !== confirmPassword) {
      throw new BadRequestException('New password and confirmation do not match');
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // Validate new password strength
    this.validationService.validatePasswordStrength(newPassword);

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update password and invalidate sessions
    await this.prisma.$transaction(async (tx) => {
      await this.repository.update(userId, { passwordHash }, tx);
      await this.repository.incrementTokenVersion(userId, tx);
    });

    this.logger.log(`Password changed for user: ${userId}`);

    return { message: 'Password changed successfully' };
  }

  /**
   * Reset user password (admin action)
   */
  async resetPassword(
    userId: string,
    newPassword: string,
    resetBy: string,
    actor: AuthUserContext,
  ) {
    this.logger.log(`Resetting password for user: ${userId} by ${resetBy}`);

    const target = await this.validationService.validateExists(userId, true);
    this.authorizationService.assertCanResetPassword(actor, this.toManagedTarget(target));
    this.validationService.validatePasswordStrength(newPassword);

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.$transaction(async (tx) => {
      await this.repository.update(userId, { passwordHash, updatedBy: resetBy }, tx);
      await this.repository.incrementTokenVersion(userId, tx);
    });

    this.logger.log(`Password reset for user: ${userId}`);

    return { message: 'Password reset successfully' };
  }

  // =========================================================================
  // ROLE & PERMISSION OPERATIONS
  // =========================================================================

  /**
   * Assign role to user
   */
  async assignRole(userId: string, roleId: string, assignedBy: string, actor: AuthUserContext) {
    this.logger.log(`Assigning role ${roleId} to user ${userId}`);

    const target = await this.validationService.validateExists(userId);
    const role = await this.validationService.validateRoleExists(roleId);
    this.authorizationService.assertCanAssignRole(actor, this.toManagedTarget(target), role.name);

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.assignRole(userId, roleId, tx);
      await this.syncUploadPermissions(tx, userId, roleId, updated.schoolId);
      await this.syncUserManagementPermissions(tx, userId, roleId);
      await this.syncComplaintPermissions(tx, userId, roleId, updated.schoolId);
      // Invalidate sessions to force re-authentication
      await this.repository.incrementTokenVersion(userId, tx);
      return updated;
    });

    await this.queryService.clearCache(userId);

    this.logger.log(`Role assigned: ${roleId} to user ${userId}`);

    return this.toResponse(user);
  }

  /**
   * Assign permissions to user
   */
  async assignPermissions(
    userId: string,
    permissionIds: string[],
    assignedBy: string,
    actor: AuthUserContext,
  ) {
    this.logger.log(`Assigning ${permissionIds.length} permissions to user ${userId}`);

    const target = await this.validationService.validateExists(userId);
    await this.validationService.validatePermissionsExist(permissionIds);
    const permissions = await this.prisma.permissions.findMany({
      where: { id: { in: permissionIds } },
      select: { name: true },
    });
    this.authorizationService.assertCanAssignPermissions(
      actor,
      this.toManagedTarget(target),
      permissions.map((permission) => permission.name),
    );

    const count = await this.prisma.$transaction(async (tx) => {
      const result = await this.repository.assignPermissions(userId, permissionIds, tx);
      await this.persistExplicitUploadDecisions(tx, userId, permissionIds);
      await this.persistExplicitUserManagementDecisions(tx, userId, permissionIds);
      await this.persistExplicitComplaintDecisions(tx, userId, permissionIds);
      await this.repository.incrementTokenVersion(userId, tx);
      return result;
    });

    await this.queryService.clearCache(userId);

    this.logger.log(`${count} permissions assigned to user ${userId}`);

    return { message: `${count} permissions assigned successfully`, count };
  }

  /**
   * Keep role-derived upload defaults separate from explicit user decisions.
   * Explicit false rows override these defaults in UserQueryService.
   */
  private async syncUploadPermissions(
    tx: any,
    userId: string,
    roleId?: string | null,
    schoolId?: string | null,
  ) {
    const permissions = await tx.permissions.findMany({
      where: { name: { in: [...UPLOAD_PERMISSION_NAMES] } },
      select: { id: true, name: true },
    });
    const permissionIds = permissions.map((permission: { id: string }) => permission.id);

    if (permissionIds.length) {
      await tx.userPermissions.deleteMany({
        where: { userId, permissionId: { in: permissionIds }, isRoleDefault: true },
      });
    }

    if (!schoolId || !permissions.length) return;

    const role = roleId
      ? await tx.roles.findUnique({ where: { id: roleId }, select: { name: true } })
      : null;
    const requiredNames = UPLOAD_MANAGEMENT_ROLES.has(String(role?.name))
      ? [...UPLOAD_PERMISSION_NAMES]
      : ['uploads:upload'];
    const permissionByName = new Map(
      permissions.map((permission: { id: string; name: string }) => [
        permission.name,
        permission.id,
      ]),
    );
    const data = requiredNames
      .map((name) => permissionByName.get(name))
      .filter((permissionId): permissionId is string => Boolean(permissionId))
      .map((permissionId) => ({
        userId,
        permissionId,
        granted: true,
        isRoleDefault: true,
      }));

    if (data.length) {
      await tx.userPermissions.createMany({ data });
    }
  }

  private async persistExplicitUploadDecisions(
    tx: any,
    userId: string,
    permissionIds: string[],
  ): Promise<void> {
    const uploadPermissions = await tx.permissions.findMany({
      where: { name: { in: [...UPLOAD_PERMISSION_NAMES] } },
      select: { id: true },
    });
    if (!uploadPermissions.length) return;

    const grantedIds = new Set(permissionIds);
    await tx.userPermissions.deleteMany({
      where: {
        userId,
        permissionId: { in: uploadPermissions.map((permission: { id: string }) => permission.id) },
        isRoleDefault: false,
      },
    });
    await tx.userPermissions.createMany({
      data: uploadPermissions.map((permission: { id: string }) => ({
        userId,
        permissionId: permission.id,
        granted: grantedIds.has(permission.id),
        isRoleDefault: false,
      })),
    });
  }

  private async syncUserManagementPermissions(tx: any, userId: string, roleId?: string | null) {
    const permissions = await tx.permissions.findMany({
      where: { name: { in: [...USER_MANAGEMENT_PERMISSION_NAMES] } },
      select: { id: true, name: true },
    });
    if (!permissions.length) return;

    await tx.userPermissions.deleteMany({
      where: {
        userId,
        permissionId: { in: permissions.map((permission: { id: string }) => permission.id) },
        isRoleDefault: true,
      },
    });

    const role = roleId
      ? await tx.roles.findUnique({ where: { id: roleId }, select: { name: true } })
      : null;
    if (!UPLOAD_MANAGEMENT_ROLES.has(String(role?.name))) return;

    await tx.userPermissions.createMany({
      data: permissions.map((permission: { id: string }) => ({
        userId,
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
    });
  }

  private async persistExplicitUserManagementDecisions(
    tx: any,
    userId: string,
    permissionIds: string[],
  ): Promise<void> {
    const permissions = await tx.permissions.findMany({
      where: { name: { in: [...USER_MANAGEMENT_PERMISSION_NAMES] } },
      select: { id: true },
    });
    if (!permissions.length) return;

    const grantedIds = new Set(permissionIds);
    await tx.userPermissions.deleteMany({
      where: {
        userId,
        permissionId: { in: permissions.map((permission: { id: string }) => permission.id) },
        isRoleDefault: false,
      },
    });
    await tx.userPermissions.createMany({
      data: permissions.map((permission: { id: string }) => ({
        userId,
        permissionId: permission.id,
        granted: grantedIds.has(permission.id),
        isRoleDefault: false,
      })),
    });
  }

  /**
   * Counselors (and school Admin/Manager) handle their school's complaints
   * by role default. Changing the role away removes only those defaults;
   * explicit per-user decisions are preserved and still override.
   */
  private async syncComplaintPermissions(
    tx: any,
    userId: string,
    roleId?: string | null,
    schoolId?: string | null,
  ) {
    const permissions = await tx.permissions.findMany({
      where: { name: { in: [...COMPLAINT_PERMISSION_NAMES] } },
      select: { id: true, name: true },
    });
    if (!permissions.length) return;

    await tx.userPermissions.deleteMany({
      where: {
        userId,
        permissionId: { in: permissions.map((permission: { id: string }) => permission.id) },
        isRoleDefault: true,
      },
    });

    if (!schoolId) return;
    const role = roleId
      ? await tx.roles.findUnique({ where: { id: roleId }, select: { name: true } })
      : null;
    if (!COMPLAINT_HANDLER_ROLES.has(String(role?.name))) return;

    await tx.userPermissions.createMany({
      data: permissions.map((permission: { id: string }) => ({
        userId,
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
    });
  }

  private async persistExplicitComplaintDecisions(
    tx: any,
    userId: string,
    permissionIds: string[],
  ): Promise<void> {
    const permissions = await tx.permissions.findMany({
      where: { name: { in: [...COMPLAINT_PERMISSION_NAMES] } },
      select: { id: true },
    });
    if (!permissions.length) return;

    const grantedIds = new Set(permissionIds);
    await tx.userPermissions.deleteMany({
      where: {
        userId,
        permissionId: { in: permissions.map((permission: { id: string }) => permission.id) },
        isRoleDefault: false,
      },
    });
    await tx.userPermissions.createMany({
      data: permissions.map((permission: { id: string }) => ({
        userId,
        permissionId: permission.id,
        granted: grantedIds.has(permission.id),
        isRoleDefault: false,
      })),
    });
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk delete users
   */
  async bulkDelete(ids: string[], deletedBy: string, actor: AuthUserContext) {
    this.logger.log(`Bulk deleting ${ids.length} users`);

    // Validate all exist
    await this.validationService.validateMultipleExist(ids);

    const users = await this.prisma.users.findMany({
      where: { id: { in: ids }, isDeleted: false },
      select: {
        id: true,
        schoolId: true,
        status: true,
        isDeleted: true,
        roles: { select: { name: true } },
      },
    });
    this.authorizationService.assertCanBulkManage(
      actor,
      users.map((user) => this.toManagedTarget(user)),
      'delete',
    );

    const managedIds = users.map((user) => user.id);
    const count = await this.prisma.$transaction(async (tx) => {
      const deletedCount = await this.repository.bulkSoftDelete(managedIds, deletedBy, tx);

      const changesBySchool = users.reduce<Record<string, Record<string, number>>>((acc, item) => {
        if (!item.schoolId) return acc;
        const schoolBucket = (acc[item.schoolId] ??= {});
        schoolBucket.total = (schoolBucket.total ?? 0) - 1;
        const key = String(item.status).toLowerCase();
        schoolBucket[key] = (schoolBucket[key] ?? 0) - 1;
        return acc;
      }, {});

      for (const [schoolId, changes] of Object.entries(changesBySchool)) {
        await this.countersService.incrementCounters(schoolId, 'users', changes, 'list', tx as any);
      }

      return deletedCount;
    });

    // Clear cache for all
    await this.queryService.clearAllCache();

    this.logger.log(`Bulk deleted ${count} users`);

    return { message: `${count} users deleted successfully`, count, ids: managedIds };
  }

  /**
   * Bulk update status
   */
  async bulkUpdateStatus(
    ids: string[],
    status: UserStatus,
    updatedBy: string,
    actor: AuthUserContext,
  ) {
    this.logger.log(`Bulk updating status to ${status} for ${ids.length} users`);

    await this.validationService.validateMultipleExist(ids);

    const currentUsers = await this.prisma.users.findMany({
      where: { id: { in: ids }, isDeleted: false },
      select: {
        id: true,
        schoolId: true,
        status: true,
        isDeleted: true,
        roles: { select: { name: true } },
      },
    });
    this.authorizationService.assertCanBulkManage(
      actor,
      currentUsers.map((user) => this.toManagedTarget(user)),
      'status-update',
    );
    for (const user of currentUsers) {
      this.validationService.validateStatusTransition(user.status ?? UserStatus.Active, status);
    }

    const managedIds = currentUsers.map((user) => user.id);
    const count = await this.prisma.$transaction(async (tx) => {
      const updatedCount = await this.repository.bulkUpdateStatus(managedIds, status, tx);

      const nextStatus = String(status).toLowerCase();
      const changesBySchool = currentUsers.reduce<Record<string, Record<string, number>>>(
        (acc, item) => {
          if (!item.schoolId) return acc;
          const fromStatus = String(item.status).toLowerCase();
          if (fromStatus === nextStatus) return acc;

          const schoolBucket = (acc[item.schoolId] ??= {});
          schoolBucket[fromStatus] = (schoolBucket[fromStatus] ?? 0) - 1;
          schoolBucket[nextStatus] = (schoolBucket[nextStatus] ?? 0) + 1;
          return acc;
        },
        {},
      );

      for (const [schoolId, changes] of Object.entries(changesBySchool)) {
        await this.countersService.incrementCounters(schoolId, 'users', changes, 'list', tx as any);
      }

      return updatedCount;
    });

    await this.queryService.clearAllCache();

    this.logger.log(`Bulk updated status for ${count} users`);

    return { message: `${count} users updated successfully`, count, status };
  }

  // =========================================================================
  // HELPER METHODS
  // =========================================================================

  /**
   * Convert entity to response (hide sensitive data)
   */
  private toResponse(user: any) {
    const { passwordHash, twoFactorSecret, backupCodes, ...safeUser } = user;
    return safeUser;
  }

  private toManagedTarget(user: {
    id: string;
    schoolId: string | null;
    status: UserStatus | null;
    isDeleted: boolean | null;
    roles?: { name: string } | null;
  }): ManagedUserTarget {
    return {
      id: user.id,
      schoolId: user.schoolId,
      roleName: user.roles?.name ?? null,
      status: user.status,
      isDeleted: user.isDeleted ?? false,
    };
  }
}
