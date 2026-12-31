import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  FinanceAgingBucket,
  FinanceSeverity,
  FinanceSortOrder,
  FinanceTrendTimeGrain,
  QueryFinanceOverviewDto,
} from './dto';
import {
  FinanceAgingResponseEntity,
  FinanceAgingTrendResponseEntity,
  FinanceBreakdownResponseEntity,
  FinanceImpactSummaryResponseEntity,
  FinanceLifecycleTrendResponseEntity,
  FinanceOperationsResponseEntity,
  FinanceOverdueFollowUpResponseEntity,
  FinanceOverdueSnapshotResponseEntity,
  FinanceOverviewResponseEntity,
  FinanceReportMetadataEntity,
  FinanceTrendResponseEntity,
} from './entities';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  obligationsSql,
  outstandingTotal,
  overdueSummary,
  resolveSchoolTimeZone,
  schoolWindowFor,
  schoolWindowForDate,
  studentCreditTotal,
} from '../../../common/finance/finance-definitions';
import { Prisma } from '@prisma/client';

const FINANCE_REPORT_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'];

type FinanceFilterContext = {
  schoolId: string;
  dateFrom: Date;
  dateTo: Date;
  dateToExclusive: Date;
  timeZone: string;
  todayOnly: Date;
  asOfDate: string;
  scope: { schoolId: string; studentIds?: string[]; academicYearId?: string | null; structureIds?: string[]; currency?: string | null };
  currency: string;
  cashierUserId?: string;
  invoiceWhere: any;
  invoiceWhereCurrent: any;
  paymentWhere: any;
  reversalWhere: any;
  adjustmentWhere: any;
  dayCloseWhere: any;
  filtersApplied: Record<string, unknown>;
};

@Injectable()
export class FinanceReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(FinanceReportsService.name);
  }

  async getOverview(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);
    return {
      metadata: this.buildMetadata('finance_overview', context.filtersApplied),
      summary,
    };
  }

  async getTrend(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);

    const [payments, reversals] = await Promise.all([
      this.prisma.feePayments.findMany({
        where: context.paymentWhere,
        select: { paymentDate: true, amount: true },
      }),
      this.prisma.feePaymentReversals.findMany({
        where: context.reversalWhere,
        select: { createdAt: true, amount: true },
      }),
    ]);

    const map = new Map<string, { gross: number; reversals: number }>();
    const push = (bucket: string, gross = 0, reversalsAmount = 0) => {
      const current = map.get(bucket) || { gross: 0, reversals: 0 };
      current.gross += gross;
      current.reversals += reversalsAmount;
      map.set(bucket, current);
    };

    for (const payment of payments) {
      push(this.bucketBy(payment.paymentDate, query.timeGrain, context.timeZone), this.toNumber(payment.amount), 0);
    }

    for (const reversal of reversals) {
      push(this.bucketBy(reversal.createdAt, query.timeGrain, context.timeZone), 0, this.toNumber(reversal.amount));
    }

    const trend = [...map.entries()]
      .map(([bucketKey, row]) => ({
        bucketKey,
        grossCollections: this.toMoney(row.gross),
        reversals: this.toMoney(row.reversals),
        netCollections: this.toMoney(row.gross - row.reversals),
      }))
      .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey));

    return {
      metadata: this.buildMetadata('finance_overview_trend', {
        ...context.filtersApplied,
        timeGrain: query.timeGrain || FinanceTrendTimeGrain.Day,
      }),
      summary,
      trend,
    };
  }

  async getBreakdown(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);

    const collected = await collectedInPeriod(
      this.prisma,
      context.schoolId,
      context.dateFrom,
      context.dateToExclusive,
      { ...context.scope, cashierUserId: context.cashierUserId },
    );
    const byMethod = new Map<string, any>();
    for (const row of collected.byMethod) {
      const cur = byMethod.get(row.method) || {
        method: row.method, count: 0, grossAmount: 0, reversedAmount: 0, netAmount: 0,
      };
      cur.count += row.count;
      cur.grossAmount = this.toMoney(cur.grossAmount + row.gross);
      cur.reversedAmount = this.toMoney(cur.reversedAmount + row.reversals);
      cur.netAmount = this.toMoney(cur.grossAmount - cur.reversedAmount);
      byMethod.set(row.method, cur);
    }
    const paymentMethodBreakdown = [...byMethod.values()].sort(
      (a, b) => b.netAmount - a.netAmount,
    );

    return {
      metadata: this.buildMetadata('finance_overview_breakdown', context.filtersApplied),
      summary,
      paymentMethodBreakdown,
    };
  }

  async getOverdueSnapshot(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceOverdueSnapshotResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const sortOrder = query.sortOrder || FinanceSortOrder.Desc;
    const today = context.todayOnly;
    // Current overdue obligations, regardless of the period's issue dates:
    // an old invoice still overdue today must not disappear from the report.
    const rowsAll: any[] = await this.prisma.$queryRaw(Prisma.sql`
      SELECT o."invoiceId", o."studentId", SUM(o.amount) AS overdue_amount,
             MIN(o."dueDate") AS earliest_due
      FROM (${obligationsSql(context.scope)}) o
      WHERE o."dueDate" < ${today}::date
      GROUP BY o."invoiceId", o."studentId"
      ORDER BY overdue_amount ${sortOrder === FinanceSortOrder.Asc ? Prisma.sql`ASC` : Prisma.sql`DESC`}`);
    const total = rowsAll.length;
    const paged = rowsAll.slice((page - 1) * limit, (page - 1) * limit + limit);
    const invoices = paged.length
      ? await this.prisma.feeInvoices.findMany({
          where: { id: { in: paged.map((r) => r.invoiceId) }, schoolId: context.schoolId },
          select: { id: true, invoiceNumber: true, issueDate: true, status: true, balanceAmount: true },
        })
      : [];
    const invoiceMap = new Map(invoices.map((i: any) => [i.id, i]));
    const studentNameMap = await this.getStudentNameMap(
      [...new Set(paged.map((row) => row.studentId))],
      context.schoolId,
    );
    const outputRows = paged.map((row) => {
      const invoice = invoiceMap.get(row.invoiceId);
      const earliestDue = new Date(row.earliest_due);
      return {
        invoiceId: row.invoiceId,
        invoiceNumber: invoice?.invoiceNumber ?? null,
        studentId: row.studentId,
        studentName: studentNameMap.get(row.studentId)?.name || 'Unknown Student',
        studentNameAr: studentNameMap.get(row.studentId)?.nameAr || null,
        studentCode: studentNameMap.get(row.studentId)?.code || null,
        issueDate: invoice?.issueDate?.toISOString().slice(0, 10) ?? '',
        dueDate: earliestDue.toISOString().slice(0, 10),
        status: invoice?.status ?? '',
        // المتأخر فقط، ورصيد الفاتورة الكلي منفصل باسمه
        overdueAmount: this.toMoney(this.toNumber(row.overdue_amount)),
        overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
        balanceAmount: invoice ? this.toNumber(invoice.balanceAmount) : 0,
        daysOverdue: this.daysBetween(today, this.startOfDay(earliestDue)),
      };
    });

    return {
      metadata: this.buildMetadata('finance_overview_overdue_snapshot', context.filtersApplied),
      summary,
      rows: outputRows,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getAgingBuckets(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceAgingResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);
    const today = context.todayOnly;
    const rows: any[] = await this.prisma.$queryRaw(Prisma.sql`
      SELECT o."dueDate" AS "dueDate", o.amount AS amount, o."invoiceId" AS "invoiceId"
      FROM (${obligationsSql(context.scope)}) o`);
    const bucketsMap = new Map<string, { invoiceCount: number; balanceAmount: number; invoices: Set<string> }>([
      [FinanceAgingBucket.Current, { invoiceCount: 0, balanceAmount: 0, invoices: new Set() }],
      [FinanceAgingBucket.Days1To30, { invoiceCount: 0, balanceAmount: 0, invoices: new Set() }],
      [FinanceAgingBucket.Days31To60, { invoiceCount: 0, balanceAmount: 0, invoices: new Set() }],
      [FinanceAgingBucket.Days61To90, { invoiceCount: 0, balanceAmount: 0, invoices: new Set() }],
      [FinanceAgingBucket.Days90Plus, { invoiceCount: 0, balanceAmount: 0, invoices: new Set() }],
    ]);
    for (const row of rows) {
      const daysOverdue = this.daysBetween(today, this.startOfDay(new Date(row.dueDate)));
      const bucket = this.resolveAgingBucket(daysOverdue);
      const current = bucketsMap.get(bucket)!;
      current.invoices.add(row.invoiceId);
      current.invoiceCount = current.invoices.size;
      current.balanceAmount += this.toNumber(row.amount);
    }

    const buckets = [...bucketsMap.entries()].map(([bucket, values]) => ({
      bucket,
      invoiceCount: values.invoiceCount,
      balanceAmount: this.toMoney(values.balanceAmount),
    }));

    return {
      metadata: this.buildMetadata('finance_receivables_aging', context.filtersApplied),
      summary,
      buckets,
    };
  }

  async getAgingTrend(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceAgingTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);
    const today = context.todayOnly;
    const rows: any[] = await this.prisma.$queryRaw(Prisma.sql`
      SELECT o."dueDate" AS "dueDate", o.amount AS amount
      FROM (${obligationsSql(context.scope)}) o`);
    const trendMap = new Map<
      string,
      { current: number; days1To30: number; days31To60: number; days61To90: number; days90Plus: number }
    >();
    for (const row of rows) {
      const dueDate = new Date(row.dueDate);
      const bucketKey = this.bucketBy(dueDate, query.timeGrain, context.timeZone);
      const daysOverdue = this.daysBetween(today, this.startOfDay(dueDate));
      const agingBucket = this.resolveAgingBucket(daysOverdue);
      const amount = this.toNumber(row.amount);
      const current = trendMap.get(bucketKey) || {
        current: 0, days1To30: 0, days31To60: 0, days61To90: 0, days90Plus: 0,
      };
      if (agingBucket === FinanceAgingBucket.Current) current.current += amount;
      if (agingBucket === FinanceAgingBucket.Days1To30) current.days1To30 += amount;
      if (agingBucket === FinanceAgingBucket.Days31To60) current.days31To60 += amount;
      if (agingBucket === FinanceAgingBucket.Days61To90) current.days61To90 += amount;
      if (agingBucket === FinanceAgingBucket.Days90Plus) current.days90Plus += amount;
      trendMap.set(bucketKey, current);
    }

    const trend = [...trendMap.entries()]
      .map(([bucketKey, row]) => ({
        bucketKey,
        current: this.toMoney(row.current),
        days1To30: this.toMoney(row.days1To30),
        days31To60: this.toMoney(row.days31To60),
        days61To90: this.toMoney(row.days61To90),
        days90Plus: this.toMoney(row.days90Plus),
      }))
      .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey));

    return {
      metadata: this.buildMetadata('finance_receivables_aging_trend', {
        ...context.filtersApplied,
        timeGrain: query.timeGrain || FinanceTrendTimeGrain.Day,
      }),
      summary,
      trend,
    };
  }

  async getOverdueFollowUp(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceOverdueFollowUpResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const today = context.todayOnly;
    const obligationRows: any[] = await this.prisma.$queryRaw(Prisma.sql`
      SELECT o."invoiceId", o."studentId", SUM(o.amount) AS overdue_amount,
             MIN(o."dueDate") AS earliest_due
      FROM (${obligationsSql(context.scope)}) o
      WHERE o."dueDate" < ${today}::date
      GROUP BY o."invoiceId", o."studentId"`);
    const invoices = obligationRows.length
      ? await this.prisma.feeInvoices.findMany({
          where: { id: { in: obligationRows.map((r) => r.invoiceId) }, schoolId: context.schoolId },
          select: { id: true, invoiceNumber: true, balanceAmount: true },
        })
      : [];
    const invoiceMap = new Map(invoices.map((i: any) => [i.id, i]));
    const rows = obligationRows.map((r) => ({
      id: r.invoiceId,
      invoiceNumber: invoiceMap.get(r.invoiceId)?.invoiceNumber ?? null,
      studentId: r.studentId,
      dueDate: new Date(r.earliest_due),
      overdueAmount: this.toMoney(this.toNumber(r.overdue_amount)),
      balanceAmount: invoiceMap.get(r.invoiceId)?.balanceAmount ?? r.overdue_amount,
    }));

    const studentNameMap = await this.getStudentNameMap(
      [...new Set(rows.map((row) => row.studentId))],
      context.schoolId,
    );

    const normalized = rows
      .map((row) => {
        const daysOverdue = this.daysBetween(today, this.startOfDay(row.dueDate));
        const ageBucket = this.resolveAgingBucket(daysOverdue);
        const balanceAmount = this.toNumber(row.balanceAmount);
        const overdueAmount = (row as any).overdueAmount ?? balanceAmount;
        return {
          invoiceId: row.id,
          invoiceNumber: row.invoiceNumber,
          studentId: row.studentId,
          studentName: studentNameMap.get(row.studentId)?.name || 'Unknown Student',
          studentNameAr: studentNameMap.get(row.studentId)?.nameAr || null,
          studentCode: studentNameMap.get(row.studentId)?.code || null,
          dueDate: row.dueDate.toISOString().slice(0, 10),
          daysOverdue,
          ageBucket,
          severity: this.resolveSeverity(daysOverdue, overdueAmount),
          overdueAmount,
          overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
          balanceAmount,
        };
      })
      .filter((row) => (query.severity ? row.severity === query.severity : true))
      .filter((row) => (query.ageBucket ? row.ageBucket === query.ageBucket : true))
      .sort((a, b) => {
        if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
        return b.balanceAmount - a.balanceAmount;
      });

    const total = normalized.length;
    const paged = normalized.slice((page - 1) * limit, (page - 1) * limit + limit);

    return {
      metadata: this.buildMetadata('finance_overdue_follow_up_queue', context.filtersApplied),
      summary,
      rows: paged,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getLifecycleTrend(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceLifecycleTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);

    const rows = await this.prisma.feeInvoices.findMany({
      where: context.invoiceWhere,
      select: { issueDate: true, status: true },
    });

    const trendMap = new Map<
      string,
      { open: number; partial: number; paid: number; overdue: number }
    >();
    const ensure = (bucketKey: string) => {
      if (!trendMap.has(bucketKey)) {
        trendMap.set(bucketKey, { open: 0, partial: 0, paid: 0, overdue: 0 });
      }
      return trendMap.get(bucketKey)!;
    };

    for (const row of rows) {
      const bucketKey = this.bucketBy(row.issueDate, query.timeGrain, context.timeZone);
      const current = ensure(bucketKey);
      if (row.status === 'Open') current.open += 1;
      if (row.status === 'Partial') current.partial += 1;
      if (row.status === 'Paid') current.paid += 1;
      if (row.status === 'Overdue') current.overdue += 1;
    }

    const trend = [...trendMap.entries()]
      .map(([bucketKey, value]) => ({ bucketKey, ...value }))
      .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey));

    return {
      metadata: this.buildMetadata('finance_invoice_lifecycle_trend', {
        ...context.filtersApplied,
        timeGrain: query.timeGrain || FinanceTrendTimeGrain.Day,
      }),
      summary,
      trend,
    };
  }

  async getImpactSummary(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceImpactSummaryResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);

    const [reversalsAgg, adjustments] = await Promise.all([
      this.prisma.feePaymentReversals.aggregate({
        where: context.reversalWhere,
        _sum: { amount: true },
      }),
      this.prisma.feeAdjustments.findMany({
        where: context.adjustmentWhere,
        select: { type: true, amount: true, reason: true, auditMeta: true },
      }),
    ]);

    const totalReversals = this.toNumber(reversalsAgg._sum.amount || 0);
    const appliedCredit = (row: any) => {
      const meta = row.auditMeta && typeof row.auditMeta === 'object' ? row.auditMeta : null;
      return typeof meta?.appliedToInvoiceAmount === 'number'
        ? meta.appliedToInvoiceAmount
        : this.toNumber(row.amount);
    };
    const excessCredit = (row: any) => {
      const meta = row.auditMeta && typeof row.auditMeta === 'object' ? row.auditMeta : null;
      return typeof meta?.excessCreditAmount === 'number' ? meta.excessCreditAmount : 0;
    };
    const totalCreditAdjustments = this.toMoney(
      adjustments
        // Credit-applied is settlement of held money, not a discount.
        .filter((row) => row.type === 'Credit' && (row.auditMeta as any)?.action !== 'STUDENT_CREDIT_APPLIED')
        .reduce((sum, row) => sum + appliedCredit(row), 0),
    );
    const totalStudentCreditFromAdjustments = this.toMoney(
      adjustments
        .filter((row) => row.type === 'Credit')
        .reduce((sum, row) => sum + excessCredit(row), 0),
    );
    const totalDebitAdjustments = this.toMoney(
      adjustments
        .filter((row) => row.type === 'Debit')
        .reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );

    const totalWaivers = this.toMoney(
      adjustments
        .filter((row) => row.type === 'Credit')
        .filter((row) => this.isWaiverAdjustment(row.reason, row.auditMeta))
        .reduce((sum, row) => sum + appliedCredit(row), 0),
    );

    const impact = {
      totalReversals: this.toMoney(totalReversals),
      totalCreditAdjustments,
      totalDebitAdjustments,
      totalWaivers,
      totalStudentCreditFromAdjustments,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      netImpact: this.toMoney(totalDebitAdjustments - totalCreditAdjustments - totalReversals),
    };

    return {
      metadata: this.buildMetadata('finance_impact_summary', context.filtersApplied),
      summary,
      impact,
    };
  }

  async getOperationsPerformance(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceOperationsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = await this.buildSummary(context);

    const [dayCloseRows, collected, cashierRows] = await Promise.all([
      this.prisma.feeDayCloseSnapshots.findMany({
        where: context.dayCloseWhere,
        orderBy: { closeDate: 'desc' },
        take: query.limit || 20,
      }),
      collectedInPeriod(this.prisma, context.schoolId, context.dateFrom, context.dateToExclusive, {
        ...context.scope,
        cashierUserId: context.cashierUserId,
      }),
      this.prisma.$queryRaw(Prisma.sql`
        SELECT cashier, SUM(cnt)::int AS count, SUM(gross) AS gross, SUM(reversals) AS reversals
        FROM (
          SELECT p."receivedByUserId" AS cashier, COUNT(*) AS cnt, SUM(p.amount) AS gross, 0::numeric AS reversals
          FROM "fee_payments" p JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE p."schoolId" = ${context.schoolId}::uuid
            AND p."currency" = ${context.currency}
            AND p."paymentDate" >= ${context.dateFrom} AND p."paymentDate" < ${context.dateToExclusive}
            AND p."receivedByUserId" IS NOT NULL
            ${context.scope.studentIds?.length ? Prisma.sql`AND p."studentId" IN (${Prisma.join(context.scope.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${context.scope.academicYearId ? Prisma.sql`AND fi."academicYearId" = ${context.scope.academicYearId}::uuid` : Prisma.empty}
            ${context.scope.structureIds?.length ? Prisma.sql`AND fi."structureId" IN (${Prisma.join(context.scope.structureIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
          GROUP BY 1
          UNION ALL
          SELECT COALESCE(r."reversedBy", p."receivedByUserId"), 0, 0::numeric, SUM(r.amount)
          FROM "fee_payment_reversals" r
          JOIN "fee_payments" p ON p."_id" = r."paymentId"
          JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE r."schoolId" = ${context.schoolId}::uuid
            AND r."currency" = ${context.currency}
            AND r."createdAt" >= ${context.dateFrom} AND r."createdAt" < ${context.dateToExclusive}
            AND COALESCE(r."reversedBy", p."receivedByUserId") IS NOT NULL
            ${context.scope.studentIds?.length ? Prisma.sql`AND r."studentId" IN (${Prisma.join(context.scope.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${context.scope.academicYearId ? Prisma.sql`AND fi."academicYearId" = ${context.scope.academicYearId}::uuid` : Prisma.empty}
            ${context.scope.structureIds?.length ? Prisma.sql`AND fi."structureId" IN (${Prisma.join(context.scope.structureIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
          GROUP BY 1
        ) combined GROUP BY cashier`),
    ]);
    const paymentsByCashier = (cashierRows as any[]).map((row) => ({
      receivedByUserId: row.cashier,
      _count: { _all: Number(row.count ?? 0) },
      _sum: { amount: row.gross, reversedAmount: row.reversals },
    }));
    const byMethod = new Map<string, any>();
    for (const row of collected.byMethod) {
      const cur = byMethod.get(row.method) || { method: row.method, count: 0, gross: 0, reversals: 0 };
      cur.count += row.count; cur.gross += row.gross; cur.reversals += row.reversals;
      byMethod.set(row.method, cur);
    }
    const paymentsByMethod = [...byMethod.values()].map((row) => ({
      method: row.method,
      _count: { _all: row.count },
      _sum: { amount: row.gross, reversedAmount: row.reversals },
    }));

    const cashierUserIds = paymentsByCashier
      .map((row) => row.receivedByUserId)
      .filter((id): id is string => Boolean(id));

    const cashierNameMap = await this.getUserNameMap(cashierUserIds);

    const operationsSummary = {
      closedDays: dayCloseRows.length,
      totalPaymentsCount: dayCloseRows.reduce((sum, row) => sum + row.paymentsCount, 0),
      totalPaymentsGross: this.toMoney(
        dayCloseRows.reduce((sum, row) => sum + this.toNumber(row.paymentsTotal), 0),
      ),
      totalReversals: this.toMoney(
        dayCloseRows.reduce((sum, row) => sum + this.toNumber(row.reversalsTotal), 0),
      ),
      totalNetMovement: this.toMoney(
        dayCloseRows.reduce((sum, row) => sum + this.toNumber(row.netMovement), 0),
      ),
    };

    return {
      metadata: this.buildMetadata('finance_operations_performance', context.filtersApplied),
      summary,
      operationsSummary,
      dayCloseRows: dayCloseRows.map((row) => ({
        closeDate: row.closeDate.toISOString().slice(0, 10),
        cashierUserId: row.cashierUserId || null,
        cashierName: row.cashierUserId
          ? cashierNameMap.get(row.cashierUserId) || 'Unknown User'
          : null,
        paymentsCount: row.paymentsCount,
        paymentsTotal: this.toMoney(this.toNumber(row.paymentsTotal)),
        reversalsTotal: this.toMoney(this.toNumber(row.reversalsTotal)),
        netMovement: this.toMoney(this.toNumber(row.netMovement)),
      })),
      methodPerformance: paymentsByMethod
        .map((row) => {
          const gross = this.toNumber(row._sum.amount || 0);
          const reversed = this.toNumber(row._sum.reversedAmount || 0);
          return {
            method: row.method,
            count: row._count._all,
            grossAmount: this.toMoney(gross),
            reversedAmount: this.toMoney(reversed),
            netAmount: this.toMoney(gross - reversed),
          };
        })
        .sort((a, b) => b.netAmount - a.netAmount),
      cashierPerformance: paymentsByCashier
        .map((row) => {
          const gross = this.toNumber(row._sum.amount || 0);
          const reversed = this.toNumber(row._sum.reversedAmount || 0);
          const cashierUserId = row.receivedByUserId as string;
          return {
            cashierUserId,
            cashierName: cashierNameMap.get(cashierUserId) || 'Unknown User',
            count: row._count._all,
            grossAmount: this.toMoney(gross),
            reversedAmount: this.toMoney(reversed),
            netAmount: this.toMoney(gross - reversed),
          };
        })
        .sort((a, b) => b.netAmount - a.netAmount),
    };
  }

  private async buildSummary(context: FinanceFilterContext) {
    // Period numbers (invoiced/collected) are bounded by the period;
    // outstanding/overdue/due-today/credit are CURRENT positions and are
    // never clipped by the period's issue dates, so older invoices that
    // are still owed remain visible. Labels state each basis explicitly.
    const [invoiceAgg, collected, outstanding, overdue, credit, openInvoices] =
      await Promise.all([
        this.prisma.feeInvoices.aggregate({
          where: context.invoiceWhere,
          _sum: { totalAmount: true },
        }),
        collectedInPeriod(this.prisma, context.schoolId, context.dateFrom, context.dateToExclusive, {
          ...context.scope,
          cashierUserId: context.cashierUserId,
        }),
        outstandingTotal(this.prisma, context.scope),
        overdueSummary(this.prisma, context.scope, context.todayOnly),
        studentCreditTotal(this.prisma, context.schoolId),
        this.prisma.feeInvoices.count({
          where: { ...context.invoiceWhereCurrent, balanceAmount: { gt: 0 } },
        }),
      ]);
    const totalInvoiced = this.toNumber(invoiceAgg._sum.totalAmount || 0);
    const collectionRate =
      totalInvoiced > 0 ? this.toMoney((collected.net / totalInvoiced) * 100) : 0;
    const overdueRate =
      openInvoices > 0
        ? this.toMoney((overdue.overdueInvoices / openInvoices) * 100)
        : 0;
    return {
      totalInvoiced: this.toMoney(totalInvoiced),
      totalInvoicedLabelAr: 'إجمالي المفوتر في الفترة (بتاريخ الإصدار)',
      totalCollectedGross: collected.gross,
      totalReversed: collected.reversals,
      totalCollectedNet: collected.net,
      totalCollectedNetLabelAr: FINANCE_DEFINITIONS.netCollectedPeriod.labelAr,
      outstandingBalance: outstanding,
      outstandingLabelAr: 'إجمالي المستحق الحالي (كل الفواتير غير المسددة، لا يقتصر على فترة التقرير)',
      overdueTotal: overdue.overdueTotal,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      overdueInvoices: overdue.overdueInvoices,
      overdueStudents: overdue.overdueStudents,
      dueTodayTotal: overdue.dueTodayTotal,
      dueTodayLabelAr: FINANCE_DEFINITIONS.dueToday.labelAr,
      studentCreditTotal: credit,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      asOfDate: context.asOfDate,
      timeZone: context.timeZone,
      collectionRate,
      collectionRateLabelAr: 'نسبة صافي تحصيل الفترة إلى مفوتر الفترة',
      overdueRate,
      overdueRateLabelAr: 'نسبة الفواتير المتأخرة من الفواتير المفتوحة حاليًا',
      definitions: FINANCE_DEFINITIONS,
    };
  }

  private async buildContext(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceFilterContext> {
    const schoolId = this.resolveSchoolScope(user, currentSchoolId);
    // Period bounds are school-local calendar dates with an exclusive
    // upper bound, never server-local end-of-day.
    const timeZone = await resolveSchoolTimeZone(this.prisma, schoolId);
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const fromWin = schoolWindowForDate(query.dateFrom, timeZone);
    const toWin = schoolWindowForDate(query.dateTo, timeZone);
    const dateFrom = fromWin.startUtc;
    const dateToExclusive = toWin.endUtc;
    const dateTo = new Date(dateToExclusive.getTime() - 1);
    const issueFromOnly = fromWin.dateOnly;
    const issueToExclusiveOnly = new Date(toWin.dateOnly.getTime() + 86400000);
    const win = await schoolWindowFor(this.prisma, schoolId);

    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Invalid dateFrom/dateTo');
    }
    if (dateFrom > dateTo) {
      throw new BadRequestException('dateFrom must be before or equal to dateTo');
    }

    const diffDays = Math.ceil((dateToExclusive.getTime() - dateFrom.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 370) {
      throw new BadRequestException('Date range is too large. Maximum is 370 days.');
    }

    let studentIds: string[] | undefined;
    if (query.gradeLevelId || query.classId) {
      const students = await this.prisma.students.findMany({
        where: {
          schoolId,
          isDeleted: false,
          ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
          ...(query.classId ? { classId: query.classId } : {}),
        },
        select: { id: true },
      });
      studentIds = students.map((s) => s.id);
      if (!studentIds.length) {
        studentIds = ['00000000-0000-0000-0000-000000000000'];
      }
    }

    let structureIds: string[] | undefined;
    if (query.feeType) {
      const structures = await this.prisma.feeStructures.findMany({
        where: { schoolId, feeType: { contains: query.feeType, mode: 'insensitive' } },
        select: { id: true },
      });
      structureIds = structures.map((s) => s.id);
      if (!structureIds.length) {
        structureIds = ['00000000-0000-0000-0000-000000000000'];
      }
    }

    const invoiceWhereCurrent: any = {
      schoolId,
      currency,
      isVoided: false,
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(structureIds ? { structureId: { in: structureIds } } : {}),
    };
    const invoiceWhere: any = {
      ...invoiceWhereCurrent,
      issueDate: { gte: issueFromOnly, lt: issueToExclusiveOnly },
    };

    const paymentWhere: any = {
      schoolId,
      currency,
      paymentDate: { gte: dateFrom, lt: dateToExclusive },
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(query.cashierUserId ? { receivedByUserId: query.cashierUserId } : {}),
      ...(structureIds || query.academicYearId
        ? {
            invoice: {
              ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
              ...(structureIds ? { structureId: { in: structureIds } } : {}),
            },
          }
        : {}),
    };

    const reversalWhere: any = {
      schoolId,
      currency,
      createdAt: { gte: dateFrom, lt: dateToExclusive },
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(structureIds || query.academicYearId
        ? {
            payment: {
              invoice: {
                ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
                ...(structureIds ? { structureId: { in: structureIds } } : {}),
              },
            },
          }
        : {}),
    };

    const adjustmentWhere: any = {
      schoolId,
      currency,
      effectiveDate: { gte: issueFromOnly, lt: issueToExclusiveOnly },
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(structureIds || query.academicYearId
        ? {
            invoice: {
              ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
              ...(structureIds ? { structureId: { in: structureIds } } : {}),
            },
          }
        : {}),
    };

    const dayCloseWhere: any = {
      schoolId,
      currency,
      closeDate: { gte: issueFromOnly, lt: issueToExclusiveOnly },
      ...(query.cashierUserId ? { cashierUserId: query.cashierUserId } : {}),
    };

    return {
      schoolId,
      dateFrom,
      dateTo,
      dateToExclusive,
      timeZone,
      todayOnly: win.dateOnly,
      asOfDate: win.date,
      scope: {
        schoolId,
        studentIds,
        academicYearId: query.academicYearId || null,
        structureIds,
        currency,
      },
      currency,
      cashierUserId: query.cashierUserId || undefined,
      invoiceWhere,
      invoiceWhereCurrent,
      paymentWhere,
      reversalWhere,
      adjustmentWhere,
      dayCloseWhere,
      filtersApplied: {
        currency,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        academicYearId: query.academicYearId || null,
        gradeLevelId: query.gradeLevelId || null,
        classId: query.classId || null,
        feeType: query.feeType || null,
        severity: query.severity || null,
        ageBucket: query.ageBucket || null,
        cashierUserId: query.cashierUserId || null,
        timeZone,
        asOfDate: win.date,
        periodBasisAr:
          'المفوتر والتحصيل داخل فترة التقرير بتوقيت المدرسة؛ المستحق والمتأخرات والمستحق اليوم أرصدة حالية لا تقتصر على تاريخ إصدار الفترة',
        definitions: FINANCE_DEFINITIONS,
      },
    };
  }

  private resolveSchoolScope(user: any, currentSchoolId?: string) {
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    if (!roles.some((role) => FINANCE_REPORT_ROLES.includes(role))) {
      throw new ForbiddenException('You are not allowed to view finance reports');
    }
    const schoolId = currentSchoolId || user?.schoolId;
    if (!schoolId) {
      throw new BadRequestException('School scope is required');
    }
    return schoolId;
  }

  private async getStudentNameMap(studentIds: string[], schoolId: string) {
    if (!studentIds.length) return new Map<string, { name: string; nameAr: string | null; code: string }>();
    const rows = await this.prisma.students.findMany({
      where: { id: { in: studentIds }, schoolId },
      include: { users: { select: { fullName: true, nameAr: true, email: true } } },
    });
    return new Map(
      rows.map((row) => [row.id, { name: row.users?.fullName || row.users?.email || 'Unknown Student', nameAr: row.users?.nameAr || null, code: row.studentCode }]),
    );
  }

  private async getUserNameMap(userIds: string[]) {
    if (!userIds.length) return new Map<string, string>();
    const rows = await this.prisma.users.findMany({
      where: { id: { in: userIds } },
      select: { id: true, fullName: true, email: true },
    });
    return new Map(rows.map((row) => [row.id, row.fullName || row.email || 'Unknown User']));
  }

  private buildMetadata(
    reportKey: string,
    filtersApplied: Record<string, unknown>,
  ): FinanceReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date().toISOString(),
      scope: 'school',
      currency: typeof filtersApplied.currency === 'string' ? filtersApplied.currency : '',
      filtersApplied,
    };
  }

  private bucketBy(
    date: Date,
    grain: FinanceTrendTimeGrain = FinanceTrendTimeGrain.Day,
    timeZone = 'Asia/Riyadh',
  ) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const y = get('year');
    const m = get('month');
    const d = get('day');
    const pad = (n: number) => String(n).padStart(2, '0');
    if (grain === FinanceTrendTimeGrain.Month) return `${y}-${pad(m)}`;
    if (grain === FinanceTrendTimeGrain.Week) {
      const local = new Date(Date.UTC(y, m - 1, d));
      local.setUTCDate(local.getUTCDate() - local.getUTCDay());
      return local.toISOString().slice(0, 10);
    }
    return `${y}-${pad(m)}-${pad(d)}`;
  }

  private resolveAgingBucket(daysOverdue: number): FinanceAgingBucket {
    if (daysOverdue <= 0) return FinanceAgingBucket.Current;
    if (daysOverdue <= 30) return FinanceAgingBucket.Days1To30;
    if (daysOverdue <= 60) return FinanceAgingBucket.Days31To60;
    if (daysOverdue <= 90) return FinanceAgingBucket.Days61To90;
    return FinanceAgingBucket.Days90Plus;
  }

  private resolveSeverity(daysOverdue: number, balanceAmount: number): FinanceSeverity {
    if (daysOverdue > 90 || balanceAmount >= 5000) return FinanceSeverity.Critical;
    if (daysOverdue > 60 || balanceAmount >= 3000) return FinanceSeverity.High;
    if (daysOverdue > 30 || balanceAmount >= 1000) return FinanceSeverity.Medium;
    return FinanceSeverity.Low;
  }

  private isWaiverAdjustment(reason?: string | null, auditMeta?: any): boolean {
    const action = typeof auditMeta?.action === 'string' ? auditMeta.action : '';
    if (action === 'INVOICE_WAIVE') return true;
    const text = `${reason || ''}`.toLowerCase();
    return /waiv/i.test(text);
  }

  private startOfDay(date: Date) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private endOfDay(date: Date) {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }

  private daysBetween(left: Date, right: Date) {
    const ms = left.getTime() - right.getTime();
    return ms > 0 ? Math.floor(ms / (1000 * 60 * 60 * 24)) : 0;
  }

  private toMoney(value: number) {
    return Number(value.toFixed(2));
  }

  private toNumber(value: any) {
    if (value === null || value === undefined) return 0;
    return typeof value === 'number' ? value : Number(value.toString());
  }
}
