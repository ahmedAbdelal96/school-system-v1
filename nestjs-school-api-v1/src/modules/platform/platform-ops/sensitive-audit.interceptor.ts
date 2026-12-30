import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, mergeMap } from 'rxjs';
import { PrismaService } from '../../../database/prisma/prisma.service';

/**
 * School-level audit for sensitive operations: who did what, when, in
 * which school. Runs after a successful mutating request on an explicit
 * allowlist of sensitive routes and writes one AuditLogs row stamped
 * with the school (see PrismaService audit stamping). A failed audit
 * write is logged, never turns a successful operation into an error.
 */
const SENSITIVE_ROUTES: Array<{ pattern: RegExp; action: string; category: string }> = [
  { pattern: /\/fees-finance\/payments$/, action: 'FEE_PAYMENT_RECORDED', category: 'FINANCE' },
  {
    pattern: /\/fees-finance\/payments\/[^/]+\/reverse$/,
    action: 'FEE_PAYMENT_REVERSED',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/payments\/[^/]+\/reallocate$/,
    action: 'FEE_PAYMENT_REALLOCATED',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/adjustments$/,
    action: 'FEE_ADJUSTMENT_CREATED',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/invoices\/generate$/,
    action: 'FEE_INVOICES_GENERATED',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/invoices\/[^/]+\/(lock|unlock|cancel|reopen|waive)$/,
    action: 'FEE_INVOICE_LIFECYCLE',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/structures(\/[^/]+)?$/,
    action: 'FEE_STRUCTURE_CHANGED',
    category: 'FINANCE',
  },
  {
    pattern: /\/fees-finance\/operations\/day-close\/close$/,
    action: 'FEE_DAY_CLOSED',
    category: 'FINANCE',
  },
  { pattern: /\/users(\/[^/]+)?$/, action: 'USER_CHANGED', category: 'SECURITY' },
  { pattern: /\/roles(\/[^/]+)?$/, action: 'ROLE_CHANGED', category: 'SECURITY' },
  { pattern: /\/permissions(\/[^/]+)?$/, action: 'PERMISSION_CHANGED', category: 'SECURITY' },
  { pattern: /\/students\/[^/]+$/, action: 'STUDENT_CHANGED', category: 'STUDENT' },
  {
    pattern: /\/grades\/.*(publish|approve|lock)/,
    action: 'GRADES_PUBLISHED',
    category: 'ACADEMIC',
  },
  {
    pattern: /\/assessment\/.*(publish|approve|lock)/,
    action: 'ASSESSMENT_PUBLISHED',
    category: 'ACADEMIC',
  },
  { pattern: /\/data-transfer\/import\/[^/]+\/commit$/, action: 'DATA_IMPORTED', category: 'DATA' },
  { pattern: /\/schools(\/[^/]+)?$/, action: 'SCHOOL_CHANGED', category: 'PLATFORM' },
];

@Injectable()
export class SensitiveAuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(SensitiveAuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    const method = String(request.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next.handle();
    }
    const path = String(request.originalUrl || request.url || '').split('?')[0];
    const match = SENSITIVE_ROUTES.find((route) => route.pattern.test(path));
    if (!match) return next.handle();

    const schoolId: string | null = request.effectiveSchoolId ?? request.user?.schoolId ?? null;
    const userId: string | null = request.user?.sub ?? request.user?.id ?? null;
    const resourceId = request.params?.id ?? request.params?.schoolId ?? null;

    return next.handle().pipe(
      mergeMap(async (result) => {
        try {
          await this.prisma.auditLogs.create({
            data: {
              schoolId,
              userId,
              action: match.action,
              category: match.category,
              resourceType: path.split('/').filter(Boolean).slice(-2).join('/'),
              resourceId:
                resourceId ??
                (result && typeof result === 'object' && 'id' in result ? String(result.id) : null),
              ipAddress: request.ip ?? null,
              userAgent: request.headers?.['user-agent'] ?? null,
              details: { method, path },
              severity: 'warning',
            },
          });
        } catch (error) {
          this.logger.error(
            `Sensitive audit write failed for ${match.action} ${path}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
        return result;
      }),
    );
  }
}
