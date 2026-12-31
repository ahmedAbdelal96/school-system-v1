import { Injectable, Inject, NotFoundException, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { UserQueryService } from '../users/services/user-query.service';
import { Prisma, RoleType, StudentStatus } from '@prisma/client';
import {
  DashboardSummaryDto,
  ExecutiveDashboardDto,
  ExecutiveRiskAlertDto,
} from './dto/dashboard-summary.dto';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import { AcademicContextService } from '../../academics/academic-years/services/academic-context.service';
import { pendingPlacementWhere } from '../../people/students/placement/pending-placement-where';
import { attendanceRate } from './attendance-rate';
import { financePercentage } from './finance-percentage';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  obligationsSql,
  outstandingTotal,
  overdueAging,
  overdueSummary,
  schoolWindowFor,
  studentCreditTotal,
} from '../../../common/finance/finance-definitions';

export interface OmniboxSearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  category: 'students' | 'teachers' | 'parents' | 'classes' | 'invoices';
}

export interface OmniboxResponse {
  students: OmniboxSearchResultItem[];
  teachers: OmniboxSearchResultItem[];
  parents: OmniboxSearchResultItem[];
  classes: OmniboxSearchResultItem[];
  invoices: OmniboxSearchResultItem[];
}

@Injectable()
export class DashboardService {
  private readonly CACHE_TTL = 180; // 3 minutes TTL in seconds
  private readonly CACHE_PREFIX = 'dashboard:executive:v2';

  constructor(
    private readonly userQueryService: UserQueryService,
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  /**
   * Get basic dashboard summary statistics
   */
  async getSummary(user: AuthUserContext): Promise<DashboardSummaryDto> {
    const schoolId = user.schoolId ?? undefined;

    const [totalStudents, totalTeachers] = await Promise.all([
      this.userQueryService.countByRole(RoleType.Student, schoolId),
      this.userQueryService.countByRole(RoleType.Teacher, schoolId),
    ]);

    return {
      totalStudents,
      totalTeachers,
    };
  }

  /**
   * Executive Decision-Making Cockpit for School Owner & Principal
   * Real-time parallel multi-domain aggregation across Academics, Attendance, Finance, and Operations
   */
  async getExecutiveDashboard(user: AuthUserContext): Promise<ExecutiveDashboardDto> {
    let schoolId = user.schoolId;

    // If super-admin without explicit school context, find the first active school
    if (!schoolId) {
      const firstSchool = await this.prisma.schools.findFirst({
        where: { isDeleted: false },
        select: { id: true },
      });
      if (!firstSchool) {
        throw new NotFoundException('No active school found for executive dashboard');
      }
      schoolId = firstSchool.id;
    }

    const currentAcademicYearId = this.academicContext
      ? ((await this.academicContext.getCurrentYear(schoolId))?.id ?? null)
      : undefined;
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${currentAcademicYearId || 'no-current-year'}`;
    try {
      const cached = await this.cacheManager.get<ExecutiveDashboardDto>(cacheKey);
      if (cached) {
        return this.applyRoleMasking(cached, user);
      }
    } catch {
      // Cache lookup fallback
    }

    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const currentEnrollmentWhere = currentAcademicYearId
      ? {
          studentAcademicYears: {
            some: {
              academicYearId: currentAcademicYearId,
              status: {
                in: [StudentStatus.Active, StudentStatus.Inactive, StudentStatus.Suspended],
              },
            },
          },
        }
      : currentAcademicYearId === null
        ? { id: { in: [] } }
        : {};
    // Parallel multi-domain aggregation
    const [
      school,
      activeAcademicYear,
      studentCounts,
      todayAttendanceRows,
      academicAggregate,
      gradeLevelPerformance,
      financeAggregate,
      classCount,
      teacherCount,
      upcomingEvents,
    ] = await Promise.all([
      // 1. School Header & Identity
      this.prisma.schools.findUnique({
        where: { id: schoolId },
        select: { id: true, name: true, nameAr: true },
      }),

      // 2. Active Academic Year & Term
      this.academicContext
        ? this.academicContext
            .getOperationalContext(schoolId)
            .then(({ currentAcademicYear, currentTerm }) =>
              currentAcademicYear
                ? { ...currentAcademicYear, academicTerms: currentTerm ? [currentTerm] : [] }
                : null,
            )
        : this.prisma.academicYears.findFirst({
            where: { schoolId, status: 'active', deletedAt: null },
            include: {
              academicTerms: {
                where: { isDeleted: false, status: 'active' },
                orderBy: { startDate: 'asc' },
              },
            },
          }),

      // 3. Student Enrollment Counts
      Promise.all([
        this.prisma.students.count({
          where: { schoolId, isDeleted: false, status: 'Active', ...currentEnrollmentWhere },
        }),
        this.prisma.students.count({
          where: { schoolId, isDeleted: false, createdAt: { gte: startOfMonth } },
        }),
        currentAcademicYearId
          ? this.prisma.studentAcademicYears.count({
              where: pendingPlacementWhere(schoolId, currentAcademicYearId),
            })
          : Promise.resolve(null),
        this.prisma.students.count({
          where: { schoolId, isDeleted: false, status: { not: 'Active' } },
        }),
      ]),

      // 4. Today's Attendance Aggregations
      this.prisma.$queryRawUnsafe<Array<{ status: string | null; count: bigint }>>(
        `SELECT a."status"::text AS status, COUNT(*)::bigint AS count
         FROM "attendance" a
         WHERE a."schoolId" = $1::uuid
           AND a."timestamp" >= $2::timestamp
           AND a."timestamp" < $3::timestamp
           AND a."isDeleted" = false
         GROUP BY a."status"`,
        schoolId,
        today,
        tomorrow,
      ),

      // 5. Academic Performance Aggregates
      this.prisma.$queryRawUnsafe<Array<{
        avg_percent: number | string | null; total: bigint; passing: bigint;
        above90: bigint; below60: bigint; from80: bigint; from65: bigint; below65: bigint;
      }>>(
        `SELECT AVG(pct) AS avg_percent, COUNT(*)::bigint AS total,
                COUNT(*) FILTER (WHERE pct >= 50)::bigint AS passing,
                COUNT(*) FILTER (WHERE pct >= 90)::bigint AS above90,
                COUNT(*) FILTER (WHERE pct < 60)::bigint AS below60,
                COUNT(*) FILTER (WHERE pct >= 80 AND pct < 90)::bigint AS from80,
                COUNT(*) FILTER (WHERE pct >= 65 AND pct < 80)::bigint AS from65,
                COUNT(*) FILTER (WHERE pct < 65)::bigint AS below65
         FROM (SELECT 100 * g."score" / g."maxScore" AS pct
               FROM "grades" g
               WHERE g."schoolId" = $1::uuid AND g."isDeleted" = false
                 AND g."score" IS NOT NULL AND g."maxScore" > 0) normalized_grades`,
        schoolId,
      ),

      // 6. Grade Level Academic Averages
      this.prisma.$queryRawUnsafe<
        Array<{ grade_id: string; grade_name: string; avg_score: number; student_count: bigint }>
      >(
        `SELECT gl."_id"::text AS grade_id, gl."name" AS grade_name,
                AVG(100 * g."score" / NULLIF(g."maxScore", 0))::numeric(8,2) AS avg_score,
                COUNT(DISTINCT s."_id")::bigint AS student_count
         FROM "gradeLevels" gl
         LEFT JOIN "students" s ON s."gradeLevelId" = gl."_id" AND s."schoolId" = $1::uuid AND s."isDeleted" = false
         LEFT JOIN "grades" g ON g."studentId" = s."_id" AND g."schoolId" = $1::uuid AND g."isDeleted" = false AND g."score" IS NOT NULL AND g."maxScore" > 0
         WHERE gl."schoolId" = $1::uuid
         GROUP BY gl."_id", gl."name"
         HAVING COUNT(g."score") > 0
         ORDER BY avg_score DESC`,
        schoolId,
      ),

      // 7. Financial & Invoicing Aggregate
      this.computeFinancialIntelligence(schoolId),

      // 8. Operational Telematics
      this.prisma.classes.count({ where: { schoolId, isDeleted: false } }),
      this.prisma.teachers.count({ where: { schoolId, isDeleted: false } }),

      // 9. Upcoming Calendar Events
      this.prisma.academicCalendar.findMany({
        where: {
          schoolId,
          startDate: { gte: today },
        },
        orderBy: { startDate: 'asc' },
        take: 5,
        select: {
          id: true,
          title: true,
          titleAr: true,
          eventType: true,
          startDate: true,
        },
      }),
    ]);

    // Format School & Term Header
    const currentTerm =
      activeAcademicYear?.academicTerms?.find(
        (t) => new Date(t.startDate) <= today && new Date(t.endDate) >= today,
      ) || activeAcademicYear?.academicTerms?.[0];

    // Attendance KPI Synthesis
    const attMap = todayAttendanceRows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status || 'Unknown'] = Number(row.count || 0);
      return acc;
    }, {});

    const presentCount = (attMap.Present || 0) + (attMap.Late || 0);
    const totalMarkedToday = presentCount + (attMap.Absent || 0) + (attMap.Excused || 0);
    const todayAttendanceRate = attendanceRate(presentCount, totalMarkedToday);

    // Academic KPI Synthesis
    const gradeTotals = academicAggregate[0];
    const totalGradesCount = Number(gradeTotals?.total || 0);
    const avgScore = gradeTotals?.avg_percent == null
      ? null
      : Number(Number(gradeTotals.avg_percent).toFixed(1));
    const passingCount = Number(gradeTotals?.passing || 0);
    const passingRate =
      totalGradesCount > 0 ? Number(((passingCount / totalGradesCount) * 100).toFixed(1)) : null;

    const studentsAbove90 = Number(gradeTotals?.above90 || 0);
    const studentsBelow60 = Number(gradeTotals?.below60 || 0);
    const students80To89 = Number(gradeTotals?.from80 || 0);
    const students65To79 = Number(gradeTotals?.from65 || 0);
    const resultsBelow65 = Number(gradeTotals?.below65 || 0);

    // Student KPI values
    const [totalActiveStudents, newAdmissionsMonth, pendingPlacements, totalInactiveStudents] =
      studentCounts;

    // Operational KPI Synthesis
    const totalClasses = classCount;
    const averageClassSize =
      totalClasses > 0 ? Math.round(totalActiveStudents / totalClasses) : null;
    const totalTeachersCount = teacherCount;
    const studentTeacherRatio =
      totalTeachersCount > 0 ? Math.round(totalActiveStudents / totalTeachersCount) : null;

    // Synthesize Risk Center Alerts
    const riskAlerts = this.synthesizeExecutiveRiskAlerts({
      financeAggregate,
      todayAttendanceRate,
      studentsBelow60,
      pendingPlacements,
    });

    const result: ExecutiveDashboardDto = {
      schoolHeader: {
        schoolId,
        schoolName: school?.name || 'Smart School',
        schoolNameAr: school?.nameAr || school?.name,
        academicYearName: activeAcademicYear?.name || 'Current Academic Year',
        academicYearNameAr: activeAcademicYear?.nameAr || activeAcademicYear?.name,
        termName: currentTerm?.name || 'Active Term',
        termNameAr: currentTerm?.nameAr || currentTerm?.name,
        currentDateIso: new Date().toISOString(),
        criticalAlertsCount: riskAlerts.length,
      },
      kpis: {
        students: {
          totalActive: totalActiveStudents,
          newAdmissionsThisMonth: newAdmissionsMonth,
          pendingPlacement: pendingPlacements,
          totalInactive: totalInactiveStudents,
        },
        attendance: {
          todayAttendanceRate,
          absencesToday: attMap.Absent || 0,
          lateToday: attMap.Late || 0,
          truancyAlertsCount: todayAttendanceRate !== null && todayAttendanceRate < 85 ? 1 : 0,
        },
        academic: {
          averageGrade: avgScore,
          passingRate,
          studentsAbove90,
          studentsBelow60,
        },
        finance: {
          totalBilled: financeAggregate.totalBilled,
          totalCollected: financeAggregate.totalCollected,
          outstandingBalance: financeAggregate.outstandingBalance,
          collectionRate: financeAggregate.collectionRate,
          overdueFees: financeAggregate.overdueFees,
          currency: financeAggregate.currency,
          isMasked: false,
        },
      },
      financialIntelligence: {
        billedVsCollectedMonthly: financeAggregate.billedVsCollectedMonthly,
        overdueAging: financeAggregate.overdueAging,
        dayCloseStatus: financeAggregate.dayCloseStatus,
      },
      academicIntelligence: {
        byGradeLevel: gradeLevelPerformance.map((g) => ({
          gradeLevelId: g.grade_id,
          gradeLevelName: g.grade_name,
          averageScore: Number(g.avg_score || 0),
          studentCount: Number(g.student_count || 0),
        })),
        gradeDistribution: {
          excellent: studentsAbove90,
          veryGood: students80To89,
          good: students65To79,
          needsSupport: resultsBelow65,
        },
      },
      operationalTelemetry: {
        totalClasses,
        averageClassSize,
        totalTeachers: totalTeachersCount,
        studentTeacherRatio,
        upcomingCalendarEvents: upcomingEvents.map((e) => ({
          id: e.id,
          title: e.title,
          titleAr: e.titleAr || e.title,
          eventType: String(e.eventType),
          startDate: e.startDate.toISOString().split('T')[0],
        })),
      },
      riskCenterAlerts: riskAlerts,
    };

    // Cache computed result
    try {
      await this.cacheManager.set(cacheKey, result, this.CACHE_TTL);
    } catch {
      // ignore cache failure
    }

    return this.applyRoleMasking(result, user);
  }

  /**
   * Universal Omnibox Search (Ctrl+K)
   * High-speed parallel multi-tenant lookup across core school entities
   */
  async searchOmnibox(rawQuery: string, user: AuthUserContext): Promise<OmniboxResponse> {
    const query = (rawQuery ?? '').trim();
    if (query.length < 2 || !user.schoolId) {
      return {
        students: [],
        teachers: [],
        parents: [],
        classes: [],
        invoices: [],
      };
    }

    const schoolId = user.schoolId;
    const roles = (user.roles || []).map((role) => role.toUpperCase());
    const companyOperator = roles.some((role) => ['SUPERADMIN', 'ITSUPPORT'].includes(role)) && !user.permissionsAreExplicit;
    const can = (permission: string) => companyOperator || (user.permissions || []).includes(permission);

    const [studentsRaw, teachersRaw, parentsRaw, classesRaw, invoicesRaw] = await Promise.all([
      // 1. Students Search
      can('VIEW_STUDENTS') ? this.prisma.students.findMany({
        where: {
          schoolId,
          isDeleted: false,
          OR: [
            { studentCode: { contains: query, mode: 'insensitive' } },
            { users: { fullName: { contains: query, mode: 'insensitive' } } },
            { users: { nameAr: { contains: query, mode: 'insensitive' } } },
            { nationalId: { contains: query, mode: 'insensitive' } },
            { admissionNumber: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: 5,
        include: {
          users: { select: { fullName: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
          gradeLevels: { select: { name: true, nameAr: true } },
        },
      }) : Promise.resolve([]),

      // 2. Teachers Search
      can('VIEW_TEACHERS') ? this.prisma.teachers.findMany({
        where: {
          schoolId,
          isDeleted: false,
          OR: [
            { users: { fullName: { contains: query, mode: 'insensitive' } } },
            { users: { nameAr: { contains: query, mode: 'insensitive' } } },
            { users: { phone: { contains: query, mode: 'insensitive' } } },
            { users: { email: { contains: query, mode: 'insensitive' } } },
          ],
        },
        take: 5,
        include: {
          users: { select: { fullName: true, nameAr: true, email: true, phone: true } },
        },
      }) : Promise.resolve([]),

      // 3. Parents Search (front desk and finance need parent contact too)
      (companyOperator ||
        roles.some((role) => ['ADMIN', 'MANAGER', 'RECEPTIONIST', 'ACCOUNTANT'].includes(role)) ||
        can('VIEW_PARENTS')) ? this.prisma.parents.findMany({
        where: {
          schoolId,
          isDeleted: false,
          OR: [
            { users: { fullName: { contains: query, mode: 'insensitive' } } },
            { users: { nameAr: { contains: query, mode: 'insensitive' } } },
            { users: { phone: { contains: query, mode: 'insensitive' } } },
            { users: { email: { contains: query, mode: 'insensitive' } } },
          ],
        },
        take: 5,
        include: {
          users: { select: { fullName: true, nameAr: true, email: true, phone: true } },
        },
      }) : Promise.resolve([]),

      // 4. Classes Search
      can('VIEW_CLASSES') ? this.prisma.classes.findMany({
        where: {
          schoolId,
          isDeleted: false,
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { nameAr: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: 5,
        include: {
          gradeLevels: { select: { name: true, nameAr: true } },
        },
      }) : Promise.resolve([]),

      // 5. Fee Invoices Search
      can('finance:reports:read') ? this.prisma.feeInvoices.findMany({
        where: {
          schoolId,
          isVoided: false,
          OR: [
            { invoiceNumber: { contains: query, mode: 'insensitive' } },
            { title: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: 5,
        select: {
          id: true,
          invoiceNumber: true,
          title: true,
          totalAmount: true,
          status: true,
          studentId: true,
        },
      }) : Promise.resolve([]),
    ]);

    return {
      students: studentsRaw.map((s) => ({
        id: s.id,
        title: s.users?.fullName || 'Unknown Student',
        subtitle: [s.studentCode, s.gradeLevels?.name, s.classes?.name].filter(Boolean).join(' • '),
        url: `/admin/students/${s.id}`,
        category: 'students' as const,
      })),
      teachers: teachersRaw.map((t) => ({
        id: t.id,
        title: t.users?.fullName || 'Unknown Teacher',
        subtitle: t.users?.phone || t.users?.email || 'Teacher',
        url: `/admin/teachers/${t.id}`,
        category: 'teachers' as const,
      })),
      parents: parentsRaw.map((p) => ({
        id: p.id,
        title: p.users?.fullName || 'Unknown Parent',
        subtitle: p.users?.phone || p.users?.email || 'Parent / Guardian',
        url: `/admin/parents/${p.id}`,
        category: 'parents' as const,
      })),
      classes: classesRaw.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: c.gradeLevels?.name || 'Class Section',
        url: `/admin/classes/${c.id}`,
        category: 'classes' as const,
      })),
      invoices: invoicesRaw.map((inv) => ({
        id: inv.id,
        title: `#${inv.invoiceNumber} - ${inv.title}`,
        subtitle: inv.status,
        url: `/admin/fees-finance?search=${encodeURIComponent(inv.invoiceNumber)}`,
        category: 'invoices' as const,
      })),
    };
  }

  // =========================================================================
  // FINANCIAL INTELLIGENCE COMPUTATIONS
  // =========================================================================

  private async computeFinancialIntelligence(schoolId: string) {
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const win = await schoolWindowFor(this.prisma, schoolId);
    const epoch = new Date('2000-01-01T00:00:00.000Z');
    const [billedAgg, collectedAll, outstanding, overdue, aging, credit, monthly] =
      await Promise.all([
        this.prisma.feeInvoices.aggregate({
          where: { schoolId, isVoided: false },
          _sum: { totalAmount: true },
        }),
        collectedInPeriod(this.prisma, schoolId, epoch, win.endUtc),
        outstandingTotal(this.prisma, { schoolId }),
        overdueSummary(this.prisma, { schoolId }, win.dateOnly),
        overdueAging(this.prisma, { schoolId }, win.dateOnly),
        studentCreditTotal(this.prisma, schoolId),
        this.prisma.$queryRaw(Prisma.sql`
          WITH months AS (
            SELECT generate_series(
              date_trunc('month', (${win.dateOnly}::date - INTERVAL '5 months')),
              date_trunc('month', ${win.dateOnly}::date),
              INTERVAL '1 month')::date AS month_start
          )
          SELECT m.month_start,
            COALESCE((SELECT SUM(fi."totalAmount") FROM "fee_invoices" fi
              WHERE fi."schoolId" = ${schoolId}::uuid AND fi."isVoided" = false
                AND fi."issueDate" >= m.month_start
                AND fi."issueDate" < (m.month_start + INTERVAL '1 month')), 0) AS billed,
            COALESCE((SELECT SUM(p.amount) FROM "fee_payments" p
              WHERE p."schoolId" = ${schoolId}::uuid
                AND (p."paymentDate" AT TIME ZONE ${win.timeZone})::date >= m.month_start
                AND (p."paymentDate" AT TIME ZONE ${win.timeZone})::date < (m.month_start + INTERVAL '1 month')), 0)
            - COALESCE((SELECT SUM(r.amount) FROM "fee_payment_reversals" r
              WHERE r."schoolId" = ${schoolId}::uuid
                AND (r."createdAt" AT TIME ZONE ${win.timeZone})::date >= m.month_start
                AND (r."createdAt" AT TIME ZONE ${win.timeZone})::date < (m.month_start + INTERVAL '1 month')), 0)
              AS collected
          FROM months m ORDER BY m.month_start ASC`),
      ]);
    const totalBilled = Number(billedAgg._sum.totalAmount || 0);
    const totalCollected = collectedAll.net;
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const billedVsCollectedMonthly = (monthly as any[]).map((t) => ({
      month: monthNames[new Date(t.month_start).getUTCMonth()],
      billed: Number(t.billed || 0),
      collected: Number(t.collected || 0),
      collectionRate: financePercentage(t.collected, t.billed),
    }));
    return {
      totalBilled,
      totalBilledLabelAr: 'إجمالي المفوتر (كل الفواتير غير الملغاة بعد التسويات)',
      totalCollected,
      totalCollectedLabelAr: 'صافي التحصيل الكلي (الدفعات ناقص الإعكاسات بتاريخ العكس)',
      outstandingBalance: outstanding,
      outstandingLabelAr: 'إجمالي المستحق الحالي (أرصدة موجبة فقط)',
      studentCreditTotal: credit,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      collectionRate: financePercentage(totalCollected, totalBilled),
      overdueFees: overdue.overdueTotal,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayTotal: overdue.dueTodayTotal,
      asOfDate: win.date,
      timeZone: win.timeZone,
      currency,
      billedVsCollectedMonthly,
      overdueAging: {
        under30Days: aging.under30Days,
        between30And60Days: aging.between30And60Days,
        over60Days: aging.over60Days,
      },
      dayCloseStatus: null,
    };
  }

  // =========================================================================
  // RISK SYNTHESIS
  // =========================================================================

  private synthesizeExecutiveRiskAlerts(data: {
    financeAggregate: any;
    todayAttendanceRate: number | null;
    studentsBelow60: number;
    pendingPlacements: number | null;
  }): ExecutiveRiskAlertDto[] {
    const alerts: ExecutiveRiskAlertDto[] = [];

    // 1. High Overdue Tuition Alert
    if (data.financeAggregate.overdueAging.over60Days > 0) {
      alerts.push({
        id: 'risk-fin-overdue-60',
        category: 'FINANCIAL',
        severity: 'CRITICAL',
        title: 'High Aging Overdue Tuition',
        titleAr: 'تراكم رسوم متأخرة تجاوزت 60 يوماً',
        message: `${data.financeAggregate.overdueAging.over60Days.toLocaleString()} ${data.financeAggregate.currency} in tuition balances overdue > 60 days`,
        messageAr: `يوجد ${data.financeAggregate.overdueAging.over60Days.toLocaleString()} ${data.financeAggregate.currency} رسوم متأخرة تجاوزت 60 يوماً`,
        actionUrl: '/admin/fees-finance',
        actionLabel: 'Review Invoices',
        actionLabelAr: 'مراجعة الفواتير',
      });
    }

    // 2. Attendance Drop Risk
    if (data.todayAttendanceRate !== null && data.todayAttendanceRate < 85) {
      alerts.push({
        id: 'risk-att-rate',
        category: 'ATTENDANCE',
        severity: 'WARNING',
        title: 'Campus Attendance Rate Drop',
        titleAr: 'انخفاض في نسبة الحضور العام',
        message: `Today's attendance rate is ${data.todayAttendanceRate}% below 85% benchmark`,
        messageAr: `نسبة الحضور اليوم ${data.todayAttendanceRate}% وهي أقل من المعدل المستهدف`,
        actionUrl: '/admin/attendance',
        actionLabel: 'Attendance Log',
        actionLabelAr: 'سجل الحضور',
      });
    }

    // 3. Academic Intervention Risk
    if (data.studentsBelow60 > 10) {
      alerts.push({
        id: 'risk-acad-below-60',
        category: 'ACADEMIC',
        severity: 'WARNING',
        title: 'At-Risk Academic Cohort',
        titleAr: 'مجموعة طلاب بحاجة لتدخل أكاديمي',
        message: `${data.studentsBelow60} assessment entries scored below 60% threshold`,
        messageAr: `تم رصد ${data.studentsBelow60} نتيجة اختبار تحت مستوى 60%`,
        actionUrl: '/admin/grades',
        actionLabel: 'Assessment Matrix',
        actionLabelAr: 'مصفوفة الدرجات',
      });
    }

    // 4. Operational Placement Backlog
    if (data.pendingPlacements !== null && data.pendingPlacements > 0) {
      alerts.push({
        id: 'risk-ops-placements',
        category: 'OPERATIONAL',
        severity: 'INFO',
        title: 'Pending Class Section Placements',
        titleAr: 'طلاب بانتظار التسكين في الفصول',
        message: `${data.pendingPlacements} enrolled students are awaiting class placement`,
        messageAr: `يوجد ${data.pendingPlacements} طالب مسجل بانتظار التسكين في فصول دراسية`,
        actionUrl: '/admin/classes/placement',
        actionLabel: 'Class Placement',
        actionLabelAr: 'تسكين الفصول',
      });
    }

    return alerts;
  }

  private applyRoleMasking(
    dashboard: ExecutiveDashboardDto,
    user: AuthUserContext,
  ): ExecutiveDashboardDto {
    const roles = (user.roles || []).map((r) => r.toUpperCase());
    const companyOverride = roles.some((r) => ['SUPERADMIN', 'ITSUPPORT'].includes(r)) && !user.permissionsAreExplicit;
    const hasFinancialAccess = companyOverride || (
      roles.some((r) => ['SUPERADMIN', 'ITSUPPORT', 'ADMIN', 'ACCOUNTANT', 'MANAGER', 'PRINCIPAL'].includes(r)) &&
      (user.permissions || []).includes('finance:reports:read')
    );

    if (hasFinancialAccess) {
      return dashboard;
    }

    return {
      ...dashboard,
      kpis: {
        ...dashboard.kpis,
        finance: {
          ...dashboard.kpis.finance,
          totalBilled: 0,
          totalCollected: 0,
          outstandingBalance: 0,
          collectionRate: null,
          overdueFees: 0,
          isMasked: true,
        },
      },
      financialIntelligence: {
        billedVsCollectedMonthly: [],
        overdueAging: { under30Days: 0, between30And60Days: 0, over60Days: 0 },
        dayCloseStatus: null,
      },
      riskCenterAlerts: dashboard.riskCenterAlerts.filter((alert) => alert.category !== 'FINANCIAL'),
      schoolHeader: {
        ...dashboard.schoolHeader,
        criticalAlertsCount: dashboard.riskCenterAlerts.filter((alert) => alert.category !== 'FINANCIAL').length,
      },
    };
  }
}
