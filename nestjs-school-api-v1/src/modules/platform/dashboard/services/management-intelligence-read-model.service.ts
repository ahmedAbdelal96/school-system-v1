import { Injectable } from '@nestjs/common';
import { ComplaintStatus, LeaveStatus, PartnerSettlementStatus } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import {
  ManagementIndicatorDomain,
  ManagementIntelligenceDto,
  ManagementIndicatorDto,
} from '../dto/operational-intelligence.dto';

interface PhaseAAggregates {
  finance: {
    overdue60PlusAmount: number;
    currency: string;
  };
  academic: {
    atRiskStudentCount: number;
  };
  attendance: {
    totalChecks: number;
    presentChecks: number;
    absentStudentCount: number;
  };
}

@Injectable()
export class ManagementIntelligenceReadModelService {
  constructor(private readonly prisma: PrismaService) {}

  async build(
    user: AuthUserContext,
    schoolId: string,
    phaseAAggregates: PhaseAAggregates,
    now = new Date(),
  ): Promise<ManagementIntelligenceDto> {
    const freshness = now.toISOString();
    const indicators: ManagementIndicatorDto[] = [];

    await Promise.all([
      this.addComplaintIndicators(indicators, user, schoolId, now, freshness),
      this.addStaffIndicators(indicators, user, schoolId, now, freshness),
      this.addPartnerIndicators(indicators, user, schoolId, now, freshness),
    ]);

    this.addHealthIndicators(indicators, user, phaseAAggregates, now, freshness);
    indicators.sort((left, right) => left.key.localeCompare(right.key));

    return { generatedAt: freshness, indicators };
  }

  private async addComplaintIndicators(
    indicators: ManagementIndicatorDto[],
    user: AuthUserContext,
    schoolId: string,
    now: Date,
    freshness: string,
  ): Promise<void> {
    const canViewComplaints = this.canRead(user, ['complaints:view', 'complaints:manage']);
    if (!canViewComplaints) {
      indicators.push(
        this.restricted(
          'complaints',
          'COMPLAINTS',
          'Complaint management permission is required.',
          freshness,
        ),
      );
      return;
    }

    const complaintActionUrl = this.canRead(user, ['complaints:manage'])
      ? '/admin/complaints/manage'
      : '/admin/complaints';
    const complaintActionLabel = this.canRead(user, ['complaints:manage'])
      ? 'Open complaint management'
      : 'Open complaints workspace';
    const complaintActionLabelAr = this.canRead(user, ['complaints:manage'])
      ? 'فتح إدارة الشكاوى'
      : 'فتح مساحة الشكاوى';

    try {
      const openWhere = {
        schoolId,
        status: { in: [ComplaintStatus.SUBMITTED, ComplaintStatus.UNDER_REVIEW] },
      };
      const thirtyDaysAgo = this.daysAgo(now, 30);
      const [openCount, oldestOpen, statusRows, recentCount] = await Promise.all([
        this.prisma.complaints.count({ where: openWhere }),
        this.prisma.complaints.findFirst({
          where: openWhere,
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        this.prisma.complaints.groupBy({
          by: ['status'],
          where: { schoolId },
          _count: { _all: true },
        }),
        this.prisma.complaints.count({ where: { schoolId, createdAt: { gte: thirtyDaysAgo } } }),
      ]);

      const oldestAgeHours = oldestOpen
        ? Math.max(0, Math.floor((now.getTime() - oldestOpen.createdAt.getTime()) / 3_600_000))
        : null;
      const breakdown = Object.fromEntries(
        statusRows.map((row) => [String(row.status), row._count._all]),
      );

      indicators.push({
        key: 'complaints_open',
        domain: 'COMPLAINTS',
        status: openCount > 0 ? 'attention' : 'healthy',
        value: openCount,
        unit: 'count',
        source: 'Complaints',
        period: 'current snapshot',
        freshness,
        explanation: `${openCount} complaints are submitted or under review. No SLA threshold is applied.`,
        explanationAr: `يوجد ${openCount} شكوى في حالتي الإرسال أو المراجعة. لم يتم تطبيق مهلة SLA.`,
        actionUrl: complaintActionUrl,
        actionLabel: complaintActionLabel,
        actionLabelAr: complaintActionLabelAr,
        breakdown,
      });
      indicators.push({
        key: 'complaints_oldest_open_age',
        domain: 'COMPLAINTS',
        status: oldestAgeHours === null ? 'unavailable' : 'attention',
        value: oldestAgeHours,
        unit: 'hours',
        source: 'Complaints.createdAt',
        period: oldestAgeHours === null ? 'no open complaints' : 'current snapshot',
        freshness,
        explanation:
          oldestAgeHours === null
            ? 'No open complaint is available for an age calculation.'
            : `The oldest open complaint is ${oldestAgeHours} hours old. This is informational, not an SLA breach.`,
        explanationAr:
          oldestAgeHours === null
            ? 'لا توجد شكوى مفتوحة لحساب عمرها.'
            : `أقدم شكوى مفتوحة عمرها ${oldestAgeHours} ساعة. هذا مؤشر معلوماتي وليس تجاوزاً لمهلة SLA.`,
        actionUrl: complaintActionUrl,
        actionLabel: complaintActionLabel,
        actionLabelAr: 'مراجعة الشكاوى',
      });
      indicators.push({
        key: 'complaints_recent_activity',
        domain: 'COMPLAINTS',
        status: recentCount > 0 ? 'attention' : 'healthy',
        value: recentCount,
        unit: 'count',
        source: 'Complaints.createdAt',
        period: 'last 30 calendar days',
        freshness,
        explanation: `${recentCount} complaints were created in the last 30 calendar days.`,
        explanationAr: `تم إنشاء ${recentCount} شكوى خلال آخر 30 يوماً تقويمياً.`,
        actionUrl: complaintActionUrl,
        actionLabel: complaintActionLabel,
        actionLabelAr: 'مراجعة نشاط الشكاوى',
      });
      indicators.push({
        key: 'complaints_sla_policy',
        domain: 'COMPLAINTS',
        status: 'not_configured',
        value: null,
        source: 'Product policy',
        period: 'not configured',
        freshness,
        explanation: 'Complaint SLA policy is not configured; no complaint is labelled overdue.',
        explanationAr: 'سياسة مهلة الشكاوى غير مهيأة؛ لذلك لا يتم تصنيف أي شكوى كمتأخرة.',
        actionUrl: complaintActionUrl,
        actionLabel: complaintActionLabel,
        actionLabelAr: complaintActionLabelAr,
      });
    } catch {
      indicators.push(
        this.partial(
          'complaints',
          'COMPLAINTS',
          'Complaint aggregates are temporarily unavailable.',
          freshness,
        ),
      );
    }
  }

  private async addStaffIndicators(
    indicators: ManagementIndicatorDto[],
    user: AuthUserContext,
    schoolId: string,
    now: Date,
    freshness: string,
  ): Promise<void> {
    if (!this.canRead(user, ['requests:view:management'])) {
      indicators.push(
        this.restricted(
          'staff_operations',
          'STAFF_OPERATIONS',
          'Staff operations permission is required.',
          freshness,
        ),
      );
      return;
    }

    try {
      const activeYear = await this.prisma.academicYears.findFirst({
        where: { schoolId, status: 'active', deletedAt: null },
        orderBy: { startDate: 'desc' },
        select: { id: true, name: true },
      });
      const pendingRequestsPromise = this.prisma.leaves.count({
        where: { schoolId, status: LeaveStatus.Pending },
      });

      if (!activeYear) {
        const pendingRequests = await pendingRequestsPromise;
        indicators.push({
          key: 'staff_timetable_coverage',
          domain: 'STAFF_OPERATIONS',
          status: 'not_configured',
          value: null,
          source: 'Timetables + AcademicYears',
          period: 'no active academic year',
          freshness,
          explanation: 'Timetable coverage cannot be evaluated without an active academic year.',
          explanationAr: 'لا يمكن تقييم تغطية الجدول دون وجود عام دراسي نشط.',
          actionUrl: '/admin/academic-years',
          actionLabel: 'Configure academic year',
          actionLabelAr: 'تهيئة العام الدراسي',
        });
        this.addPendingStaffRequests(indicators, pendingRequests, freshness);
        return;
      }

      const [assignedSlots, unassignedSlots, pendingRequests] = await Promise.all([
        this.prisma.timetables.count({
          where: {
            schoolId,
            academicYearId: activeYear.id,
            status: 'active',
            teacherId: { not: null },
          },
        }),
        this.prisma.timetables.count({
          where: { schoolId, academicYearId: activeYear.id, status: 'active', teacherId: null },
        }),
        pendingRequestsPromise,
      ]);
      const totalSlots = assignedSlots + unassignedSlots;

      indicators.push({
        key: 'staff_timetable_coverage',
        domain: 'STAFF_OPERATIONS',
        status: unassignedSlots > 0 ? 'attention' : 'healthy',
        value: totalSlots > 0 ? Math.round((assignedSlots / totalSlots) * 100) : null,
        unit: 'percent',
        source: 'Timetables',
        period: `active academic year ${activeYear.name}`,
        freshness,
        explanation:
          totalSlots === 0
            ? 'No active timetable slots are configured for the active academic year.'
            : `${assignedSlots} of ${totalSlots} active timetable slots have a teacher assigned; ${unassignedSlots} are unassigned.`,
        explanationAr:
          totalSlots === 0
            ? 'لا توجد حصص جدول نشطة مهيأة للعام الدراسي النشط.'
            : `تم إسناد معلم إلى ${assignedSlots} من أصل ${totalSlots} حصة نشطة، مع ${unassignedSlots} حصة غير مسندة.`,
        actionUrl: '/admin/timetables/classes',
        actionLabel: 'Review timetable',
        actionLabelAr: 'مراجعة الجدول الدراسي',
        breakdown: { assigned: assignedSlots, unassigned: unassignedSlots, total: totalSlots },
      });
      this.addPendingStaffRequests(indicators, pendingRequests, freshness);
    } catch {
      indicators.push(
        this.partial(
          'staff_operations',
          'STAFF_OPERATIONS',
          'Staff operations aggregates are temporarily unavailable.',
          freshness,
        ),
      );
    }
  }

  private addPendingStaffRequests(
    indicators: ManagementIndicatorDto[],
    pendingRequests: number,
    freshness: string,
  ): void {
    indicators.push({
      key: 'staff_pending_requests',
      domain: 'STAFF_OPERATIONS',
      status: pendingRequests > 0 ? 'attention' : 'healthy',
      value: pendingRequests,
      unit: 'count',
      source: 'Leaves',
      period: 'current snapshot',
      freshness,
      explanation: `${pendingRequests} staff requests are awaiting management review.`,
      explanationAr: `يوجد ${pendingRequests} طلباً من العاملين بانتظار مراجعة الإدارة.`,
      actionUrl: '/admin/requests',
      actionLabel: 'Review staff requests',
      actionLabelAr: 'مراجعة طلبات العاملين',
    });
  }

  private async addPartnerIndicators(
    indicators: ManagementIndicatorDto[],
    user: AuthUserContext,
    schoolId: string,
    now: Date,
    freshness: string,
  ): Promise<void> {
    if (!this.canRead(user, ['partners:settlements:view'])) {
      indicators.push(
        this.restricted(
          'partners',
          'PARTNERS',
          'Partner settlement permission is required.',
          freshness,
        ),
      );
      return;
    }

    try {
      const thirtyDaysAgo = this.daysAgo(now, 30);
      const [pendingCount, approvedCount, paidRecentCount, approvedAmount] = await Promise.all([
        this.prisma.partnerSettlements.count({
          where: {
            schoolId,
            status: {
              in: [PartnerSettlementStatus.CALCULATED, PartnerSettlementStatus.PENDING_APPROVAL],
            },
          },
        }),
        this.prisma.partnerSettlements.count({
          where: { schoolId, status: PartnerSettlementStatus.APPROVED },
        }),
        this.prisma.partnerSettlements.count({
          where: { schoolId, status: PartnerSettlementStatus.PAID, paidAt: { gte: thirtyDaysAgo } },
        }),
        this.prisma.partnerSettlements.aggregate({
          where: { schoolId, status: PartnerSettlementStatus.APPROVED },
          _sum: { totalAmount: true },
        }),
      ]);

      indicators.push(
        this.partnerCount(
          'partner_settlements_pending_approval',
          pendingCount,
          'Pending approval',
          'بانتظار الاعتماد',
          freshness,
        ),
      );
      indicators.push({
        ...this.partnerCount(
          'partner_settlements_approved_unpaid',
          approvedCount,
          'Approved but unpaid',
          'معتمد ولم يُدفع',
          freshness,
        ),
        unit: 'count',
        explanation: `${approvedCount} partner settlements are approved and unpaid; total ${Number(approvedAmount._sum.totalAmount ?? 0).toLocaleString()} in the settlement currencies.`,
        explanationAr: `يوجد ${approvedCount} تسوية شريك معتمدة وغير مدفوعة؛ بإجمالي ${Number(approvedAmount._sum.totalAmount ?? 0).toLocaleString()} بعملات التسوية.`,
        breakdown: { approved: approvedCount },
      });
      indicators.push(
        this.partnerCount(
          'partner_settlements_paid_30d',
          paidRecentCount,
          'Paid in the last 30 days',
          'مدفوع خلال آخر 30 يوماً',
          freshness,
        ),
      );
    } catch {
      indicators.push(
        this.partial(
          'partners',
          'PARTNERS',
          'Partner settlement aggregates are temporarily unavailable.',
          freshness,
        ),
      );
    }
  }

  private partnerCount(
    key: string,
    value: number,
    label: string,
    labelAr: string,
    freshness: string,
  ): ManagementIndicatorDto {
    return {
      key,
      domain: 'PARTNERS',
      status: value > 0 ? 'attention' : 'healthy',
      value,
      unit: 'count',
      source: 'PartnerSettlements',
      period: key.endsWith('30d') ? 'last 30 calendar days' : 'current snapshot',
      freshness,
      explanation: `${value} partner settlements are ${label.toLowerCase()}.`,
      explanationAr: `يوجد ${value} تسوية شريك بحالة ${labelAr}.`,
      actionUrl: '/admin/partner-management',
      actionLabel: 'Open partner settlements',
      actionLabelAr: 'فتح تسويات الشركاء',
    };
  }

  private addHealthIndicators(
    indicators: ManagementIndicatorDto[],
    user: AuthUserContext,
    aggregates: PhaseAAggregates,
    now: Date,
    freshness: string,
  ): void {
    const financeVisible = this.canRead(user, [
      'finance:reports:read',
      'partners:settlements:view',
    ]);
    const overdue = aggregates.finance.overdue60PlusAmount;
    indicators.push({
      key: 'health_finance_overdue_60d',
      domain: 'HEALTH',
      status: financeVisible ? (overdue > 0 ? 'attention' : 'healthy') : 'restricted',
      value: financeVisible ? overdue : null,
      unit: financeVisible ? aggregates.finance.currency : undefined,
      source: 'Phase A finance aggregate',
      period: 'current snapshot, balance older than 60 days',
      freshness,
      explanation: financeVisible
        ? `${overdue.toLocaleString()} ${aggregates.finance.currency} is over the existing 60-day balance threshold.`
        : 'Finance reporting permission is required to view this amount.',
      explanationAr: financeVisible
        ? `يوجد ${overdue.toLocaleString()} ${aggregates.finance.currency} متجاوزة لحد الرصيد الحالي البالغ 60 يوماً.`
        : 'يلزم تصريح التقارير المالية لعرض هذه القيمة.',
      actionUrl: '/admin/fees-finance',
      actionLabel: 'Open finance workspace',
      actionLabelAr: 'فتح الإدارة المالية',
    });

    const attendance = aggregates.attendance;
    const attendanceAvailable = attendance.totalChecks > 0;
    const attendanceRate = attendanceAvailable
      ? Math.round((attendance.presentChecks / attendance.totalChecks) * 100)
      : null;
    indicators.push({
      key: 'health_attendance_today',
      domain: 'HEALTH',
      status: !attendanceAvailable
        ? 'unavailable'
        : attendance.absentStudentCount > 0
          ? 'attention'
          : 'healthy',
      value: attendanceRate,
      unit: 'percent',
      source: 'Phase A attendance aggregate',
      period: 'today',
      freshness,
      explanation: !attendanceAvailable
        ? 'No attendance checks have been recorded today.'
        : `${attendance.absentStudentCount} students have an absence recorded today; no target threshold is applied.`,
      explanationAr: !attendanceAvailable
        ? 'لم يتم تسجيل أي حركة حضور اليوم.'
        : `تم تسجيل غياب لـ ${attendance.absentStudentCount} طالب اليوم؛ لم يتم تطبيق حد مستهدف جديد.`,
      actionUrl: '/admin/attendance',
      actionLabel: 'Open attendance',
      actionLabelAr: 'فتح الحضور والغياب',
    });

    indicators.push({
      key: 'health_academic_risk_students',
      domain: 'HEALTH',
      status: aggregates.academic.atRiskStudentCount > 0 ? 'attention' : 'healthy',
      value: aggregates.academic.atRiskStudentCount,
      unit: 'count',
      source: 'Phase A academic aggregate',
      period: 'available grade records',
      freshness,
      explanation: `${aggregates.academic.atRiskStudentCount} students have a recorded score below the existing 60% intervention threshold.`,
      explanationAr: `يوجد ${aggregates.academic.atRiskStudentCount} طالباً لديهم درجة مسجلة أقل من حد التدخل الحالي 60%.`,
      actionUrl: '/admin/grades/reports',
      actionLabel: 'Open grade reports',
      actionLabelAr: 'فتح تقارير الدرجات',
    });
  }

  private restricted(
    key: string,
    domain: ManagementIndicatorDomain,
    explanation: string,
    freshness: string,
  ): ManagementIndicatorDto {
    return {
      key,
      domain,
      status: 'restricted',
      value: null,
      source: 'Permission policy',
      period: 'not disclosed',
      freshness,
      explanation,
      explanationAr: 'يلزم تصريح الإدارة المناسب لعرض هذا المؤشر.',
    };
  }

  private partial(
    key: string,
    domain: ManagementIndicatorDomain,
    explanation: string,
    freshness: string,
  ): ManagementIndicatorDto {
    return {
      key,
      domain,
      status: 'partial',
      value: null,
      source: key,
      period: 'current snapshot',
      freshness,
      explanation,
      explanationAr: 'تعذر تحميل هذا المؤشر مؤقتاً.',
    };
  }

  private canRead(user: AuthUserContext, permissions: string[]): boolean {
    const elevatedRoles = new Set(['SUPERADMIN', 'ITSUPPORT']);
    if ((user.roles ?? []).some((role) => elevatedRoles.has(role.toUpperCase()))) return true;
    return permissions.some((permission) => user.permissions?.includes(permission));
  }

  private daysAgo(now: Date, days: number): Date {
    const result = new Date(now);
    result.setDate(result.getDate() - days);
    return result;
  }
}
