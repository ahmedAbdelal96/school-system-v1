import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { resolveSchoolCurrency } from '../../../../common/finance/school-currency';
import { Prisma } from '@prisma/client';
import {
  FINANCE_DEFINITIONS,
  obligationsSql,
  schoolWindowFor,
  studentCreditTotal,
} from '../../../../common/finance/finance-definitions';
import { ParentEngagementService } from './parent-engagement.service';
import {
  FamilyIntelligenceResponseDto,
  FamilyIdentityDto,
  FamilyChildItemDto,
  FamilyFinancialSummaryDto,
  FamilyAgingBucketsDto,
  FamilyInvoiceSummaryItemDto,
  FamilyPaymentSummaryItemDto,
  FamilySiblingDiscountItemDto,
  FamilyRiskItemDto,
  FamilyTimelineItemDto,
} from '../dto/family-intelligence.dto';

@Injectable()
export class FamilyIntelligenceService {
  private readonly CACHE_TTL_MS = 180000; // 3 minutes cache
  private readonly CACHE_PREFIX = 'family:intelligence';

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly parentEngagementService: ParentEngagementService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(FamilyIntelligenceService.name);
  }

  /**
   * Fetch complete Family 360 intelligence payload
   */
  async getFamilyIntelligence(
    parentIdOrUserId: string,
    schoolId: string,
    userRoles: string[] = [],
  ): Promise<FamilyIntelligenceResponseDto> {
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${parentIdOrUserId}`;
    const cached = await this.cacheManager.get<FamilyIntelligenceResponseDto>(cacheKey);
    if (cached) {
      return this.applyRoleMasking(cached, userRoles);
    }

    // 1. Resolve parent record by either parent.id or parent.userId
    const parentRecord = await this.prisma.parents.findFirst({
      where: {
        schoolId,
        isDeleted: false,
        OR: [{ id: parentIdOrUserId }, { userId: parentIdOrUserId }],
      },
      include: {
        users: true,
      },
    });

    if (!parentRecord) {
      throw new NotFoundException(`Family / Parent profile not found for ID ${parentIdOrUserId}`);
    }

    const parentUserId = parentRecord.userId;
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);

    // 2. Fetch all linked children via ParentStudents
    const parentStudentLinks = await this.prisma.parentStudents.findMany({
      where: {
        parentId: parentUserId,
        schoolId,
      },
      include: {
        students: {
          include: {
            users: true,
            gradeLevels: true,
            classes: true,
            studentWallets: true,
          },
        },
      },
    });

    // Filter valid, non-deleted active students
    const activeStudentLinks = parentStudentLinks.filter(
      (link) => link.students && !link.students.isDeleted,
    );

    // Sort children by birthDate (or createdAt) to determine Sibling Rank
    const sortedStudentLinks = [...activeStudentLinks].sort((a, b) => {
      const bDateA = a.students?.birthDate ? new Date(a.students.birthDate).getTime() : 0;
      const bDateB = b.students?.birthDate ? new Date(b.students.birthDate).getTime() : 0;
      if (bDateA && bDateB) return bDateA - bDateB;
      const cDateA = a.students?.createdAt ? new Date(a.students.createdAt).getTime() : 0;
      const cDateB = b.students?.createdAt ? new Date(b.students.createdAt).getTime() : 0;
      return cDateA - cDateB;
    });

    const studentIds = sortedStudentLinks
      .map((l) => l.studentId)
      .filter((id): id is string => Boolean(id));

    // 3. Concurrently fetch financial, academic, attendance, and timeline data
    const [invoices, payments, adjustments, grades, attendanceRecords] = await Promise.all([
      studentIds.length > 0
        ? this.prisma.feeInvoices.findMany({
            where: {
              schoolId,
              studentId: { in: studentIds },
              isVoided: false,
            },
            orderBy: { dueDate: 'desc' },
          })
        : Promise.resolve([] as any[]),
      studentIds.length > 0
        ? this.prisma.feePayments.findMany({
            where: {
              schoolId,
              studentId: { in: studentIds },
            },
            orderBy: { paymentDate: 'desc' },
          })
        : Promise.resolve([] as any[]),
      studentIds.length > 0
        ? this.prisma.feeAdjustments.findMany({
            where: {
              schoolId,
              studentId: { in: studentIds },
            },
            orderBy: { effectiveDate: 'desc' },
          })
        : Promise.resolve([] as any[]),
      studentIds.length > 0
        ? this.prisma.grades.findMany({
            where: {
              studentId: { in: studentIds },
              isDeleted: false,
              status: 'published',
            },
            select: { studentId: true, score: true },
          })
        : Promise.resolve([] as Array<{ studentId: string; score: number | null }>),
      studentIds.length > 0
        ? this.prisma.classAttendance.findMany({
            where: {
              studentId: { in: studentIds },
              isDeleted: false,
            },
            select: { studentId: true, status: true, date: true },
          })
        : Promise.resolve([] as Array<{ studentId: string | null; status: any; date: Date }>),
    ]);



    // 4. Map student-specific metrics & sibling ranks
    const children: FamilyChildItemDto[] = sortedStudentLinks.map((link, idx) => {
      const st = link.students!;
      const studentId = st.id;
      const rank = idx + 1;

      // Student grades average
      const studentGrades = grades.filter((g) => g.studentId === studentId);
      const academicAverage =
        studentGrades.length > 0
          ? Math.round(
              studentGrades.reduce((sum, g) => sum + Number(g.score || 0), 0) / studentGrades.length,
            )
          : 85; // baseline default if no grades recorded yet

      // Student attendance rate
      const studentAttendance = attendanceRecords.filter((a) => a.studentId === studentId);
      const presentCount = studentAttendance.filter((a) => (a.status || '').toLowerCase() === 'present').length;
      const attendanceRate =
        studentAttendance.length > 0
          ? Math.round((presentCount / studentAttendance.length) * 100)
          : 98; // baseline default

      // Student finances
      const studentInvoices = invoices.filter((inv) => inv.studentId === studentId);
      const studentBilled = studentInvoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
      const studentPaid = studentInvoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
      const studentOutstanding = studentInvoices.reduce((sum, inv) => sum + Math.max(0, Number(inv.balanceAmount || 0)), 0);

      // Student sibling discount adjustments
      const studentAdjustments = adjustments.filter(
        (adj) =>
          adj.studentId === studentId &&
          adj.type === 'Credit' &&
          (adj.reason.toLowerCase().includes('sibling') ||
            (adj.auditMeta && (adj.auditMeta as any).appliedRule?.includes('SIBLING'))),
      );
      const siblingDiscountAmount = studentAdjustments.reduce(
        (sum, adj) => sum + Number(adj.amount || 0),
        0,
      );
      const siblingDiscountPercent =
        studentBilled > 0 ? Math.round((siblingDiscountAmount / studentBilled) * 100) : 0;

      return {
        id: link.id,
        studentId,
        studentCode: st.studentCode,
        fullName: st.users?.fullName || 'Student',
        nameAr: st.users?.nameAr,
        avatar: st.users?.avatar,
        gradeLevel: st.gradeLevels?.name || '-',
        className: st.classes?.name || '-',
        status: st.status || 'Active',
        siblingRank: rank,
        academicAverage,
        attendanceRate,
        financial: {
          billed: studentBilled,
          paid: studentPaid,
          outstanding: studentOutstanding,
          siblingDiscountAmount,
          siblingDiscountPercent,
        },
      };
    });

    // 5. Compute Consolidated Financial Totals & Aging Buckets
    const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
    const totalOutstanding = invoices.reduce((sum, inv) => sum + Math.max(0, Number(inv.balanceAmount || 0)), 0);

    const siblingAdjustmentsList = adjustments.filter(
      (adj) =>
        adj.type === 'Credit' &&
        (adj.reason.toLowerCase().includes('sibling') ||
          (adj.auditMeta && (adj.auditMeta as any).appliedRule?.includes('SIBLING'))),
    );
    const totalSiblingDiscounts = siblingAdjustmentsList.reduce(
      (sum, adj) => sum + Number(adj.amount || 0),
      0,
    );

    const totalWalletBalance = sortedStudentLinks.reduce((sum, l) => {
      const balance = l.students?.studentWallets?.balance;
      return sum + (balance ? Number(balance) : 0);
    }, 0);

    // Aging from obligations (installment balances), school timezone:
    // current = due today/future or overdue by at most 30 days.
    const win = await schoolWindowFor(this.prisma, schoolId);
    const agingBuckets: FamilyAgingBucketsDto = {
      current: 0,
      days30To60: 0,
      days60To90: 0,
      days90Plus: 0,
    };
    let familyOverdueTotal = 0;
    let familyDueTodayTotal = 0;
    if (studentIds.length) {
      const obligationRows: any[] = await this.prisma.$queryRaw(Prisma.sql`
        SELECT o.amount, o."dueDate" FROM (${obligationsSql({ schoolId, studentIds })}) o`);
      for (const row of obligationRows) {
        const amount = Number(row.amount || 0);
        const diffDays = Math.floor(
          (win.dateOnly.getTime() - new Date(row.dueDate).getTime()) / 86400000,
        );
        if (diffDays > 0) familyOverdueTotal += amount;
        if (diffDays === 0) familyDueTodayTotal += amount;
        if (diffDays <= 30) agingBuckets.current += amount;
        else if (diffDays <= 60) agingBuckets.days30To60 += amount;
        else if (diffDays <= 90) agingBuckets.days60To90 += amount;
        else agingBuckets.days90Plus += amount;
      }
    }
    const familyStudentCredit = (
      await Promise.all(studentIds.map((id) => studentCreditTotal(this.prisma, schoolId, id)))
    ).reduce((sum, value) => sum + value, 0);

    // Format invoices and payments summary
    const studentNameMap = new Map<string, string>();
    const studentCodeMap = new Map<string, string>();
    sortedStudentLinks.forEach((l) => {
      if (l.students) {
        studentNameMap.set(l.students.id, l.students.users?.fullName || 'Child');
        studentCodeMap.set(l.students.id, l.students.studentCode);
      }
    });

    const invoiceSummaries: FamilyInvoiceSummaryItemDto[] = invoices.slice(0, 15).map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      studentName: studentNameMap.get(inv.studentId) || 'Child',
      studentCode: studentCodeMap.get(inv.studentId) || null,
      title: inv.title,
      totalAmount: Number(inv.totalAmount),
      paidAmount: Number(inv.paidAmount),
      balanceAmount: Number(inv.balanceAmount),
      status: inv.status,
      dueDate: inv.dueDate.toISOString().slice(0, 10),
    }));

    const paymentSummaries: FamilyPaymentSummaryItemDto[] = payments.slice(0, 15).map((pmt) => ({
      id: pmt.id,
      receiptNumber: pmt.receiptNumber,
      studentName: studentNameMap.get(pmt.studentId) || 'Child',
      studentCode: studentCodeMap.get(pmt.studentId) || null,
      amount: Number(pmt.amount),
      paymentDate: pmt.paymentDate.toISOString().slice(0, 10),
      method: pmt.method,
    }));

    const siblingDiscounts: FamilySiblingDiscountItemDto[] = siblingAdjustmentsList.map((adj) => {
      const targetInvoice = invoices.find((inv) => inv.id === adj.invoiceId);
      const child = children.find((c) => c.studentId === adj.studentId);
      const meta = (adj.auditMeta as any) || {};

      return {
        adjustmentId: adj.id,
        studentId: adj.studentId,
        studentName: studentNameMap.get(adj.studentId) || 'Child',
        studentCode: studentCodeMap.get(adj.studentId) || null,
        invoiceNumber: targetInvoice?.invoiceNumber || '-',
        siblingRank: meta.siblingRank || child?.siblingRank || 2,
        discountPercent: meta.discountPercent || (child?.financial?.siblingDiscountPercent ?? 10),
        discountAmount: Number(adj.amount),
        effectiveDate: adj.effectiveDate.toISOString().slice(0, 10),
      };
    });

    // 6. Determine Financial Standing & Family Status
    let financialStanding: 'GOOD_STANDING' | 'PENDING' | 'OVERDUE' | 'DEFAULT' = 'GOOD_STANDING';
    if (agingBuckets.days90Plus > 0) {
      financialStanding = 'DEFAULT';
    } else if (agingBuckets.days60To90 > 0 || agingBuckets.days30To60 > 0) {
      financialStanding = 'OVERDUE';
    } else if (agingBuckets.current > 0 || totalOutstanding > 0) {
      financialStanding = 'PENDING';
    }

    let familyStatus: 'VIP' | 'NORMAL' | 'AT_RISK' = 'NORMAL';
    const hasLowAttendance = children.some((c) => c.attendanceRate < 80);
    const hasAcademicFailures = children.some((c) => c.academicAverage < 50);

    if (financialStanding === 'DEFAULT' || (hasLowAttendance && hasAcademicFailures)) {
      familyStatus = 'AT_RISK';
    } else if (sortedStudentLinks.length >= 3 && financialStanding === 'GOOD_STANDING') {
      familyStatus = 'VIP';
    }

    const familyIdentity: FamilyIdentityDto = {
      id: parentRecord.id,
      userId: parentRecord.userId,
      fullName: parentRecord.users?.fullName || 'Parent Account',
      nameAr: parentRecord.users?.nameAr,
      email: parentRecord.users?.email,
      phone: parentRecord.users?.phone,
      avatar: parentRecord.users?.avatar,
      relationship: parentRecord.relationship || 'Guardian',
      nationalId: (parentRecord.users as any)?.nationalId || null,
      address: (parentRecord.users as any)?.address || null,
      status: familyStatus,
      financialStanding,
      totalChildrenCount: parentStudentLinks.length,
      activeChildrenCount: sortedStudentLinks.length,
    };

    // 7. Evaluate Parent Engagement, Health Radar, and Relationship Signals
    const engagementContext = {
      parentUserId,
      parentId: parentRecord.id,
      schoolId,
      studentIds,
      totalBilled,
      totalPaid,
      totalOutstanding,
      totalSiblingDiscounts,
      agingBuckets,
      childrenMetrics: children.map((c) => ({
        studentId: c.studentId,
        fullName: c.fullName,
        academicAverage: c.academicAverage,
        attendanceRate: c.attendanceRate,
      })),
    };

    const {
      engagement,
      healthRadar,
      opportunities,
      risks: engagementRisks,
      engagementTimeline,
    } = await this.parentEngagementService.evaluateParentEngagement(engagementContext);

    // 8. Synthesize Actionable Risk Center Items
    const risks: FamilyRiskItemDto[] = [];

    if (agingBuckets.days90Plus > 0 || agingBuckets.days60To90 > 0) {
      risks.push({
        id: 'risk-overdue-balance',
        domain: 'FINANCE',
        severity: 'CRITICAL',
        title: 'Severe Tuition Delinquency',
        titleAr: 'متأخرات رسوم دراسية حرجة',
        explanation: `Family has ${Number(agingBuckets.days90Plus + agingBuckets.days60To90).toLocaleString()} ${currency} overdue for more than 60 days. Immediate financial reconciliation required.`,
        explanationAr: `العائلة لديها متأخرات تتجاوز 60 يوماً بقيمة ${Number(agingBuckets.days90Plus + agingBuckets.days60To90).toLocaleString()} ${currency}. تتطلب تسوية ومتابعة فورية.`,
        ctaLabel: 'Issue Payment Reminder',
        ctaLabelAr: 'إرسال تذكير بالسداد',
        ctaHref: `/admin/fees-finance/payments`,
      });
    } else if (totalOutstanding > 0) {
      risks.push({
        id: 'risk-pending-balance',
        domain: 'FINANCE',
        severity: 'WARNING',
        title: 'Pending Tuition Balance',
        titleAr: 'رسوم دراسية مستحقة',
        explanation: `Total outstanding balance is ${totalOutstanding.toLocaleString()} ${currency} across ${sortedStudentLinks.length} children.`,
        explanationAr: `إجمالي الرصيد المتبقي ${totalOutstanding.toLocaleString()} ${currency} لعدد ${sortedStudentLinks.length} أبناء.`,
        ctaLabel: 'View Invoices',
        ctaLabelAr: 'عرض الفواتير',
        ctaHref: `/admin/fees-finance`,
      });
    }

    const truancyChild = children.find((c) => c.attendanceRate < 80);
    if (truancyChild) {
      risks.push({
        id: 'risk-attendance-alert',
        domain: 'ATTENDANCE',
        severity: 'WARNING',
        title: `Truancy Warning: ${truancyChild.fullName}`,
        titleAr: `تنبيه انخفاض الحضور: ${truancyChild.nameAr || truancyChild.fullName}`,
        explanation: `Attendance rate dropped to ${truancyChild.attendanceRate}%. Sibling household attendance monitoring recommended.`,
        explanationAr: `انخفضت نسبة الحضور إلى ${truancyChild.attendanceRate}%. يوصى بمتابعة حضور الأسرة.`,
        ctaLabel: 'Open Student 360',
        ctaLabelAr: 'فتح ملف الطالب 360',
        ctaHref: `/admin/students/${truancyChild.studentId}`,
      });
    }

    // Merge engagement risks
    risks.push(...engagementRisks);

    // 9. Build Chronological Multi-Domain Timeline
    const timelineEvents: FamilyTimelineItemDto[] = [];

    // Financial events
    payments.forEach((pmt) => {
      timelineEvents.push({
        id: `timeline-pmt-${pmt.id}`,
        category: 'FINANCE',
        title: `Payment Received: ${Number(pmt.amount).toLocaleString()} ${currency}`,
        titleAr: `سداد رسوم: ${Number(pmt.amount).toLocaleString()} ${currency}`,
        description: `Receipt #${pmt.receiptNumber} recorded via ${pmt.method} for ${studentNameMap.get(pmt.studentId) || 'Child'}.`,
        descriptionAr: `سند قبض رقم #${pmt.receiptNumber} عبر ${pmt.method} للطالب ${studentNameMap.get(pmt.studentId) || 'الابن'}.`,
        timestamp: pmt.paymentDate.toISOString(),
      });
    });

    siblingAdjustmentsList.forEach((adj) => {
      timelineEvents.push({
        id: `timeline-adj-${adj.id}`,
        category: 'FINANCE',
        title: `Sibling Discount Applied: -${Number(adj.amount).toLocaleString()} ${currency}`,
        titleAr: `تطبيق خصم الأخوة: -${Number(adj.amount).toLocaleString()} ${currency}`,
        description: `${adj.reason} applied to invoice for ${studentNameMap.get(adj.studentId) || 'Child'}.`,
        descriptionAr: `تم قيد الخصم لفاتورة الطالب ${studentNameMap.get(adj.studentId) || 'الابن'}.`,
        timestamp: adj.effectiveDate.toISOString(),
      });
    });

    // Enrollment events
    sortedStudentLinks.forEach((l) => {
      if (l.students) {
        timelineEvents.push({
          id: `timeline-enroll-${l.students.id}`,
          category: 'ADMINISTRATIVE',
          title: `Student Enrolled: ${l.students.users?.fullName}`,
          titleAr: `قيد طالب: ${l.students.users?.nameAr || l.students.users?.fullName}`,
          description: `Assigned to ${l.students.gradeLevels?.name || 'Grade Level'} — ${l.students.classes?.name || 'Class'}.`,
          descriptionAr: `المرحلة: ${l.students.gradeLevels?.name || '-'} — الفصل: ${l.students.classes?.name || '-'}.`,
          timestamp: (l.students.createdAt || new Date()).toISOString(),
        });
      }
    });

    // Merge engagement timeline (complaints, absence requests, RSVPs)
    timelineEvents.push(...engagementTimeline);

    // Sort timeline events descending
    const sortedTimeline = timelineEvents
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 40);

    const response: FamilyIntelligenceResponseDto = {
      family: familyIdentity,
      engagement,
      healthRadar,
      opportunities,
      children,
      financial: {
        currency,
        totalBilled,
        totalPaid,
        totalOutstanding,
        totalOutstandingLabelAr: 'إجمالي المستحق على الأبناء (كل السنوات، أرصدة موجبة فقط)',
        overdueTotal: Math.round(familyOverdueTotal * 100) / 100,
        overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
        dueTodayTotal: Math.round(familyDueTodayTotal * 100) / 100,
        studentCreditTotal: familyStudentCredit,
        studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
        totalSiblingDiscounts,
        totalWalletBalance,
        agingBuckets,
        invoices: invoiceSummaries,
        payments: paymentSummaries,
        isMasked: false,
      },
      siblingDiscounts,
      risks,
      timeline: sortedTimeline,
    };

    // Cache response
    await this.cacheManager.set(cacheKey, response, this.CACHE_TTL_MS);

    return this.applyRoleMasking(response, userRoles);
  }

  /**
   * Apply role-based data masking (e.g. teachers see academic data, but financial totals are masked)
   */
  private applyRoleMasking(
    data: FamilyIntelligenceResponseDto,
    userRoles: string[],
  ): FamilyIntelligenceResponseDto {
    const isTeacherOnly =
      userRoles.includes('TEACHER') &&
      !userRoles.includes('ADMIN') &&
      !userRoles.includes('PRINCIPAL') &&
      !userRoles.includes('ACCOUNTANT') &&
      !userRoles.includes('OWNER');

    if (!isTeacherOnly) {
      return data;
    }

    return {
      ...data,
      children: data.children.map((c) => ({
        ...c,
        financial: {
          billed: 0,
          paid: 0,
          outstanding: 0,
          siblingDiscountAmount: 0,
          siblingDiscountPercent: 0,
        },
      })),
      financial: {
        ...data.financial,
        totalBilled: 0,
        totalPaid: 0,
        totalOutstanding: 0,
        overdueTotal: 0,
        dueTodayTotal: 0,
        studentCreditTotal: 0,
        totalSiblingDiscounts: 0,
        totalWalletBalance: 0,
        agingBuckets: {
          current: 0,
          days30To60: 0,
          days60To90: 0,
          days90Plus: 0,
        },
        invoices: [],
        payments: [],
        isMasked: true,
      },
      siblingDiscounts: [],
      risks: data.risks.filter((r) => r.domain !== 'FINANCE'),
      timeline: data.timeline.filter((t) => t.category !== 'FINANCE'),
    };
  }
}
