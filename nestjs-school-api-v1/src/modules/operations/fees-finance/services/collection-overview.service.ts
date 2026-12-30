import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';

/**
 * Collection overview for school administration: paid today / this month
 * by channel, overdue balance, and online payment links created / still
 * open / paid. Link "opened" is not tracked anywhere, so it is reported
 * as null rather than invented.
 */
@Injectable()
export class CollectionOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async overview(schoolId: string, now = new Date()) {
    return this.tenantContext.runAsSystem(async () => {
      const dayStart = new Date(now);
      dayStart.setHours(0, 0, 0, 0);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const [todayRows, monthRows, overdue, intents] = await Promise.all([
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT COALESCE(channel, 'cashier') AS channel, method::text AS method,
                  COUNT(*)::int AS count, COALESCE(SUM(amount - "reversedAmount"),0)::float AS total
           FROM fee_payments
           WHERE "schoolId" = $1::uuid AND "paymentDate" >= $2 AND "reversedAt" IS NULL
           GROUP BY 1, 2 ORDER BY total DESC`,
          schoolId,
          dayStart,
        ),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT COALESCE(channel, 'cashier') AS channel, method::text AS method,
                  COUNT(*)::int AS count, COALESCE(SUM(amount - "reversedAmount"),0)::float AS total
           FROM fee_payments
           WHERE "schoolId" = $1::uuid AND "paymentDate" >= $2 AND "reversedAt" IS NULL
           GROUP BY 1, 2 ORDER BY total DESC`,
          schoolId,
          monthStart,
        ),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT COUNT(*)::int AS count, COALESCE(SUM("balanceAmount"),0)::float AS total
           FROM fee_invoices
           WHERE "schoolId" = $1::uuid AND "isVoided" = false AND "isClosed" = false
             AND "balanceAmount" > 0 AND "dueDate" < CURRENT_DATE`,
          schoolId,
        ),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT status::text AS status, COALESCE(channel,'card') AS channel,
                  COUNT(*)::int AS count, COALESCE(SUM(amount),0)::float AS total
           FROM fee_payment_intents
           WHERE "schoolId" = $1::uuid AND "createdAt" >= $2
           GROUP BY 1, 2`,
          schoolId,
          monthStart,
        ),
      ]);

      const sum = (rows: any[]) => ({
        count: rows.reduce((a, r) => a + r.count, 0),
        total: Math.round(rows.reduce((a, r) => a + r.total, 0) * 100) / 100,
        byChannel: rows,
      });
      const linkSummary = { created: 0, open: 0, paid: 0, opened: null as null };
      for (const row of intents) {
        linkSummary.created += row.count;
        if (row.status === 'PENDING') linkSummary.open += row.count;
        if (row.status === 'CONFIRMED') linkSummary.paid += row.count;
      }

      return {
        today: sum(todayRows),
        month: sum(monthRows),
        overdue: {
          invoices: overdue[0]?.count ?? 0,
          total: Math.round((overdue[0]?.total ?? 0) * 100) / 100,
        },
        paymentLinksThisMonth: linkSummary,
      };
    });
  }
}
