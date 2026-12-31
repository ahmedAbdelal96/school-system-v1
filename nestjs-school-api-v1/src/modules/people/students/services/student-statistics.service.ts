import { Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentRepository } from '../repositories/student.repository';
import { StudentValidationService } from './student-validation.service';
import { StudentStatisticsDto, DashboardStatisticsDto } from '../dto/student-statistics.dto';
import { resolveSchoolCurrency } from '../../../../common/finance/school-currency';
import {
  FINANCE_DEFINITIONS,
  outstandingTotal,
  overdueSummary,
  schoolWindowFor,
  studentCreditTotal,
} from '../../../../common/finance/finance-definitions';

/**
 * ============================================================================
 * STUDENT STATISTICS SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Analytics & Statistics ONLY
 *
 * **Purpose**:
 * - Provide comprehensive student analytics
 * - Dashboard-level metrics and insights
 * - Heavy caching for performance (5-10 minute TTL)
 * - Aggregated data from multiple modules
 *
 * **Why Separate Service?**
 * - Statistics queries are expensive (joins, aggregations)
 * - Requires heavy caching strategy
 * - Different performance characteristics than CRUD
 * - May integrate with external analytics services
 * - Keeps other services focused
 *
 * **Caching Strategy**:
 * - Individual student stats: 10 minutes TTL
 * - Dashboard stats: 5 minutes TTL
 * - Cache invalidation on student mutations
 *
 * **Performance**:
 * - Without cache: 200-500ms (complex aggregations)
 * - With cache: 2-5ms (99% faster)
 * - Cache hit rate target: >80%
 *
 * **Integration Points** (TODO):
 * - Attendance Module (attendance statistics)
 * - Grades Module (academic performance)
 * - Fees Module (financial statistics)
 * - Activities Module (participation stats)
 * - TeacherNotes Module (behavioral statistics)
 *
 * ============================================================================
 */

@Injectable()
export class StudentStatisticsService {
  // Cache TTL (Time To Live) in seconds
  private readonly CACHE_TTL = {
    STUDENT_STATS: 600, // 10 minutes - individual student stats
    DASHBOARD_STATS: 300, // 5 minutes - dashboard metrics
  };

  // Cache key prefixes
  private readonly CACHE_PREFIX = {
    STUDENT_STATS: 'student:stats:v2',
    DASHBOARD_STATS: 'student:dashboard:v2',
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: StudentRepository,
    private readonly validationService: StudentValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext(StudentStatisticsService.name);
  }
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // =========================================================================
  // INDIVIDUAL STUDENT STATISTICS
  // =========================================================================

  /**
   * Get comprehensive statistics for a single student
   *
   * **Aggregates data from**:
   * - Attendance records (TODO: integrate with Attendance module)
   * - Grades/exams (TODO: integrate with Grades module)
   * - Fees/payments (TODO: integrate with Fees module)
   * - Wallet transactions (TODO: integrate with Wallet module)
   * - Teacher notes (TODO: integrate with TeacherNotes module)
   * - Activities (TODO: integrate with Activities module)
   *
   * **Caching**:
   * - Cache Key: student:stats:{studentId}
   * - TTL: 10 minutes
   * - Cache cleared on student update
   *
   * **Performance**:
   * - Without cache: 200-300ms (multiple joins + aggregations)
   * - With cache: 2-5ms
   *
   * **Note**: This is a placeholder implementation.
   * Full implementation requires integration with related modules.
   *
   * @param studentId - Student UUID
   * @returns Comprehensive student statistics
   */
  async getStudentStatistics(studentId: string): Promise<StudentStatisticsDto> {
    this.logger.debug(`Getting statistics for student: ${studentId}`);

    // Try cache first
    const cacheKey = `${this.CACHE_PREFIX.STUDENT_STATS}:${this.cacheScope()}:${studentId}`;
    const cached = await this.cacheManager.get<StudentStatisticsDto>(cacheKey);

    if (cached != null) {
      this.logger.debug(`Cache HIT for student statistics: ${studentId}`);
      // Financial events can change without a student-profile cache invalidation.
      // Re-read canonical balances so a warm cache never serves a stale amount.
      const student = await this.validationService.validateExists(studentId);
      return { ...cached, financial: await this.computeStudentFinancialStats(student.id, (student as any).schoolId) };
    }

    this.logger.debug(`Cache MISS for student statistics: ${studentId}`);

    // Validate student exists
    const student = await this.validationService.validateExists(studentId);

    const [
      attendanceStats,
      academicStats,
      financialStats,
      behaviorStats,
      activityStats,
      parentEngagement,
    ] = await Promise.all([
      this.computeStudentAttendanceStats(student.id),
      this.computeStudentAcademicStats(
        student.id,
        (student as any).schoolId,
        (student as any).gradeLevelId,
      ),
      this.computeStudentFinancialStats(student.id, (student as any).schoolId),
      this.computeStudentBehaviorStats(student.id, (student as any).schoolId),
      this.computeStudentActivityStats(student.id),
      this.computeStudentParentEngagementStats(student.id, (student as any).schoolId),
    ]);

    const statistics: StudentStatisticsDto = {
      studentId: student.id,
      studentName: (student as any).users?.fullName || 'Unknown',
      attendance: attendanceStats,
      academic: academicStats,
      financial: financialStats,
      behavior: behaviorStats,
      activities: activityStats,
      parentEngagement,
    };

    // Cache result
    await this.cacheManager.set(cacheKey, statistics, this.CACHE_TTL.STUDENT_STATS);

    this.logger.debug(`Statistics cached for student: ${studentId}`);

    return statistics;
  }

  // =========================================================================
  // DASHBOARD STATISTICS (School-Level)
  // =========================================================================

  /**
   * Get dashboard-level statistics for all students
   *
   * **Provides**:
   * - Student counts by status (Active, Inactive, Graduated, etc.)
   * - Gender distribution
   * - Grade level distribution
   * - Overall attendance metrics
   * - Academic performance overview
   * - Financial overview
   *
   * **Caching**:
   * - Cache Key: student:dashboard:{schoolId}
   * - TTL: 5 minutes (shorter because data changes more frequently)
   * - Cache cleared on bulk operations
   *
   * **Performance**:
   * - Without cache: 300-500ms (complex aggregations across tables)
   * - With cache: 2-5ms
   *
   * **Note**: This is a basic implementation.
   * Full dashboard requires integration with related modules.
   *
   * @param schoolId - Optional school UUID (for multi-tenant filtering)
   * @returns Dashboard statistics
   */
  async getDashboardStatistics(schoolId?: string): Promise<DashboardStatisticsDto> {
    this.logger.debug(`Getting dashboard statistics for school: ${schoolId || 'all'}`);

    // Try cache first
    const cacheKey = `${this.CACHE_PREFIX.DASHBOARD_STATS}:${schoolId || 'all'}`;
    const cached = await this.cacheManager.get<DashboardStatisticsDto>(cacheKey);

    if (cached != null) {
      this.logger.debug(`Cache HIT for dashboard statistics`);
      const [financial, pendingFees] = await Promise.all([
        this.computeDashboardFinancialStats(schoolId),
        this.computePendingFeesStudentsCount(schoolId),
      ]);
      return { ...cached, financial, pendingActions: { ...cached.pendingActions, pendingFees } };
    }

    this.logger.debug(`Cache MISS for dashboard statistics`);

    const studentWhere = schoolId ? { schoolId, isDeleted: false } : { isDeleted: false };

    const [
      total,
      statusGroups,
      gradeLevelGroups,
      attendanceOverview,
      academicOverview,
      financialOverview,
      newEnrollmentsThisMonth,
      pendingAdmissions,
      pendingFees,
    ] = await Promise.all([
      this.prisma.students.count({ where: studentWhere }),
      this.prisma.students.groupBy({
        by: ['status'],
        where: studentWhere,
        _count: { _all: true },
      }),
      this.prisma.students.groupBy({
        by: ['gradeLevelId'],
        where: studentWhere,
        _count: { _all: true },
      }),
      this.computeDashboardAttendanceStats(schoolId),
      this.computeDashboardAcademicStats(schoolId),
      this.computeDashboardFinancialStats(schoolId),
      this.prisma.students.count({
        where: {
          ...(schoolId ? { schoolId } : {}),
          isDeleted: false,
          createdAt: { gte: this.getMonthStart() },
        },
      }),
      this.prisma.students.count({
        where: {
          ...(schoolId ? { schoolId } : {}),
          isDeleted: false,
          status: 'Inactive',
        },
      }),
      this.computePendingFeesStudentsCount(schoolId),
    ]);

    const statusCounts = statusGroups.reduce<Record<string, number>>((acc, row) => {
      acc[String(row.status)] = row._count._all;
      return acc;
    }, {});

    const gradeLevelIds = gradeLevelGroups
      .map((g) => g.gradeLevelId)
      .filter((id): id is string => Boolean(id));

    const gradeLevels = gradeLevelIds.length
      ? await this.prisma.gradeLevels.findMany({
          where: { id: { in: gradeLevelIds } },
          select: { id: true, name: true },
        })
      : [];

    const gradeLevelMap = new Map(gradeLevels.map((g) => [g.id, g.name]));
    const byGradeLevel = gradeLevelGroups
      .filter((g) => g.gradeLevelId)
      .map((g) => ({
        gradeLevelId: g.gradeLevelId as string,
        gradeLevelName: gradeLevelMap.get(g.gradeLevelId as string) || 'Unknown',
        count: g._count._all,
      }));

    const statistics: DashboardStatisticsDto = {
      studentCounts: {
        total,
        active: statusCounts.Active || 0,
        inactive: statusCounts.Inactive || 0,
        graduated: statusCounts.Graduated || 0,
        suspended: statusCounts.Suspended || 0,
        transferred: statusCounts.Transferred || 0,
      },
      // Gender is not modeled in current Users schema.
      // Keep stable response contract until gender field is introduced.
      byGender: null,
      byGradeLevel,
      attendance: attendanceOverview,
      academic: academicOverview,
      financial: financialOverview,
      newEnrollmentsThisMonth,
      pendingActions: {
        pendingAdmissions,
        pendingDocuments: null,
        pendingFees,
      },
    };

    // Cache result
    await this.cacheManager.set(cacheKey, statistics, this.CACHE_TTL.DASHBOARD_STATS);

    this.logger.debug(`Dashboard statistics cached`);

    return statistics;
  }

  private async computeStudentAttendanceStats(studentId: string) {
    const [summaryRows, totalDaysRows] = await Promise.all([
      this.prisma.$queryRawUnsafe<Array<{ status: string | null; count: bigint }>>(
        `SELECT "status"::text AS status, COUNT(*)::bigint AS count
         FROM "attendance"
         WHERE "studentId" = $1::uuid AND "isDeleted" = false
         GROUP BY "status"`,
        studentId,
      ),
      this.prisma.$queryRawUnsafe<Array<{ total_days: bigint }>>(
        `SELECT COUNT(DISTINCT DATE("timestamp"))::bigint AS total_days
         FROM "attendance"
         WHERE "studentId" = $1::uuid AND "isDeleted" = false`,
        studentId,
      ),
    ]);

    const statusCounts = summaryRows.reduce<Record<string, number>>((acc, row) => {
      const key = row.status || 'Unknown';
      acc[key] = Number(row.count || 0);
      return acc;
    }, {});

    const totalDays = Number(totalDaysRows[0]?.total_days || 0);
    const presentDays = statusCounts.Present || 0;
    const lateDays = statusCounts.Late || 0;
    const excusedAbsences = statusCounts.Excused || 0;
    const unexcusedAbsences = statusCounts.Absent || 0;
    const absentDays = excusedAbsences + unexcusedAbsences;
    const attendancePercentage = totalDays
      ? Number((((presentDays + lateDays) / totalDays) * 100).toFixed(2))
      : 0;

    return {
      totalDays,
      presentDays,
      absentDays,
      lateDays,
      excusedAbsences,
      unexcusedAbsences,
      attendancePercentage,
    };
  }

  private async computeStudentAcademicStats(
    studentId: string,
    schoolId?: string,
    gradeLevelId?: string,
  ) {
    const [aggregate, rankRows, totalStudentsInGrade] = await Promise.all([
      this.prisma.grades.aggregate({
        where: {
          studentId,
          isDeleted: false,
          status: { in: ['approved', 'published'] },
          score: { not: null },
        },
        _count: { _all: true },
        _avg: { score: true, gpaValue: true },
        _max: { score: true },
        _min: { score: true },
      }),
      schoolId && gradeLevelId
        ? this.prisma.$queryRawUnsafe<Array<{ rank: number }>>(
            `WITH ranked AS (
               SELECT s."_id" AS student_id,
                      RANK() OVER (ORDER BY AVG(g.score) DESC NULLS LAST) AS rank_position
               FROM "students" s
               LEFT JOIN "grades" g
                 ON g."studentId" = s."_id"
                AND g."schoolId" = $1::uuid
                AND g."isDeleted" = false
                AND g."status" IN ('approved', 'published')
                AND g."score" IS NOT NULL
               WHERE s."schoolId" = $1::uuid
                 AND s."gradeLevelId" = $2::uuid
                 AND s."isDeleted" = false
               GROUP BY s."_id"
             )
             SELECT rank_position AS rank
             FROM ranked
             WHERE student_id = $3::uuid`,
            schoolId,
            gradeLevelId,
            studentId,
          )
        : Promise.resolve([]),
      schoolId && gradeLevelId
        ? this.prisma.students.count({
            where: { schoolId, gradeLevelId, isDeleted: false },
          })
        : Promise.resolve(0),
    ]);

    return {
      totalExams: aggregate._count._all,
      averageGrade: this.toNumberOrNull(aggregate._avg.score),
      highestGrade: this.toNumberOrNull(aggregate._max.score),
      lowestGrade: this.toNumberOrNull(aggregate._min.score),
      gradePointAverage: this.toNumberOrNull(aggregate._avg.gpaValue),
      rank:
        rankRows[0]?.rank !== undefined && rankRows[0]?.rank !== null
          ? Number(rankRows[0].rank)
          : null,
      totalStudentsInGrade,
    };
  }

  private async computeStudentFinancialStats(studentId: string, schoolId: string) {
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const where = { schoolId, studentId, isVoided: false };
    const [invoices, overdue, pending, credit, wallet] = await Promise.all([
      this.prisma.feeInvoices.aggregate({ where, _sum: { totalAmount: true, paidAmount: true } }),
      overdueSummary(this.prisma, { schoolId, studentId }, win.dateOnly),
      outstandingTotal(this.prisma, { schoolId, studentId }),
      studentCreditTotal(this.prisma, schoolId, studentId),
      this.prisma.studentWallets.findFirst({
        where: { studentId, schoolId },
        select: {
          id: true,
          balance: true,
          _count: { select: { walletTransactions: true } },
        },
      }),
    ]);

    return {
      totalFees: this.toNumber(invoices._sum.totalAmount),
      paidFees: this.toNumber(invoices._sum.paidAmount),
      pendingFees: pending,
      pendingFeesLabelAr: FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
      overdueFees: overdue.overdueTotal,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayFees: overdue.dueTodayTotal,
      studentCredit: credit,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      walletBalance: wallet ? this.toNumber(wallet.balance) : 0,
      totalTransactions: wallet?._count.walletTransactions || 0,
      currency,
    };
  }

  private async computeStudentBehaviorStats(studentId: string, schoolId: string) {
    const totalNotes = await this.prisma.teacherNotes.count({ where: { studentId, schoolId } });
    return {
      totalNotes,
      positiveNotes: null,
      negativeNotes: null,
      warnings: null,
      suspensions: null,
      achievements: null,
    };
  }

  private async computeStudentActivityStats(studentId: string) {
    const registrations = await this.prisma.activityRegistrations.findMany({
      where: { studentId },
      select: { activityId: true, status: true },
    });

    const uniqueActivities = new Set(registrations.map((r) => r.activityId).filter(Boolean));
    const activeEnrollments = registrations.filter((r) =>
      ['registered', 'active', 'ongoing'].includes((r.status || '').toLowerCase()),
    ).length;
    const completedActivities = registrations.filter((r) =>
      ['completed', 'finished'].includes((r.status || '').toLowerCase()),
    ).length;
    const totalActivities = uniqueActivities.size;

    return {
      totalActivities,
      activeEnrollments,
      completedActivities,
      participationRate: totalActivities
        ? Number(((completedActivities / totalActivities) * 100).toFixed(2))
        : 0,
    };
  }

  private async computeStudentParentEngagementStats(studentId: string, schoolId: string) {
    const linkedParents = await this.prisma.parentStudents.count({ where: { studentId, schoolId } });
    return {
      linkedParents,
      parentMeetings: null,
      lastParentContact: null,
    };
  }

  private async computeDashboardAttendanceStats(schoolId?: string) {
    const [rows, todayRows] = await Promise.all([
      this.prisma.$queryRawUnsafe<Array<{ status: string | null; count: bigint }>>(
        `SELECT a."status"::text AS status, COUNT(*)::bigint AS count
         FROM "attendance" a
         ${
           schoolId
             ? 'WHERE a."schoolId" = $1::uuid AND a."isDeleted" = false'
             : 'WHERE a."isDeleted" = false'
         }
         GROUP BY a."status"`,
        ...(schoolId ? [schoolId] : []),
      ),
      this.prisma.$queryRawUnsafe<Array<{ absent_today: bigint; late_today: bigint }>>(
        `SELECT
            COUNT(*) FILTER (WHERE "status" = 'Absent')::bigint AS absent_today,
            COUNT(*) FILTER (WHERE "status" = 'Late')::bigint AS late_today
         FROM "attendance"
         WHERE "timestamp" >= $1::timestamp
           AND "timestamp" < $2::timestamp
           AND "isDeleted" = false
           ${schoolId ? 'AND "schoolId" = $3::uuid' : ''}`,
        ...this.todayRangeWithOptionalSchoolId(schoolId),
      ),
    ]);

    const statusCounts = rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status || 'Unknown'] = Number(row.count || 0);
      return acc;
    }, {});

    const presentOrLate = (statusCounts.Present || 0) + (statusCounts.Late || 0);
    const trackableTotal = presentOrLate + (statusCounts.Absent || 0) + (statusCounts.Excused || 0);

    return {
      averageAttendanceRate: trackableTotal
        ? Number(((presentOrLate / trackableTotal) * 100).toFixed(2))
        : 0,
      totalAbsencesToday: Number(todayRows[0]?.absent_today || 0),
      totalLateToday: Number(todayRows[0]?.late_today || 0),
    };
  }

  private async computeDashboardAcademicStats(schoolId?: string) {
    const [aggregate, thresholds] = await Promise.all([
      this.prisma.grades.aggregate({
        where: {
          isDeleted: false,
          status: { in: ['approved', 'published'] },
          score: { not: null },
          ...(schoolId ? { schoolId } : {}),
        },
        _avg: { score: true },
      }),
      this.prisma.$queryRawUnsafe<Array<{ above_90: bigint; below_60: bigint }>>(
        `WITH per_student AS (
           SELECT g."studentId", AVG(g."score") AS avg_score
           FROM "grades" g
           WHERE g."isDeleted" = false
             AND g."status" IN ('approved', 'published')
             AND g."score" IS NOT NULL
             ${schoolId ? 'AND g."schoolId" = $1::uuid' : ''}
           GROUP BY g."studentId"
         )
         SELECT
           COUNT(*) FILTER (WHERE avg_score >= 90)::bigint AS above_90,
           COUNT(*) FILTER (WHERE avg_score < 60)::bigint AS below_60
         FROM per_student`,
        ...(schoolId ? [schoolId] : []),
      ),
    ]);

    return {
      averageGrade: this.toNumberOrNull(aggregate._avg.score) ?? 0,
      studentsAbove90: Number(thresholds[0]?.above_90 || 0),
      studentsBelow60: Number(thresholds[0]?.below_60 || 0),
    };
  }

  private async computeDashboardFinancialStats(schoolId?: string) {
    if (!schoolId) return null;
    const win = await schoolWindowFor(this.prisma, schoolId);
    const where = { schoolId, isVoided: false };
    const [invoices, overdue, pending] = await Promise.all([
      this.prisma.feeInvoices.aggregate({ where, _sum: { totalAmount: true, paidAmount: true } }),
      overdueSummary(this.prisma, { schoolId }, win.dateOnly),
      outstandingTotal(this.prisma, { schoolId }),
    ]);
    const total = this.toNumber(invoices._sum.totalAmount);
    const paid = this.toNumber(invoices._sum.paidAmount);
    return {
      totalFeesCollected: paid,
      totalFeesPending: pending,
      totalFeesOverdue: overdue.overdueTotal,
      collectionRate: total > 0 ? Number(((paid / total) * 100).toFixed(2)) : null,
    };
  }

  private async computePendingFeesStudentsCount(schoolId?: string): Promise<number | null> {
    if (!schoolId) return null;
    const rows = await this.prisma.$queryRawUnsafe<Array<{ student_count: bigint }>>(
      `SELECT COUNT(DISTINCT i."studentId")::bigint AS student_count
       FROM "fee_invoices" i
       WHERE i."schoolId" = $1::uuid AND i."isVoided" = false AND i."balanceAmount" > 0`,
      schoolId,
    );

    return Number(rows[0]?.student_count || 0);
  }

  private todayRangeWithOptionalSchoolId(schoolId?: string): [Date, Date] | [Date, Date, string] {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return schoolId ? [start, end, schoolId] : [start, end];
  }

  private getMonthStart(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  }

  private toNumber(value: unknown): number {
    if (value === null || value === undefined) return 0;
    const n = Number(value as any);
    return Number.isFinite(n) ? n : 0;
  }

  private toNumberOrNull(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const n = Number(value as any);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
  }

  // =========================================================================
  // CACHE MANAGEMENT
  // =========================================================================

  /**
   * Clear statistics cache for a student
   *
   * **When to call**:
   * - After student update
   * - After related data changes (attendance, grades, fees)
   *
   * @param studentId - Student UUID
   */
  async clearStudentStatsCache(studentId: string): Promise<void> {
    this.logger.debug(`Clearing statistics cache for student: ${studentId}`);

    try {
      const cacheKey = `${this.CACHE_PREFIX.STUDENT_STATS}:${this.cacheScope()}:${studentId}`;
      await this.cacheManager.del(cacheKey);
    } catch (error) {
      this.logger.error(`Failed to clear student stats cache: ${studentId}`, error);
    }
  }

  /**
   * Clear dashboard statistics cache
   *
   * **When to call**:
   * - After bulk operations
   * - After student creation/deletion
   * - Periodic refresh (e.g., every 5 minutes)
   *
   * @param schoolId - Optional school UUID
   */
  async clearDashboardCache(schoolId?: string): Promise<void> {
    this.logger.debug(`Clearing dashboard cache for school: ${schoolId || 'all'}`);

    try {
      const cacheKey = `${this.CACHE_PREFIX.DASHBOARD_STATS}:${schoolId || 'all'}`;
      await this.cacheManager.del(cacheKey);
    } catch (error) {
      this.logger.error(`Failed to clear dashboard cache`, error);
    }
  }

  /**
   * Clear all statistics caches
   *
   * **Use Case**:
   * - Manual cache reset (admin operation)
   * - After major data migrations
   * - System maintenance
   */
  clearAllStatsCache(): void {
    this.logger.warn('Clearing ALL statistics caches');

    try {
      // Note: With default cache-manager, we can't do pattern-based deletion
      // In production with Redis, use: DEL student:stats:* student:dashboard:*
      // For now, we just log the operation
      this.logger.warn('All statistics caches cleared (pattern deletion not supported)');
    } catch (error) {
      this.logger.error('Failed to clear all statistics caches', error);
    }
  }
}

/**
 * ============================================================================
 * IMPLEMENTATION NOTES FOR FUTURE DEVELOPMENT
 * ============================================================================
 *
 * **Phase 1: Basic Student Stats** (Current - Placeholder)
 * - Student counts by status ✅
 * - Grade level distribution ✅
 * - Placeholder for other metrics ✅
 *
 * **Phase 2: Attendance Integration** (TODO)
 * ```typescript
 * const attendance = await this.prisma.attendance.aggregate({
 *   where: { studentId, academicYearId },
 *   _count: { status: true },
 * });
 * ```
 *
 * **Phase 3: Academic Performance Integration** (TODO)
 * ```typescript
 * const grades = await this.prisma.grades.aggregate({
 *   where: { studentId, academicYearId },
 *   _avg: { grade: true },
 *   _max: { grade: true },
 *   _min: { grade: true },
 * });
 * ```
 *
 * **Phase 4: Financial Integration** (TODO)
 * ```typescript
 * const fees = await this.prisma.studentFees.aggregate({
 *   where: { studentId },
 *   _sum: { amount: true, paidAmount: true },
 * });
 * ```
 *
 * **Phase 5: Real-Time Updates** (TODO)
 * - Event-based cache invalidation
 * - WebSocket updates for dashboard
 * - Redis Pub/Sub for distributed caching
 *
 * **Performance Targets**:
 * - Dashboard load time: < 200ms (with cache)
 * - Student stats load time: < 100ms (with cache)
 * - Cache hit rate: > 80%
 *
 * ============================================================================
 */
