// role.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUserContext } from '../interface/auth-user-context.interface';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles =
      this.reflector.getAllAndOverride<string[]>('auth:roles', [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    if (requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUserContext;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Company-level override for platform operators.
    if (user.roles.includes('Superadmin') || user.roles.includes('ITSupport')) {
      return true;
    }

    // Keep role checks case-insensitive to avoid casing drift across tokens.
    const userRolesUpper = user.roles.map((r) => r.toUpperCase());
    const requiredRolesUpper = requiredRoles.map((r) => r.toUpperCase());
    const hasRole = requiredRolesUpper.some((role) => userRolesUpper.includes(role));

    if (!hasRole) {
      throw new ForbiddenException(`Required roles: ${requiredRoles.join(', ')}`);
    }

    return true;
  }
}
