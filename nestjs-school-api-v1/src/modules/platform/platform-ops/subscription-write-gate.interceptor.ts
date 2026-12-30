import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, from, switchMap } from 'rxjs';
import { SubscriptionService } from './subscription.service';

/**
 * Honest expiry gate.
 *
 * Reads (GET/HEAD/OPTIONS) and exports are never blocked — a school can
 * always see and take its data. Only new writes pause, and only after
 * the grace period of an expired/cancelled subscription, with a clear
 * Arabic message. Platform and auth routes are exempt so the owner can
 * reactivate and users can still sign in/out.
 */
const EXEMPT_PREFIXES = ['/api/v1/auth', '/api/v1/platform', '/api/v1/health'];
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class SubscriptionWriteGateInterceptor implements NestInterceptor {
  constructor(private readonly subscriptions: SubscriptionService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    const method = String(request.method || 'GET').toUpperCase();
    const path = String(request.originalUrl || request.url || '').split('?')[0];
    const schoolId: string | null = request.effectiveSchoolId ?? request.user?.schoolId ?? null;

    if (
      READ_METHODS.has(method) ||
      !schoolId ||
      EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix)) ||
      // Export endpoints that use POST stay available after expiry.
      path.includes('/export')
    ) {
      return next.handle();
    }

    return from(this.subscriptions.effectiveForSchool(schoolId)).pipe(
      switchMap((eff) => {
        if (!eff.writesAllowed) {
          throw new ForbiddenException({
            code: 'SUBSCRIPTION_EXPIRED',
            message:
              eff.warningAr ||
              'انتهى اشتراك المدرسة. بياناتكم محفوظة ويمكنكم الاطلاع عليها وتصديرها، وتوقفت الإضافة والتعديل حتى التجديد من إدارة المنصة.',
          });
        }
        return next.handle();
      }),
    );
  }
}
