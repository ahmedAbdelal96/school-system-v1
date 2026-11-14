import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';

export type UserManagementOperation =
  | 'read'
  | 'profile-update'
  | 'avatar-update'
  | 'role-assign'
  | 'permission-assign'
  | 'status-update'
  | 'password-reset'
  | 'delete'
  | 'hard-delete'
  | 'restore';

export interface ManagedUserTarget {
  id: string;
  schoolId: string | null;
  roleName: string | null;
  status: UserStatus | null;
  isDeleted: boolean;
}

const ROLE_AUTHORITY: Readonly<Record<string, number>> = {
  Superadmin: 1000,
  ITSupport: 900,
  Manager: 800,
  Admin: 700,
  HR: 600,
  Accountant: 600,
  Auditor: 600,
  ITSchool: 600,
  Receptionist: 500,
  Counselor: 500,
  Nurse: 500,
  Librarian: 500,
  CafeteriaStaff: 400,
  Security: 400,
  Staff: 300,
  Teacher: 200,
  Parent: 100,
  Student: 100,
  BusDriver: 100,
  Partner: 100,
  Guest: 50,
  Developer: 50,
  Other: 50,
};

const PLATFORM_PERMISSION_NAMES = new Set([
  'VIEW_USERS',
  'VIEW_SCHOOLS',
  'CREATE_SCHOOLS',
  'UPDATE_SCHOOLS',
  'DELETE_SCHOOLS',
  'CREATE_USERS',
  'UPDATE_USERS',
  'DELETE_USERS',
]);

const COMPANY_OPERATOR_ROLES = new Set(['Superadmin', 'ITSupport']);

const REQUIRED_PERMISSION_BY_OPERATION: Readonly<Partial<Record<UserManagementOperation, string>>> =
  {
    read: 'VIEW_USERS',
    'profile-update': 'UPDATE_USERS',
    'avatar-update': 'UPDATE_USERS',
    'role-assign': 'MANAGE_USERS',
    'permission-assign': 'MANAGE_USERS',
    'status-update': 'UPDATE_USERS',
    'password-reset': 'UPDATE_USERS',
    delete: 'DELETE_USERS',
    'hard-delete': 'DELETE_USERS',
    restore: 'UPDATE_USERS',
  };

/**
 * Central policy for identity mutations. This class only decides whether the
 * existing actor/role/permission model permits a command; it does not persist
 * state or create a parallel RBAC system.
 */
@Injectable()
export class UserManagementAuthorizationService {
  assertCanManageTarget(
    actor: AuthUserContext,
    target: ManagedUserTarget,
    operation: UserManagementOperation,
  ): void {
    if (target.isDeleted && operation !== 'restore' && operation !== 'hard-delete') {
      throw new ForbiddenException('The target account is not active for this operation');
    }

    if (actor.sub === target.id) {
      if (operation === 'read' || operation === 'profile-update' || operation === 'avatar-update') {
        return;
      }
      throw new ForbiddenException('This account operation requires an authorized administrator');
    }

    this.assertSchoolBoundary(actor, target);

    this.assertRequiredPermission(actor, operation);

    if (this.isSuperadmin(actor)) return;

    if (!this.isCompanyOperator(actor) && !this.hasRole(actor, 'Admin', 'Manager')) {
      throw new ForbiddenException('You are not authorized to manage user accounts');
    }

    this.assertTargetBelowActor(actor, target.roleName);
  }

  assertCanCreate(
    actor: AuthUserContext,
    schoolId: string | undefined,
    targetRoleName?: string,
  ): void {
    if (!this.isCompanyOperator(actor) && !this.hasRole(actor, 'Admin', 'Manager')) {
      throw new ForbiddenException('You are not authorized to create user accounts');
    }

    if (!schoolId && !this.isSuperadmin(actor)) {
      throw new ForbiddenException('A school context is required to create a user account');
    }

    if (actor.schoolId && actor.schoolId !== schoolId) {
      throw new ForbiddenException('You can only create users in your own school');
    }

    if (!this.isSuperadmin(actor) && targetRoleName) {
      this.assertRoleBelowActor(actor, targetRoleName);
    }

    if (!this.isSuperadmin(actor) || schoolId) {
      this.assertPermission(actor, 'CREATE_USERS');
    } else if (!targetRoleName) {
      throw new ForbiddenException('A target role is required for a company-level account');
    }
  }

  assertCanAssignRole(
    actor: AuthUserContext,
    target: ManagedUserTarget,
    targetRoleName: string,
  ): void {
    this.assertCanManageTarget(actor, target, 'role-assign');
    this.assertRoleBelowActor(actor, targetRoleName);
  }

  assertCanAssignPermissions(
    actor: AuthUserContext,
    target: ManagedUserTarget,
    permissionNames: string[],
  ): void {
    this.assertCanManageTarget(actor, target, 'permission-assign');

    if (actor.sub === target.id) {
      throw new ForbiddenException('Users cannot assign permissions to themselves');
    }

    if (this.isCompanyOperator(actor)) return;

    for (const permissionName of permissionNames) {
      if (PLATFORM_PERMISSION_NAMES.has(permissionName)) {
        throw new ForbiddenException('School administrators cannot delegate platform permissions');
      }

      if (!actor.permissions?.includes(permissionName)) {
        throw new ForbiddenException(
          `You cannot delegate a permission you do not hold: ${permissionName}`,
        );
      }
    }
  }

  assertCanChangePassword(actor: AuthUserContext, target: ManagedUserTarget): void {
    if (actor.sub !== target.id) {
      throw new ForbiddenException('Current-password changes are self-service only');
    }
    if (target.isDeleted || target.status !== UserStatus.Active) {
      throw new ForbiddenException('Only active accounts can change their password');
    }
  }

  assertCanResetPassword(actor: AuthUserContext, target: ManagedUserTarget): void {
    if (target.isDeleted || target.status !== UserStatus.Active) {
      throw new ForbiddenException('Only active accounts can receive a password reset');
    }
    this.assertCanManageTarget(actor, target, 'password-reset');
  }

  assertCanBulkManage(
    actor: AuthUserContext,
    targets: ManagedUserTarget[],
    operation: UserManagementOperation,
  ): void {
    if (targets.length === 0) return;
    for (const target of targets) {
      this.assertCanManageTarget(actor, target, operation);
    }
  }

  private assertSchoolBoundary(actor: AuthUserContext, target: ManagedUserTarget): void {
    if (actor.schoolId && actor.schoolId !== target.schoolId) {
      throw new ForbiddenException('Cross-school user management is not allowed');
    }

    if (!actor.schoolId && !this.isCompanyOperator(actor)) {
      throw new ForbiddenException('A valid school context is required');
    }
  }

  private assertTargetBelowActor(actor: AuthUserContext, targetRoleName: string | null): void {
    if (this.isSuperadmin(actor)) return;
    this.assertRoleBelowActor(actor, targetRoleName);
  }

  private assertRoleBelowActor(actor: AuthUserContext, roleName?: string | null): void {
    if (this.isSuperadmin(actor)) return;

    const actorAuthority = this.getActorAuthority(actor);
    const targetAuthority = this.getRoleAuthority(roleName);
    if (targetAuthority >= actorAuthority) {
      throw new ForbiddenException('You cannot manage an account with equal or higher authority');
    }
  }

  private assertRequiredPermission(
    actor: AuthUserContext,
    operation: UserManagementOperation,
  ): void {
    const permission = REQUIRED_PERMISSION_BY_OPERATION[operation];
    if (permission) this.assertPermission(actor, permission);
  }

  private assertPermission(actor: AuthUserContext, permission: string): void {
    // The JWT snapshot is always populated by UserQueryService. Treat a
    // missing permission snapshot as fail-closed for command authorization.
    if (!actor.permissions?.includes(permission)) {
      throw new ForbiddenException(`Required permission: ${permission}`);
    }
  }

  private getActorAuthority(actor: AuthUserContext): number {
    return Math.max(...actor.roles.map((role) => this.getRoleAuthority(role)), 0);
  }

  private getRoleAuthority(roleName?: string | null): number {
    return roleName ? (ROLE_AUTHORITY[roleName] ?? 0) : 0;
  }

  private isSuperadmin(actor: AuthUserContext): boolean {
    return this.hasRole(actor, 'Superadmin');
  }

  private isCompanyOperator(actor: AuthUserContext): boolean {
    return actor.roles.some((role) => COMPANY_OPERATOR_ROLES.has(role));
  }

  private hasRole(actor: AuthUserContext, ...roles: string[]): boolean {
    return actor.roles.some((role) => roles.includes(role));
  }
}

export { PLATFORM_PERMISSION_NAMES, ROLE_AUTHORITY };
