// permission.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUserContext } from '../interface/auth-user-context.interface';

const COMPANY_OPERATOR_ROLES = new Set(['SUPERADMIN', 'ITSUPPORT']);

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>('auth:permissions', [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    if (requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUserContext;

    // Permission snapshots are resolved centrally at login time. Even company
    // operators must honor an explicit persisted denial; the snapshot falls
    // back to the complete catalog only when no explicit decisions exist.
    if (
      user?.roles?.some((role) => COMPANY_OPERATOR_ROLES.has(role.toUpperCase())) &&
      !user.permissionsAreExplicit
    ) {
      return true;
    }

    if (!user || !user.permissions) {
      throw new ForbiddenException('User has no permissions');
    }

    const hasAll = requiredPermissions.every((p) => user.permissions!.includes(p));

    if (!hasAll) {
      throw new ForbiddenException(`Required permissions: ${requiredPermissions.join(', ')}`);
    }

    return true;
  }
}
