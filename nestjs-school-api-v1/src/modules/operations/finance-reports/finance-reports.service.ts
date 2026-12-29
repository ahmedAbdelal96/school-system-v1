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

const FINANCE_REPORT_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'];

type FinanceFilterContext = {
  schoolId: string;
  dateFrom: Date;
  dateTo: Date;
  invoiceWhere: any;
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
      push(this.bucketBy(payment.paymentDate, query.timeGrain), this.toNumber(payment.amount), 0);
    }

    for (const reversal of reversals) {
      push(this.bucketBy(reversal.createdAt, query.timeGrain), 0, this.toNumber(reversal.amount));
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

    const grouped = await this.prisma.feePayments.groupBy({
      by: ['method'],
      where: context.paymentWhere,
      _sum: { amount: true, reversedAmount: true },
      _count: { _all: true },
    });

    const paymentMethodBreakdown = grouped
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
      .sort((a, b) => b.netAmount - a.netAmount);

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
    const today = this.startOfDay(new Date());

    const overdueWhere = {
      ...context.invoiceWhere,
      dueDate: { lt: today },
      balanceAmount: { gt: 0 },
    };

    const [total, rows] = await Promise.all([
      this.prisma.feeInvoices.count({ where: overdueWhere }),
      this.prisma.feeInvoices.findMany({
        where: overdueWhere,
        orderBy: { balanceAmount: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          invoiceNumber: true,
          studentId: true,
          issueDate: true,
          dueDate: true,
          status: true,
          balanceAmount: true,
        },
      }),
    ]);

    const studentNameMap = await this.getStudentNameMap(
      [...new Set(rows.map((row) => row.studentId))],
      context.schoolId,
    );

    const outputRows = rows.map((row) => ({
      invoiceId: row.id,
      invoiceNumber: row.invoiceNumber,
      studentId: row.studentId,
      studentName: studentNameMap.get(row.studentId)?.name || 'Unknown Student',
      studentNameAr: studentNameMap.get(row.studentId)?.nameAr || null,
      studentCode: studentNameMap.get(row.studentId)?.code || null,
      issueDate: row.issueDate.toISOString().slice(0, 10),
      dueDate: row.dueDate.toISOString().slice(0, 10),
      status: row.status,
      balanceAmount: this.toNumber(row.balanceAmount),
      daysOverdue: this.daysBetween(today, this.startOfDay(row.dueDate)),
    }));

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
    const today = this.startOfDay(new Date());

    const rows = await this.prisma.feeInvoices.findMany({
      where: {
        ...context.invoiceWhere,
        balanceAmount: { gt: 0 },
      },
      select: { dueDate: true, balanceAmount: true },
    });

    const bucketsMap = new Map<string, { invoiceCount: number; balanceAmount: number }>([
      [FinanceAgingBucket.Current, { invoiceCount: 0, balanceAmount: 0 }],
      [FinanceAgingBucket.Days1To30, { invoiceCount: 0, balanceAmount: 0 }],
      [FinanceAgingBucket.Days31To60, { invoiceCount: 0, balanceAmount: 0 }],
      [FinanceAgingBucket.Days61To90, { invoiceCount: 0, balanceAmount: 0 }],
      [FinanceAgingBucket.Days90Plus, { invoiceCount: 0, balanceAmount: 0 }],
    ]);

    for (const row of rows) {
      const daysOverdue = this.daysBetween(today, this.startOfDay(row.dueDate));
      const bucket = this.resolveAgingBucket(daysOverdue);
      const current = bucketsMap.get(bucket)!;
      current.invoiceCount += 1;
      current.balanceAmount += this.toNumber(row.balanceAmount);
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
    const today = this.startOfDay(new Date());

    const rows = await this.prisma.feeInvoices.findMany({
      where: {
        ...context.invoiceWhere,
        balanceAmount: { gt: 0 },
      },
      select: { dueDate: true, balanceAmount: true },
    });

    const trendMap = new Map<
      string,
      {
        current: number;
        days1To30: number;
        days31To60: number;
        days61To90: number;
        days90Plus: number;
      }
    >();

    for (const row of rows) {
      const bucketKey = this.bucketBy(row.dueDate, query.timeGrain);
      const daysOverdue = this.daysBetween(today, this.startOfDay(row.dueDate));
      const agingBucket = this.resolveAgingBucket(daysOverdue);
      const amount = this.toNumber(row.balanceAmount);

      const current = trendMap.get(bucketKey) || {
        current: 0,
        days1To30: 0,
        days31To60: 0,
        days61To90: 0,
        days90Plus: 0,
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
    const today = this.startOfDay(new Date());

    const rows = await this.prisma.feeInvoices.findMany({
      where: {
        ...context.invoiceWhere,
        dueDate: { lt: today },
        balanceAmount: { gt: 0 },
      },
      orderBy: [{ dueDate: 'asc' }, { balanceAmount: 'desc' }],
      select: {
        id: true,
        invoiceNumber: true,
        studentId: true,
        dueDate: true,
        balanceAmount: true,
      },
    });

    const studentNameMap = await this.getStudentNameMap(
      [...new Set(rows.map((row) => row.studentId))],
      context.schoolId,
    );

    const normalized = rows
      .map((row) => {
        const daysOverdue = this.daysBetween(today, this.startOfDay(row.dueDate));
        const ageBucket = this.resolveAgingBucket(daysOverdue);
        const balanceAmount = this.toNumber(row.balanceAmount);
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
          severity: this.resolveSeverity(daysOverdue, balanceAmount),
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
      const bucketKey = this.bucketBy(row.issueDate, query.timeGrain);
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
    const totalCreditAdjustments = this.toMoney(
      adjustments
        .filter((row) => row.type === 'Credit')
        .reduce((sum, row) => sum + this.toNumber(row.amount), 0),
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
        .reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );

    const impact = {
      totalReversals: this.toMoney(totalReversals),
      totalCreditAdjustments,
      totalDebitAdjustments,
      totalWaivers,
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

    const [dayCloseRows, paymentsByMethod, paymentsByCashier] = await Promise.all([
      this.prisma.feeDayCloseSnapshots.findMany({
        where: context.dayCloseWhere,
        orderBy: { closeDate: 'desc' },
        take: query.limit || 20,
      }),
      this.prisma.feePayments.groupBy({
        by: ['method'],
        where: context.paymentWhere,
        _sum: { amount: true, reversedAmount: true },
        _count: { _all: true },
      }),
      this.prisma.feePayments.groupBy({
        by: ['receivedByUserId'],
        where: { ...context.paymentWhere, receivedByUserId: { not: null } },
        _sum: { amount: true, reversedAmount: true },
        _count: { _all: true },
      }),
    ]);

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
    const today = this.startOfDay(new Date());
    const overdueWhere = {
      ...context.invoiceWhere,
      dueDate: { lt: today },
      balanceAmount: { gt: 0 },
    };

    const [invoiceAgg, paymentsAgg, reversalsAgg, totalInvoices, overdueInvoices] =
      await Promise.all([
        this.prisma.feeInvoices.aggregate({
          where: context.invoiceWhere,
          _sum: { totalAmount: true, balanceAmount: true },
        }),
        this.prisma.feePayments.aggregate({
          where: context.paymentWhere,
          _sum: { amount: true },
        }),
        this.prisma.feePaymentReversals.aggregate({
          where: context.reversalWhere,
          _sum: { amount: true },
        }),
        this.prisma.feeInvoices.count({ where: context.invoiceWhere }),
        this.prisma.feeInvoices.count({ where: overdueWhere }),
      ]);

    const totalInvoiced = this.toNumber(invoiceAgg._sum.totalAmount || 0);
    const outstandingBalance = this.toNumber(invoiceAgg._sum.balanceAmount || 0);
    const totalCollectedGross = this.toNumber(paymentsAgg._sum.amount || 0);
    const totalReversed = this.toNumber(reversalsAgg._sum.amount || 0);
    const totalCollectedNet = this.toMoney(totalCollectedGross - totalReversed);
    const collectionRate =
      totalInvoiced > 0 ? this.toMoney((totalCollectedNet / totalInvoiced) * 100) : 0;
    const overdueRate =
      totalInvoices > 0 ? this.toMoney((overdueInvoices / totalInvoices) * 100) : 0;

    return {
      totalInvoiced: this.toMoney(totalInvoiced),
      totalCollectedGross: this.toMoney(totalCollectedGross),
      totalCollectedNet,
      outstandingBalance: this.toMoney(outstandingBalance),
      collectionRate,
      overdueRate,
    };
  }

  private async buildContext(
    query: QueryFinanceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<FinanceFilterContext> {
    const schoolId = this.resolveSchoolScope(user, currentSchoolId);
    const dateFrom = this.startOfDay(new Date(query.dateFrom));
    const dateTo = this.endOfDay(new Date(query.dateTo));

    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Invalid dateFrom/dateTo');
    }
    if (dateFrom > dateTo) {
      throw new BadRequestException('dateFrom must be before or equal to dateTo');
    }

    const diffDays = Math.ceil((dateTo.getTime() - dateFrom.getTime()) / (1000 * 60 * 60 * 24));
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

    const invoiceWhere: any = {
      schoolId,
      isVoided: false,
      issueDate: { gte: dateFrom, lte: dateTo },
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(structureIds ? { structureId: { in: structureIds } } : {}),
    };

    const paymentWhere: any = {
      schoolId,
      paymentDate: { gte: dateFrom, lte: dateTo },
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
      createdAt: { gte: dateFrom, lte: dateTo },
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
      effectiveDate: { gte: dateFrom, lte: dateTo },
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
      closeDate: { gte: this.startOfDay(dateFrom), lte: this.endOfDay(dateTo) },
      ...(query.cashierUserId ? { cashierUserId: query.cashierUserId } : {}),
    };

    return {
      schoolId,
      dateFrom,
      dateTo,
      invoiceWhere,
      paymentWhere,
      reversalWhere,
      adjustmentWhere,
      dayCloseWhere,
      filtersApplied: {
        currency: await resolveSchoolCurrency(this.prisma, schoolId),
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        academicYearId: query.academicYearId || null,
        gradeLevelId: query.gradeLevelId || null,
        classId: query.classId || null,
        feeType: query.feeType || null,
        severity: query.severity || null,
        ageBucket: query.ageBucket || null,
        cashierUserId: query.cashierUserId || null,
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

  private bucketBy(date: Date, grain: FinanceTrendTimeGrain = FinanceTrendTimeGrain.Day) {
    const d = this.startOfDay(date);
    if (grain === FinanceTrendTimeGrain.Month) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }
    if (grain === FinanceTrendTimeGrain.Week) {
      const weekStart = new Date(d);
      weekStart.setUTCDate(d.getUTCDate() - d.getUTCDay());
      return `${weekStart.getUTCFullYear()}-W${String(Math.ceil((weekStart.getUTCDate() + 6) / 7)).padStart(2, '0')}`;
    }
    return d.toISOString().slice(0, 10);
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
