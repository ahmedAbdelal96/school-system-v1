import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  ParentEngagementScoreDto,
  FamilyHealthRadarDto,
  FamilyHealthDimensionDto,
  FamilyRetentionOpportunityDto,
  FamilyRiskItemDto,
  FamilyTimelineItemDto,
} from '../dto/family-intelligence.dto';

export interface EngagementInputContext {
  parentUserId: string;
  parentId: string;
  schoolId: string;
  studentIds: string[];
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  totalSiblingDiscounts: number;
  agingBuckets: {
    current: number;
    days30To60: number;
    days60To90: number;
    days90Plus: number;
  };
  childrenMetrics: Array<{
    studentId: string;
    fullName: string;
    academicAverage: number;
    attendanceRate: number;
  }>;
}

@Injectable()
export class ParentEngagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(ParentEngagementService.name);
  }

  /**
   * Compute multi-dimensional Parent Engagement Score, Health Radar, Risk Signals, Opportunities, and Timeline Items
   */
  async evaluateParentEngagement(context: EngagementInputContext): Promise<{
    engagement: ParentEngagementScoreDto;
    healthRadar: FamilyHealthRadarDto;
    opportunities: FamilyRetentionOpportunityDto[];
    risks: FamilyRiskItemDto[];
    engagementTimeline: FamilyTimelineItemDto[];
  }> {
    const { parentUserId, parentId, schoolId, studentIds, totalOutstanding, agingBuckets, childrenMetrics } =
      context;

    // 1. Fetch communication, complaints, absence requests, and events data in parallel
    const [notifications, readAnnouncements, eventRsvps, complaints, absenceRequests] = await Promise.all([
      this.prisma.userNotifications.findMany({
        where: {
          schoolId,
          userId: parentUserId,
          inAppVisible: true,
          isSent: true,
        },
        select: {
          id: true,
          isRead: true,
          readAt: true,
          type: true,
          title: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.announcementReadStatus.findMany({
        where: {
          schoolId,
          userId: parentUserId,
        },
        select: {
          id: true,
          announcementId: true,
          readAt: true,
        },
      }),
      this.prisma.eventRsvps.findMany({
        where: {
          schoolId,
          userId: parentUserId,
        },
        include: {
          event: true,
        },
        orderBy: { respondedAt: 'desc' },
      }),
      this.prisma.complaints.findMany({
        where: {
          schoolId,
          createdByUserId: parentUserId,
        },
        include: {
          category: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      studentIds.length > 0
        ? this.prisma.absenceRequests.findMany({
            where: {
              schoolId,
              studentId: { in: studentIds },
            },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve([] as any[]),
    ]);

    // -------------------------------------------------------------
    // Dimension 1: Communication (Weight: 25%)
    // -------------------------------------------------------------
    let commScore = 85; // baseline
    if (notifications.length > 0) {
      const readCount = notifications.filter((n) => n.isRead).length;
      const notifReadRate = Math.round((readCount / notifications.length) * 100);
      const announcementBonus = Math.min(20, readAnnouncements.length * 5);
      commScore = Math.min(100, Math.round(notifReadRate * 0.8 + announcementBonus));
    } else if (readAnnouncements.length > 0) {
      commScore = Math.min(100, 80 + readAnnouncements.length * 5);
    }

    // -------------------------------------------------------------
    // Dimension 2: Academic Involvement (Weight: 25%)
    // -------------------------------------------------------------
    const avgAttendance =
      childrenMetrics.length > 0
        ? Math.round(
            childrenMetrics.reduce((sum, c) => sum + c.attendanceRate, 0) / childrenMetrics.length,
          )
        : 95;
    const avgAcademic =
      childrenMetrics.length > 0
        ? Math.round(
            childrenMetrics.reduce((sum, c) => sum + c.academicAverage, 0) / childrenMetrics.length,
          )
        : 85;
    const absenceFilingBonus = absenceRequests.length > 0 ? 5 : 0;
    const academicScore = Math.min(
      100,
      Math.max(0, Math.round(avgAttendance * 0.4 + avgAcademic * 0.5 + absenceFilingBonus)),
    );

    // -------------------------------------------------------------
    // Dimension 3: Financial Reliability (Weight: 25%)
    // -------------------------------------------------------------
    let financialScore = 100;
    if (agingBuckets.days90Plus > 0) {
      financialScore = 20;
    } else if (agingBuckets.days60To90 > 0) {
      financialScore = 45;
    } else if (agingBuckets.days30To60 > 0) {
      financialScore = 65;
    } else if (agingBuckets.current > 0 || totalOutstanding > 0) {
      financialScore = 85;
    }

    // -------------------------------------------------------------
    // Dimension 4: School Participation (Weight: 15%)
    // -------------------------------------------------------------
    let participationScore = 75;
    if (eventRsvps.length > 0) {
      const positiveRsvps = eventRsvps.filter(
        (r) => r.rsvpStatus === 'Going' || r.rsvpStatus === 'Waitlist',
      ).length;
      participationScore = Math.min(100, 70 + positiveRsvps * 15);
    }

    // -------------------------------------------------------------
    // Dimension 5: Satisfaction & Sentiment (Weight: 10%)
    // -------------------------------------------------------------
    let satisfactionScore = 95;
    if (complaints.length > 0) {
      const unresolvedComplaints = complaints.filter(
        (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW',
      );
      if (unresolvedComplaints.length > 0) {
        // Check if old unresolved
        const now = new Date();
        const hasAgingComplaint = unresolvedComplaints.some(
          (c) => (now.getTime() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60 * 24) > 14,
        );
        satisfactionScore = hasAgingComplaint ? 40 : 60;
      } else {
        satisfactionScore = 85;
      }
    }

    // -------------------------------------------------------------
    // Overall Weighted Score (0-100)
    // -------------------------------------------------------------
    const overallScore = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          commScore * 0.25 +
            academicScore * 0.25 +
            financialScore * 0.25 +
            participationScore * 0.15 +
            satisfactionScore * 0.1,
        ),
      ),
    );

    const status: 'HIGH' | 'MEDIUM' | 'LOW' =
      overallScore >= 80 ? 'HIGH' : overallScore >= 55 ? 'MEDIUM' : 'LOW';

    // -------------------------------------------------------------
    // Engagement Signals
    // -------------------------------------------------------------
    const signals: string[] = [];
    const signalsAr: string[] = [];

    if (commScore < 60) {
      signals.push('Low communication engagement: low notification read rate');
      signalsAr.push('انخفاض التفاعل مع الإشعارات وقنوات التواصل المدرسي');
    }
    if (financialScore < 50) {
      signals.push('Overdue tuition balance requiring financial reconciliation');
      signalsAr.push('متأخرات رسوم دراسية تتطلب متابعة مالية عاجلة');
    }
    if (satisfactionScore < 65) {
      signals.push('Pending unresolved complaint requiring administrative attention');
      signalsAr.push('توجد شكوى معلقة بانتظار المتابعة الإدارية');
    }
    if (avgAttendance < 80) {
      signals.push('Household student attendance below institution benchmark');
      signalsAr.push('معدل حضور الأبناء أقل من المعدل المستهدف للمدرسة');
    }
    if (overallScore >= 85) {
      signals.push('High-engagement partner family with exemplary participation');
      signalsAr.push('شراكة أسرية متميزة وتفاعل مؤسسي عالي');
    }

    // -------------------------------------------------------------
    // Health Radar Dimensions
    // -------------------------------------------------------------
    const getStatus = (score: number): 'EXCELLENT' | 'GOOD' | 'NEEDS_ATTENTION' | 'CRITICAL' => {
      if (score >= 85) return 'EXCELLENT';
      if (score >= 70) return 'GOOD';
      if (score >= 50) return 'NEEDS_ATTENTION';
      return 'CRITICAL';
    };

    const dimensions: FamilyHealthDimensionDto[] = [
      {
        key: 'communication',
        label: 'Communication & Notices',
        labelAr: 'التواصل والإشعارات',
        score: commScore,
        maxScore: 100,
        status: getStatus(commScore),
      },
      {
        key: 'academic',
        label: 'Academic Involvement',
        labelAr: 'المتابعة الأكاديمية',
        score: academicScore,
        maxScore: 100,
        status: getStatus(academicScore),
      },
      {
        key: 'financial',
        label: 'Financial Reliability',
        labelAr: 'الانتظام المالي',
        score: financialScore,
        maxScore: 100,
        status: getStatus(financialScore),
      },
      {
        key: 'participation',
        label: 'School Participation',
        labelAr: 'المشاركة المدرسية',
        score: participationScore,
        maxScore: 100,
        status: getStatus(participationScore),
      },
      {
        key: 'satisfaction',
        label: 'Family Satisfaction',
        labelAr: 'رضا الأسرة والملاحظات',
        score: satisfactionScore,
        maxScore: 100,
        status: getStatus(satisfactionScore),
      },
    ];

    // -------------------------------------------------------------
    // Additional Risk Alerts (Complaint & Disengagement Risks)
    // -------------------------------------------------------------
    const risks: FamilyRiskItemDto[] = [];

    const unresolvedComplaints = complaints.filter(
      (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW',
    );
    if (unresolvedComplaints.length > 0) {
      const topComplaint = unresolvedComplaints[0];
      risks.push({
        id: `risk-complaint-${topComplaint.id}`,
        domain: 'COMPLAINTS',
        severity: 'WARNING',
        title: `Unresolved Parent Grievance: ${topComplaint.subject}`,
        titleAr: `شكوى أسرية قيد المراجعة: ${topComplaint.subject}`,
        explanation: `Grievance in "${topComplaint.category?.name || 'General'}" has been pending without final resolution. Rapid resolution prevents retention risks.`,
        explanationAr: `الشكوى ضمن تصنيف "${topComplaint.category?.nameAr || 'عام'}" ما زالت قيد المراجعة، يوصى بالمعالجة السريعة للحفاظ على رضا الأسرة.`,
        ctaLabel: 'Review Complaint',
        ctaLabelAr: 'مراجعة الشكوى',
        ctaHref: `/admin/complaints`,
      });
    }

    if (commScore < 50 && notifications.length >= 5) {
      risks.push({
        id: 'risk-parent-engagement-drop',
        domain: 'ENGAGEMENT',
        severity: 'WARNING',
        title: 'Communication Disengagement Signal',
        titleAr: 'مؤشر انقطاع التواصل مع ولي الأمر',
        explanation: 'Parent has not opened recent school broadcasts or official notifications. Direct SMS or phone outreach recommended.',
        explanationAr: 'لم يقم ولي الأمر بفتح الإشعارات الرسمية الحديثة. يوصى بالتواصل المباشر هاتفياً أو عبر الرسائل النصية.',
        ctaLabel: 'Send Notice',
        ctaLabelAr: 'إرسال إشعار',
        ctaHref: `/admin/announcements`,
      });
    }

    // -------------------------------------------------------------
    // Retention Opportunities
    // -------------------------------------------------------------
    const opportunities: FamilyRetentionOpportunityDto[] = [];

    if (childrenMetrics.length >= 2 && overallScore >= 80 && financialScore >= 85) {
      opportunities.push({
        id: `opp-vip-${parentId}`,
        tier: 'VIP_RETENTION',
        title: 'VIP Family Retention & Advisory Invitation',
        titleAr: 'عائلة نموذجية: دعوة لمجلس أولياء الأمور الاستشاري',
        rationale: `Family has ${childrenMetrics.length} enrolled students with strong engagement (${overallScore}%) and timely fee settlement. Candidate for executive school advisory board.`,
        rationaleAr: `العائلة لديها ${childrenMetrics.length} طلاب مسجلين مع مؤشر تفاعل ممتاز (${overallScore}%) وانتظام مالي كامل. مرشح لمجلس أولياء الأمور الاستشاري.`,
        actionLabel: 'Invite to Advisory Board',
        actionLabelAr: 'دعوة للمجلس الاستشاري',
        actionUrl: `/admin/events`,
      });
    }

    if (childrenMetrics.length === 1 && overallScore >= 80 && academicScore >= 85) {
      opportunities.push({
        id: `opp-sibling-enroll-${parentId}`,
        tier: 'SIBLING_ENROLLMENT',
        title: 'Sibling Enrollment Outreach Opportunity',
        titleAr: 'فرصة استقطاب وتسجيل أشقاء جدد',
        rationale: 'High academic satisfaction and portal engagement. Proactively invite family to enroll siblings with preferential admission.',
        rationaleAr: 'تفاعل ممتاز ورضا أكاديمي مرتفع. يوصى بالتواصل الاستباقي لتقديم الأولوية لتسجيل الأشقاء.',
        actionLabel: 'Send Admission Invite',
        actionLabelAr: 'إرسال دعوة تسجيل',
        actionUrl: `/admin/students`,
      });
    }

    if (childrenMetrics.length >= 2 && context.totalSiblingDiscounts === 0) {
      opportunities.push({
        id: `opp-sibling-discount-${parentId}`,
        tier: 'SIBLING_ENROLLMENT',
        title: 'Automated Sibling Policy Enrollment',
        titleAr: 'إدراج في سياسة خصم الأخوة',
        rationale: `Family has ${childrenMetrics.length} active children enrolled without sibling discount credits applied yet.`,
        rationaleAr: `يوجد ${childrenMetrics.length} طلاب مسجلين للعائلة دون تطبيق خصم الأخوة المعتمد.`,
        actionLabel: 'Review Sibling Policy',
        actionLabelAr: 'مراجعة سياسة الأخوة',
        actionUrl: `/admin/fees-finance/sibling-policy`,
      });
    }

    // -------------------------------------------------------------
    // Additional Multi-Domain Timeline Events
    // -------------------------------------------------------------
    const engagementTimeline: FamilyTimelineItemDto[] = [];

    // Complaints events
    complaints.forEach((cmp) => {
      engagementTimeline.push({
        id: `timeline-cmp-${cmp.id}`,
        category: 'COMPLAINTS',
        title: `Complaint Submitted: ${cmp.subject}`,
        titleAr: `تم تقديم شكوى: ${cmp.subject}`,
        description: `Category: ${cmp.category?.name || 'General'} (Status: ${cmp.status})`,
        descriptionAr: `التصنيف: ${cmp.category?.nameAr || 'عام'} (الحالة: ${cmp.status})`,
        timestamp: cmp.createdAt.toISOString(),
      });
    });

    // Absence request events
    absenceRequests.forEach((abs) => {
      engagementTimeline.push({
        id: `timeline-abs-${abs.id}`,
        category: 'ATTENDANCE',
        title: `Absence Request Filed (${abs.type})`,
        titleAr: `طلب استئذان / غياب (${abs.type})`,
        description: `Reason: ${abs.reason} (Status: ${abs.status})`,
        descriptionAr: `السبب: ${abs.reason} (الحالة: ${abs.status})`,
        timestamp: abs.createdAt.toISOString(),
      });
    });

    // Event RSVPs
    eventRsvps.forEach((rsvp) => {
      if (rsvp.event) {
        engagementTimeline.push({
          id: `timeline-rsvp-${rsvp.id}`,
          category: 'EVENTS',
          title: `Event RSVP: ${rsvp.event.title} (${rsvp.rsvpStatus})`,
          titleAr: `تأكيد حضور فعالية: ${rsvp.event.titleAr || rsvp.event.title} (${rsvp.rsvpStatus})`,
          description: `Attendees: ${rsvp.attendeesCount} | Responded on ${new Date(rsvp.respondedAt).toLocaleDateString()}`,
          descriptionAr: `عدد الحضور: ${rsvp.attendeesCount}`,
          timestamp: rsvp.respondedAt.toISOString(),
        });
      }
    });

    return {
      engagement: {
        familyId: parentId,
        engagementScore: overallScore,
        status,
        signals,
        signalsAr,
      },
      healthRadar: {
        dimensions,
        relationshipIndex: overallScore,
      },
      opportunities,
      risks,
      engagementTimeline,
    };
  }
}
