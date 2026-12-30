import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantContextService } from './tenant-context.service';
import { TenantAuthorizationService } from './tenant-authorization.service';

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly tenantAuthorization: TenantAuthorizationService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const effectiveSchoolId = request.effectiveSchoolId ?? request.user?.schoolId ?? null;

    // Subscribe inside the tenant store: creating the observable inside
    // run() is not enough, because the handler only executes on subscribe,
    // which the framework does after intercept() returns.
    return new Observable((subscriber) => {
      const subscribe = () => next.handle().subscribe(subscriber);

      if (effectiveSchoolId) {
        return this.tenantContext.run(effectiveSchoolId, subscribe);
      }

      // No school in scope. A verified company operator (super-admin /
      // IT support) on a platform endpoint is an explicit, logged system
      // scope. Everyone else (pre-auth/public) runs with an empty school
      // context, so tenant-scoped queries fail closed unless the service
      // opens a narrow, reasoned bypass after verifying identity.
      if (request.user && this.tenantAuthorization.isCompanyOperator(request.user)) {
        return this.tenantContext.runAsSystem(
          subscribe,
          'company operator platform request without school scope',
        );
      }

      return this.tenantContext.run(null, subscribe);
    });
  }
}
