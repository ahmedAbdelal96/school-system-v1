import { CanActivate, ExecutionContext, Inject, Injectable, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantAuthorizationService } from '../../../../common/tenant/tenant-authorization.service';
import { AuthUserContext } from '../interface/auth-user-context.interface';

@Injectable()
export class SchoolScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantAuthorizationService)
    private readonly tenantAuthorization: TenantAuthorizationService = new TenantAuthorizationService(),
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const schoolScoped =
      this.reflector.getAllAndOverride<boolean>('auth:schoolScoped', [
        context.getHandler(),
        context.getClass(),
      ]) ?? true;

    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    this.tenantAuthorization.resolveHttpSchool(
      request.user as AuthUserContext,
      request,
      schoolScoped,
    );
    return true;
  }
}
