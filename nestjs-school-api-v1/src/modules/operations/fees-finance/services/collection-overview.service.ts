import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  overdueSummary,
  schoolWindowFor,
} from '../../../../common/finance/finance-definitions';

/**
 * Collection overview for school administration. Every number uses the
 * shared definitions in common/finance/finance-definitions.ts:
 * net collected = payments in the period minus reversals that HAPPENED in
 * the period (a partially reversed payment contributes its net, e.g. 800
 * of 1000 reversed by 200 — it never disappears), bounded above by the
 * school-local day/month end, and overdue = obligations due before
 * school-today. Link "opened" is not tracked, reported as null.
 */
@Injectable()
export class CollectionOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async overview(schoolId: string, now = new Date()) {
    return this.tenantContext.runAsSystem(async () => {
      const win = await schoolWindowFor(this.prisma, schoolId, now);
      const [today, month, overdue, intents] = await Promise.all([
        collectedInPeriod(this.prisma, schoolId, win.startUtc, win.endUtc),
        collectedInPeriod(this.prisma, schoolId, win.monthStartUtc, win.monthEndUtc),
        overdueSummary(this.prisma, { schoolId }, win.dateOnly),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT status::text AS status, COALESCE(channel,'card') AS channel,
                  COUNT(*)::int AS count, COALESCE(SUM(amount),0)::float AS total
           FROM fee_payment_intents
           WHERE "schoolId" = $1::uuid AND "createdAt" >= $2 AND "createdAt" < $3
           GROUP BY 1, 2`,
          schoolId,
          win.monthStartUtc,
          win.monthEndUtc,
        ),
      ]);

      const shape = (period: typeof today) => ({
        count: period.paymentsCount,
        total: period.net,
        grossTotal: period.gross,
        reversalsTotal: period.reversals,
        reversalsCount: period.reversalsCount,
        labelAr: FINANCE_DEFINITIONS.netCollectedPeriod.labelAr,
        byChannel: period.byMethod.map((row) => ({
          channel: row.channel,
          method: row.method,
          count: row.count,
          total: row.net,
          grossTotal: row.gross,
          reversalsTotal: row.reversals,
        })),
      });
      const linkSummary = {
        created: 0,
        open: 0,
        paid: 0,
        unapplied: 0,
        opened: null as null,
      };
      for (const row of intents) {
        linkSummary.created += row.count;
        if (row.status === 'PENDING') linkSummary.open += row.count;
        if (row.status === 'CONFIRMED') linkSummary.paid += row.count;
        if (row.status === 'UNAPPLIED') linkSummary.unapplied += row.count;
      }

      return {
        date: win.date,
        timeZone: win.timeZone,
        today: shape(today),
        month: shape(month),
        overdue: {
          invoices: overdue.overdueInvoices,
          students: overdue.overdueStudents,
          obligations: overdue.overdueObligations,
          total: overdue.overdueTotal,
          labelAr: FINANCE_DEFINITIONS.overdue.labelAr,
          dueTodayTotal: overdue.dueTodayTotal,
          dueTodayLabelAr: FINANCE_DEFINITIONS.dueToday.labelAr,
        },
        paymentLinksThisMonth: linkSummary,
        definitions: {
          netCollected: FINANCE_DEFINITIONS.netCollectedPeriod,
          overdue: FINANCE_DEFINITIONS.overdue,
          dueToday: FINANCE_DEFINITIONS.dueToday,
        },
      };
    });
  }
}
