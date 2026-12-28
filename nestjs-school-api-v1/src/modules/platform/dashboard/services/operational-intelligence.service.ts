import { Injectable, Inject, ForbiddenException, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { resolveSchoolCurrency } from '../../../../common/finance/school-currency';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import {
  OperationalIntelligenceResponseDto,
  OperationalRiskAlertDto,
  OperationalOpportunityDto,
  DailyExecutiveBriefDto,
  IntelligenceSignalDto,
} from '../dto/operational-intelligence.dto';
import { ManagementIntelligenceReadModelService } from './management-intelligence-read-model.service';
import { AcademicContextService } from '../../../academics/academic-years/services/academic-context.service';
import { pendingPlacementWhere } from '../../../people/students/placement/pending-placement-where';
import { attendanceRate } from '../attendance-rate';
import { financePercentage } from '../finance-percentage';

@Injectable()
export class OperationalIntelligenceService {
  private readonly CACHE_TTL_MS = 120000; // 2 minutes cache
  private readonly CACHE_PREFIX = 'dashboard:operational-intelligence';

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly managementIntelligenceReadModel: ManagementIntelligenceReadModelService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {
    this.logger.setContext(OperationalIntelligenceService.name);
  }

  /**
   * Get centralized cross-domain Operational Intelligence for executive leadership
   */
  async getOperationalIntelligence(user: AuthUserContext): Promise<OperationalIntelligenceResponseDto> {
    const schoolId = user.schoolId;
    if (!schoolId) throw new ForbiddenException('School context is required for operational intelligence');

    const currentYearId = (await this.academicContext?.getCurrentYear(schoolId))?.id ?? null;
    const audience = [...new Set([...(user.roles ?? []), ...(user.permissions ?? [])])].sort().join('|') || 'restricted';
    const cacheKey = `${this.CACHE_PREFIX}:v2:${schoolId}:${currentYearId || 'no-year'}:${audience}`;
    try {
      const cached = await this.cacheManager.get<OperationalIntelligenceResponseDto>(cacheKey);
      if (cached) {
        return this.applyRoleMasking(cached, user);
      }
    } catch {
      // Cache lookup fallback
    }

    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Concurrently aggregate data across Finance, Academics, Attendance, Families, and Placement
    const [
      schoolInfo,
      unplacedStudentsCount,
      academicAgg,
      attendanceAgg,
      financeAgg,
      familyAgg,
    ] = await Promise.all([
      this.prisma.schools.findUnique({
        where: { id: schoolId },
        select: { name: true, nameAr: true },
      }),
      currentYearId
        ? this.prisma.studentAcademicYears.count({ where: pendingPlacementWhere(schoolId, currentYearId) })
        : Promise.resolve(null),
      this.prisma.$queryRawUnsafe<
        Array<{
          at_risk_count: string | number | bigint | null;
          high_achiever_count: string | number | bigint | null;
          total_results: string | number | bigint | null;
        }>
      >(
        `SELECT
           COUNT(DISTINCT CASE WHEN 100 * g."score" / g."maxScore" < 60 THEN g."studentId" END) AS at_risk_count,
           COUNT(DISTINCT CASE WHEN 100 * g."score" / g."maxScore" >= 90 THEN g."studentId" END) AS high_achiever_count,
           COUNT(g."score") AS total_results
         FROM "grades" g
         JOIN "students" s ON s."_id" = g."studentId"
         WHERE s."schoolId" = $1::uuid AND s."isDeleted" = false AND g."schoolId" = $1::uuid
           AND g."isDeleted" = false AND g."score" IS NOT NULL AND g."maxScore" > 0`,
        schoolId,
      ),
      this.prisma.$queryRawUnsafe<
        Array<{
          total_checks: string | number | bigint | null;
          present_checks: string | number | bigint | null;
          absent_students: string | number | bigint | null;
        }>
      >(
        `SELECT
           COUNT(CASE WHEN LOWER(a."status"::text) IN ('present', 'late', 'absent', 'excused') THEN 1 END)::int AS total_checks,
           COUNT(CASE WHEN LOWER(a."status"::text) IN ('present', 'late') THEN 1 END)::int AS present_checks,
           COUNT(DISTINCT CASE WHEN LOWER(a."status"::text) = 'absent' THEN a."studentId" END)::int AS absent_students
         FROM "attendance" a
         WHERE a."schoolId" = $1::uuid
           AND a."timestamp" >= $2::timestamp
           AND a."timestamp" < $3::timestamp
           AND a."isDeleted" = false`,
        schoolId,
        today,
        tomorrow,
      ),
      this.prisma.$queryRawUnsafe<
        Array<{
          total_billed: string | number | null;
          total_collected: string | number | null;
          total_outstanding: string | number | null;
          overdue_60_plus_amount: string | number | null;
          delinquent_student_count: string | number | bigint | null;
        }>
      >(
        `SELECT
           COALESCE(SUM(inv."totalAmount"), 0)::numeric(14,2) AS total_billed,
           COALESCE(SUM(inv."paidAmount"), 0)::numeric(14,2) AS total_collected,
           COALESCE(SUM(inv."balanceAmount"), 0)::numeric(14,2) AS total_outstanding,
           COALESCE(SUM(CASE 
             WHEN inv."balanceAmount" > 0 AND inv."dueDate" < $2::timestamp 
              AND (EXTRACT(EPOCH FROM ($2::timestamp - inv."dueDate")) / 86400) > 60 
             THEN inv."balanceAmount" ELSE 0 END), 0)::numeric(14,2) AS overdue_60_plus_amount,
           COUNT(DISTINCT CASE 
             WHEN inv."balanceAmount" > 0 AND inv."dueDate" < $2::timestamp 
              AND (EXTRACT(EPOCH FROM ($2::timestamp - inv."dueDate")) / 86400) > 60 
             THEN inv."studentId" END) AS delinquent_student_count
         FROM "fee_invoices" inv
         WHERE inv."schoolId" = $1::uuid AND inv."isVoided" = false`,
        schoolId,
        now,
      ),
      this.prisma.$queryRawUnsafe<
        Array<{
          multi_child_family_count: string | number | bigint | null;
        }>
      >(
        `SELECT
           (SELECT COUNT(*)::int FROM (
              SELECT "parentId" FROM "parentStudents"
              WHERE "schoolId" = $1::uuid AND "parentId" IS NOT NULL
              GROUP BY "parentId"
              HAVING COUNT(DISTINCT "studentId") >= 2
           ) mcf) AS multi_child_family_count`,
        schoolId,
      ),
    ]);

    const risks: OperationalRiskAlertDto[] = [];
    const opportunities: OperationalOpportunityDto[] = [];
    const signals: IntelligenceSignalDto[] = [];

    // =========================================================================
    // 1. FINANCIAL RISK & OPPORTUNITY SIGNALS
    // =========================================================================
    const overdue60PlusAmount = Number(financeAgg?.[0]?.overdue_60_plus_amount || 0);
    const delinquentStudentCount = Number(financeAgg?.[0]?.delinquent_student_count || 0);

    const collectionRate = financePercentage(financeAgg?.[0]?.total_collected, financeAgg?.[0]?.total_billed);

    if (overdue60PlusAmount > 0) {
      risks.push({
        id: 'risk-fin-delinquency',
        domain: 'FINANCE',
        severity: 'CRITICAL',
        entity: 'Delinquent Accounts',
        title: `${delinquentStudentCount} Accounts Overdue >60 Days`,
        titleAr: `${delinquentStudentCount} حساب متأخر لأكثر من 60 يوماً`,
        message: `Outstanding delinquent balance of ${overdue60PlusAmount.toLocaleString()} ${currency} past 60-day threshold across ${delinquentStudentCount} students.`,
        messageAr: `مستحقات متأخرة بقيمة ${overdue60PlusAmount.toLocaleString()} ${currency} تجاوزت 60 يوماً عبر ${delinquentStudentCount} طالب.`,
        actionLabel: 'Review Invoices',
        actionLabelAr: 'مراجعة الفواتير',
        actionUrl: '/admin/fees-finance',
        priorityScore: 95,
      });

      signals.push({
        id: `sig-fin-delinquency-${Date.now()}`,
        entityType: 'FINANCE',
        entityId: schoolId,
        signalType: 'AGING_DELINQUENCY_THRESHOLD_EXCEEDED',
        severity: 'CRITICAL',
        confidence: 0.98,
        title: 'Severe Tuition Delinquency',
        message: `Overdue tuition reached ${overdue60PlusAmount.toLocaleString()} ${currency}.`,
        createdAt: now.toISOString(),
      });
    }

    // =========================================================================
    // 2. ACADEMIC RISK & INTERVENTION SIGNALS
    // =========================================================================
    const atRiskStudentCount = Number(academicAgg?.[0]?.at_risk_count || 0);
    const highAchieverStudentCount = Number(academicAgg?.[0]?.high_achiever_count || 0);
    const totalGradeResults = Number(academicAgg?.[0]?.total_results || 0);

    if (atRiskStudentCount > 0) {
      risks.push({
        id: 'risk-acad-intervention',
        domain: 'ACADEMIC',
        severity: atRiskStudentCount > 15 ? 'CRITICAL' : 'WARNING',
        entity: 'At-Risk Cohort',
        title: `${atRiskStudentCount} Students Have Results to Review`,
        titleAr: `نتائج تحتاج مراجعة لدى ${atRiskStudentCount} طالب`,
        message: `${atRiskStudentCount} students have at least one recorded result below 60%.`,
        messageAr: `${atRiskStudentCount} طالب لديهم نتيجة مسجلة واحدة على الأقل أقل من ٦٠٪.`,
        actionLabel: 'Open Gradebook Matrix',
        actionLabelAr: 'فتح مصفوفة الدرجات',
        actionUrl: '/admin/grades/reports',
        priorityScore: atRiskStudentCount > 15 ? 88 : 65,
      });

      signals.push({
        id: `sig-acad-at-risk-${Date.now()}`,
        entityType: 'STUDENT',
        entityId: schoolId,
        signalType: 'ACADEMIC_PERFORMANCE_DROP',
        severity: 'WARNING',
        confidence: 0.92,
        title: 'Results Below 60%',
        message: `${atRiskStudentCount} students have at least one recorded result below 60%.`,
        createdAt: now.toISOString(),
      });
    }

    if (highAchieverStudentCount > 0) {
      opportunities.push({
        id: 'opp-acad-honor-roll',
        domain: 'ACADEMICS',
        title: `${highAchieverStudentCount} Students With Results at or Above 90%`,
        titleAr: `${highAchieverStudentCount} طالب لديهم نتائج ٩٠٪ فأكثر`,
        message: `${highAchieverStudentCount} students have at least one recorded result at or above 90%.`,
        messageAr: `${highAchieverStudentCount} طالب لديهم نتيجة مسجلة واحدة على الأقل ٩٠٪ فأكثر.`,
        actionLabel: 'View Honors',
        actionLabelAr: 'عرض المتفوقين',
        actionUrl: '/admin/grades/reports',
      });
    }

    // =========================================================================
    // 3. ATTENDANCE & TRUANCY SIGNALS
    // =========================================================================
    const totalAttendanceChecks = Number(attendanceAgg?.[0]?.total_checks || 0);
    const presentAttendanceChecks = Number(attendanceAgg?.[0]?.present_checks || 0);
    const absentStudentCount = Number(attendanceAgg?.[0]?.absent_students || 0);

    const campusAttendanceRate = attendanceRate(presentAttendanceChecks, totalAttendanceChecks);

    if (campusAttendanceRate !== null && campusAttendanceRate < 88) {
      risks.push({
        id: 'risk-att-drop',
        domain: 'ATTENDANCE',
        severity: 'WARNING',
        entity: 'Campus Attendance',
        title: `Campus Attendance Dropped to ${campusAttendanceRate}%`,
        titleAr: `انخفاض نسبة الحضور في المدرسة إلى ${campusAttendanceRate}%`,
        message: `Attendance rate is below the 90% benchmark with ${absentStudentCount} unexcused absences recorded.`,
        messageAr: `نسبة الحضور أقل من المعدل المستهدف (90%) مع تسجيل ${absentStudentCount} غياب غير مبرر.`,
        actionLabel: 'Review Attendance',
        actionLabelAr: 'مراجعة الحضور والغياب',
        actionUrl: '/admin/attendance',
        priorityScore: 75,
      });

      signals.push({
        id: `sig-att-drop-${Date.now()}`,
        entityType: 'GRADE_LEVEL',
        entityId: schoolId,
        signalType: 'CAMPUS_ATTENDANCE_DROP',
        severity: 'WARNING',
        confidence: 0.94,
        title: 'Campus Attendance Below Benchmark',
        message: `Campus attendance fell to ${campusAttendanceRate}%.`,
        createdAt: now.toISOString(),
      });
    }

    // =========================================================================
    // 4. FAMILY & SIBLING POLICY OPPORTUNITY SIGNALS
    // =========================================================================
    const multiChildFamilyCount = Number(familyAgg?.[0]?.multi_child_family_count || 0);
    // A guardian count and a discounted-student count are different populations;
    // neither establishes eligibility for a sibling discount.

    // =========================================================================
    // 5. OPERATIONAL CAPACITY & BOTTLENECK SIGNALS
    // =========================================================================
    if (unplacedStudentsCount !== null && unplacedStudentsCount > 0) {
      risks.push({
        id: 'risk-ops-unplaced-students',
        domain: 'OPERATIONS',
        severity: unplacedStudentsCount > 10 ? 'CRITICAL' : 'WARNING',
        entity: 'Admissions & Placement',
        title: `${unplacedStudentsCount} Students Pending Class Section Placement`,
        titleAr: `${unplacedStudentsCount} طالب بانتظار التسكين وتوزيع الفصول`,
        message: `${unplacedStudentsCount} enrolled students are awaiting class placement.`,
        messageAr: `${unplacedStudentsCount} طالب مقيد غير مسكنين في فصول دراسية حتى الآن.`,
        actionLabel: 'Zero-Typing Class Placement',
        actionLabelAr: 'تسكين الفصول السريع',
        actionUrl: '/admin/students/placement',
        priorityScore: unplacedStudentsCount > 10 ? 82 : 55,
      });

      signals.push({
        id: `sig-ops-unplaced-${Date.now()}`,
        entityType: 'CLASS',
        entityId: schoolId,
        signalType: 'STUDENTS_UNASSIGNED_CLASS',
        severity: 'WARNING',
        confidence: 1.0,
        title: 'Unplaced Students Detected',
        message: `${unplacedStudentsCount} students need section assignment.`,
        createdAt: now.toISOString(),
      });
    }

    // Sort risks by priorityScore descending
    risks.sort((a, b) => b.priorityScore - a.priorityScore);

    // =========================================================================
    // 6. SYNTHESIZE DAILY EXECUTIVE BRIEF
    // =========================================================================
    const criticalCount = risks.filter((r) => r.severity === 'CRITICAL').length;
    const warningCount = risks.filter((r) => r.severity === 'WARNING').length;
    const opportunityCount = opportunities.length;

    const schoolNameEn = schoolInfo?.name || 'School';
    const schoolNameAr = schoolInfo?.nameAr || schoolNameEn;

    const dailyBrief: DailyExecutiveBriefDto = {
      greeting: `Good Morning, Leadership Team`,
      greetingAr: `صباح الخير، قيادة المدرسة`,
      headline:
        criticalCount > 0
          ? `${criticalCount} critical operational items require executive triage today.`
          : `No critical alerts are currently recorded.`,
      headlineAr:
        criticalCount > 0
          ? `يوجد ${criticalCount} بنود تشغيلية حرجة تتطلب تدخلاً قيادياً اليوم.`
          : `لا توجد تنبيهات حرجة مسجلة حالياً.`,
      financial: {
        status: overdue60PlusAmount > 0 ? 'Action Required' : collectionRate === null ? 'Unavailable' : 'Healthy',
        highlight:
          overdue60PlusAmount > 0
            ? `${overdue60PlusAmount.toLocaleString()} ${currency} overdue past 60 days.`
            : collectionRate === null ? 'No invoices have been recorded.' : `Collection rate is ${collectionRate}%.`,
        highlightAr:
          overdue60PlusAmount > 0
            ? `${overdue60PlusAmount.toLocaleString()} ${currency} مستحقات متأخرة تجاوزت 60 يوماً.`
            : collectionRate === null ? 'لا توجد فواتير مسجلة.' : `نسبة التحصيل ${collectionRate}٪.`,
        metric: collectionRate === null ? '—' : `${collectionRate}%`,
      },
      academic: {
        status: totalGradeResults === 0 ? 'Unavailable' : atRiskStudentCount > 0 ? 'Intervention Needed' : 'Nominal',
        highlight:
          atRiskStudentCount > 0
            ? `${atRiskStudentCount} students have a recorded result below 60%.`
            : totalGradeResults === 0 ? 'No grades have been recorded yet.' : 'No results below 60% were recorded.',
        highlightAr:
          atRiskStudentCount > 0
            ? `${atRiskStudentCount} طالب لديهم نتيجة مسجلة أقل من ٦٠٪.`
            : totalGradeResults === 0 ? 'لا توجد درجات مسجلة بعد.' : 'لا توجد نتائج مسجلة أقل من ٦٠٪.',
        metric: totalGradeResults === 0 ? '—' : String(highAchieverStudentCount),
      },
      attendance: {
        status: campusAttendanceRate === null ? 'Unavailable' : campusAttendanceRate >= 90 ? 'Nominal' : 'Warning',
        highlight: campusAttendanceRate === null ? 'No attendance has been recorded today.' : `Recorded attendance is ${campusAttendanceRate}% today.`,
        highlightAr: campusAttendanceRate === null ? 'لم يُسجل الحضور اليوم بعد.' : `نسبة الحضور المسجل اليوم ${campusAttendanceRate}٪.`,
        metric: campusAttendanceRate === null ? '—' : `${campusAttendanceRate}%`,
      },
      family: {
        status: 'Nominal',
        highlight: `${multiChildFamilyCount} guardians are linked to two or more students.`,
        highlightAr: `${multiChildFamilyCount} من أولياء الأمور مرتبطون بطالبين أو أكثر.`,
        metric: String(multiChildFamilyCount),
      },
    };

    const response: OperationalIntelligenceResponseDto = {
      summary: {
        criticalCount,
        warningCount,
        opportunityCount,
        campusHealthScore: null,
      },
      dailyBrief,
      risks,
      opportunities,
      signals,
      managementIntelligence: await this.managementIntelligenceReadModel.build(user, schoolId, {
        finance: { overdue60PlusAmount, currency },
        academic: { atRiskStudentCount },
        attendance: { totalChecks: totalAttendanceChecks, presentChecks: presentAttendanceChecks, absentStudentCount },
      }, now),
    };

    // Cache response
    await this.cacheManager.set(cacheKey, response, this.CACHE_TTL_MS);

    return this.applyRoleMasking(response, user);
  }

  /**
   * Apply role-based data masking (e.g. teachers see academic/attendance risks, financial numbers are masked)
   */
  private applyRoleMasking(
    data: OperationalIntelligenceResponseDto,
    user: AuthUserContext,
  ): OperationalIntelligenceResponseDto {
    const normalizedRoles = (user.roles || []).map((role) => role.toUpperCase());
    const companyOverride = normalizedRoles.some((role) => ['SUPERADMIN', 'ITSUPPORT'].includes(role)) && !user.permissionsAreExplicit;
    const canViewFinance = companyOverride || (
      normalizedRoles.some((role) => ['ADMIN', 'MANAGER', 'ACCOUNTANT', 'PRINCIPAL', 'SUPERADMIN', 'ITSUPPORT'].includes(role)) &&
      (user.permissions || []).includes('finance:reports:read')
    );

    if (canViewFinance) {
      return data;
    }

    const risks = data.risks.filter((r) => r.domain !== 'FINANCE');
    const opportunities = data.opportunities.filter((o) => !o.domain.includes('REVENUE'));
    const visibleCriticalCount = risks.filter((r) => r.severity === 'CRITICAL').length;
    return {
      ...data,
      summary: {
        ...data.summary,
        criticalCount: visibleCriticalCount,
        warningCount: risks.filter((r) => r.severity === 'WARNING').length,
        opportunityCount: opportunities.length,
      },
      risks,
      opportunities,
      signals: data.signals.filter((s) => s.entityType !== 'FINANCE'),
      dailyBrief: {
        ...data.dailyBrief,
        headline: visibleCriticalCount > 0
          ? `${visibleCriticalCount} critical operational items require executive triage today.`
          : 'No critical alerts are currently recorded.',
        headlineAr: visibleCriticalCount > 0
          ? `يوجد ${visibleCriticalCount} بنود تشغيلية حرجة تتطلب تدخلاً قيادياً اليوم.`
          : 'لا توجد تنبيهات حرجة مسجلة حالياً.',
        financial: {
          status: 'Restricted',
          highlight: 'Financial metrics masked for role.',
          highlightAr: 'البيانات المالية محجوبة حسب الصلاحيات.',
          metric: '••••••',
        },
      },
    };
  }
}
