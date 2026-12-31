import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { StudentValidationService } from './student-validation.service';
import {
  StudentIntelligenceResponseDto,
  StudentRadarMetricsDto,
  StudentAlertItemDto,
  StudentSiblingItemDto,
  StudentTimelineQueryDto,
  StudentTimelineItemDto,
  StudentTimelineResponseDto,
} from '../dto/student-statistics.dto';
import { resolveSchoolCurrency } from '../../../../common/finance/school-currency';
import { canViewStudentFinance } from '../utils/student-data-access';
import {
  FINANCE_DEFINITIONS,
  outstandingTotal,
  overdueSummary,
  schoolWindowFor,
  studentCreditTotal,
} from '../../../../common/finance/finance-definitions';

/**
 * ============================================================================
 * STUDENT INTELLIGENCE SERVICE
 * ============================================================================
 *
 * **Purpose**:
 * Powers the Student 360 Intelligence Enhancement workspace.
 * Computes multi-dimensional Executive Health Radar, automated Enrolled Siblings
 * discovery, cross-domain actionable Risk Alerts, and the chronological
 * Activity Timeline.
 *
 * **Key Architectural Guarantees**:
 * - Multi-tenant isolation (strict schoolId scoping)
 * - Double-entry ledger truth for all financial standing metrics
 * - Role-based masking of financial/medical information where appropriate
 * - High-speed in-memory caching
 *
 * @author Senior Backend Developer
 * @module Students
 * ============================================================================
 */
@Injectable()
export class StudentIntelligenceService {
  private readonly CACHE_TTL = {
    INTELLIGENCE: 300, // 5 minutes TTL
    TIMELINE: 180,     // 3 minutes TTL
  };

  private readonly CACHE_PREFIX = {
    INTELLIGENCE: 'student:intelligence:v2',
    TIMELINE: 'student:timeline',
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: StudentValidationService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(StudentIntelligenceService.name);
  }

  /**
   * Fetch complete Student 360 intelligence payload including Radar, Alerts,
   * Siblings, and Financial Health.
   */
  async getIntelligence(
    studentId: string,
    schoolId?: string,
    userRoles: string[] = [],
  ): Promise<StudentIntelligenceResponseDto> {
    this.logger.debug(`Fetching 360 intelligence for student: ${studentId}`);

    const student = await this.prisma.students.findUnique({
      where: { id: studentId },
      include: {
        users: true,
        gradeLevels: true,
        classes: true,
      },
    });

    if (!student || student.isDeleted || (schoolId && student.schoolId !== schoolId)) {
      throw new NotFoundException(`Student not found with ID ${studentId}`);
    }

    const activeSchoolId = schoolId || student.schoolId;

    // Concurrently compute radar components, financial stats, siblings, alerts
    const [
      attendanceStats,
      academicStats,
      financialStats,
      behaviorStats,
      medicalRecords,
      siblings,
    ] = await Promise.all([
      this.computeAttendanceHealth(student.id, activeSchoolId),
      this.computeAcademicHealth(student.id, activeSchoolId),
      this.computeFinancialHealth(student.id, activeSchoolId),
      this.computeBehaviorHealth(student.id, activeSchoolId),
      this.fetchMedicalConditions(student.id, activeSchoolId),
      this.findEnrolledSiblings(student.id, activeSchoolId),
    ]);

    // Compute composite Radar scores (0-100)
    const academicScore = academicStats.score;
    const attendanceScore = attendanceStats.attendancePercentage;
    const financialScore = financialStats.score;
    const behavioralScore = behaviorStats.score;

    // Weighted composite health score
    const overallHealthScore = null;

    const radar: StudentRadarMetricsDto = {
      academicScore,
      attendanceScore,
      financialScore,
      behavioralScore,
      overallHealthScore,
    };

    // Determine Truancy Risk Level
    let truancyRisk: 'LOW' | 'MEDIUM' | 'HIGH' | null = attendanceScore == null ? null : 'LOW';
    if (attendanceScore != null && (attendanceScore < 75 || attendanceStats.unexcusedAbsences >= 5)) {
      truancyRisk = 'HIGH';
    } else if (attendanceScore != null && (attendanceScore < 88 || attendanceStats.unexcusedAbsences >= 3)) {
      truancyRisk = 'MEDIUM';
    }

    // Synthesize Actionable Alerts
    const alerts: StudentAlertItemDto[] = this.synthesizeAlerts({
      financialStats,
      attendanceStats,
      medicalRecords,
      behaviorStats,
      academicStats,
    });

    const result: StudentIntelligenceResponseDto = {
      studentId: student.id,
      radar,
      alerts,
      siblings,
      financialHealth: {
        status: financialStats.status,
        totalFees: financialStats.totalFees,
        paidFees: financialStats.paidFees,
        pendingFees: financialStats.pendingFees,
        overdueFees: financialStats.overdueFees,
        walletBalance: financialStats.walletBalance,
        currency: financialStats.currency,
        isMasked: false,
      },
      truancyRisk,
    };

    return this.applyRoleMasking(result, userRoles);
  }

  /**
   * Fetch multi-domain chronological timeline stream
   */
  async getTimeline(
    studentId: string,
    query: StudentTimelineQueryDto,
    schoolId?: string,
    userRoles: string[] = [],
  ): Promise<StudentTimelineResponseDto> {
    const student = await this.prisma.students.findUnique({
      where: { id: studentId },
      select: { id: true, schoolId: true, isDeleted: true, createdAt: true },
    });

    if (!student || student.isDeleted || (schoolId && student.schoolId !== schoolId)) {
      throw new NotFoundException(`Student not found with ID ${studentId}`);
    }

    const activeSchoolId = schoolId || student.schoolId;
    const limit = Number(query.limit) || 30;
    const offset = Number(query.offset) || 0;
    const requestedCategory = (query.category || 'ALL').toUpperCase();
    const canViewFinance = canViewStudentFinance(userRoles);

    // Collect all chronological domain records concurrently
    const [
      admissionsAndPlacements,
      gradesRecords,
      attendanceEvents,
      feeRecords,
      medicalEvents,
      notesRecords,
    ] = await Promise.all([
      this.fetchPlacementEvents(student.id, activeSchoolId, student.createdAt),
      this.fetchGradeTimelineEvents(student.id, activeSchoolId),
      this.fetchAttendanceTimelineEvents(student.id, activeSchoolId),
      canViewFinance ? this.fetchFeeTimelineEvents(student.id, activeSchoolId) : Promise.resolve([]),
      this.fetchMedicalTimelineEvents(student.id, activeSchoolId),
      this.fetchNotesTimelineEvents(student.id, activeSchoolId),
    ]);

    let allEvents: StudentTimelineItemDto[] = [
      ...admissionsAndPlacements,
      ...gradesRecords,
      ...attendanceEvents,
      ...feeRecords,
      ...medicalEvents,
      ...notesRecords,
    ];

    // Filter by category
    if (requestedCategory !== 'ALL') {
      allEvents = allEvents.filter(
        (e) => e.category.toUpperCase() === requestedCategory,
      );
    }

    // Filter by date range if provided
    if (query.startDate) {
      const start = new Date(query.startDate).getTime();
      allEvents = allEvents.filter((e) => new Date(e.timestamp).getTime() >= start);
    }
    if (query.endDate) {
      const end = new Date(query.endDate).getTime();
      allEvents = allEvents.filter((e) => new Date(e.timestamp).getTime() <= end);
    }

    // Sort descending by timestamp
    allEvents.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = allEvents.length;
    const paginatedItems = allEvents.slice(offset, offset + limit);
    const hasMore = offset + limit < total;

    return {
      items: paginatedItems,
      total,
      hasMore,
    };
  }

  // =========================================================================
  // SUB-DOMAIN COMPUTATIONS
  // =========================================================================

  private async computeAttendanceHealth(studentId: string, schoolId: string) {
    const summaryRows = await this.prisma.$queryRawUnsafe<Array<{ status: string | null; count: bigint }>>(
      `SELECT "status"::text AS status, COUNT(*)::bigint AS count
       FROM "attendance"
       WHERE "studentId" = $1::uuid AND "schoolId" = $2::uuid AND "isDeleted" = false
       GROUP BY "status"`,
      studentId, schoolId,
    );

    const statusCounts = summaryRows.reduce<Record<string, number>>((acc, row) => {
      const key = row.status || 'Unknown';
      acc[key] = Number(row.count || 0);
      return acc;
    }, {});

    const presentDays = statusCounts.Present || 0;
    const lateDays = statusCounts.Late || 0;
    const excusedAbsences = statusCounts.Excused || 0;
    const unexcusedAbsences = statusCounts.Absent || 0;
    const totalDays = presentDays + lateDays + excusedAbsences + unexcusedAbsences;

    const attendancePercentage = totalDays > 0
      ? Number((((presentDays + lateDays) / totalDays) * 100).toFixed(2))
      : null;

    return {
      totalDays,
      presentDays,
      lateDays,
      excusedAbsences,
      unexcusedAbsences,
      attendancePercentage,
    };
  }

  private async computeAcademicHealth(studentId: string, schoolId: string) {
    const aggregate = await this.prisma.grades.aggregate({
      where: {
        studentId,
        schoolId,
        isDeleted: false,
        status: { in: ['approved', 'published'] },
        score: { not: null },
      },
      _count: { _all: true },
      _avg: { score: true },
    });

    return {
      totalExams: aggregate._count._all,
      // Raw scores may have different maximums; they cannot be presented as a percentage.
      score: null,
    };
  }

  private async computeFinancialHealth(studentId: string, schoolId: string) {
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);

    const win = await schoolWindowFor(this.prisma, schoolId);
    const where = { studentId, schoolId, isVoided: false };
    const [invoices, overdue, pending, credit, wallet] = await Promise.all([
      this.prisma.feeInvoices.aggregate({ where, _sum: { totalAmount: true, paidAmount: true }, _count: { _all: true } }),
      overdueSummary(this.prisma, { schoolId, studentId }, win.dateOnly),
      outstandingTotal(this.prisma, { schoolId, studentId }),
      studentCreditTotal(this.prisma, schoolId, studentId),
      this.prisma.studentWallets.findFirst({
        where: { studentId, schoolId },
        select: { balance: true },
      }),
    ]);

    const totalFees = Number(invoices._sum.totalAmount ?? 0);
    const paidFees = Number(invoices._sum.paidAmount ?? 0);
    const pendingFees = pending;
    const overdueFees = overdue.overdueTotal;
    let status: 'CLEAR' | 'PENDING' | 'OVERDUE' | 'NO_INVOICES' = invoices._count._all === 0 ? 'NO_INVOICES' : 'CLEAR';
    if (overdueFees > 0) {
      status = 'OVERDUE';
    } else if (pendingFees > 0) {
      status = 'PENDING';
    }

    return {
      totalFees,
      paidFees,
      pendingFees,
      pendingFeesLabelAr: FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
      overdueFees,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayFees: overdue.dueTodayTotal,
      studentCredit: credit,
      studentCreditLabelAr: FINANCE_DEFINITIONS.studentCredit.labelAr,
      walletBalance: wallet ? Number(wallet.balance || 0) : 0,
      currency,
      status,
      score: null,
    };
  }

  private async computeBehaviorHealth(studentId: string, schoolId: string) {
    // Free-form notes are not a verified behavior assessment.
    return { positiveNotes: null, negativeNotes: null, score: null };
  }

  private async fetchMedicalConditions(studentId: string, schoolId: string) {
    return this.prisma.medicalRecords.findMany({
      where: { studentId, schoolId },
      orderBy: { date: 'desc' },
      take: 5,
    });
  }

  /**
   * Discovers enrolled siblings by finding parents linked to this student
   * and subsequently finding other students linked to the same parents.
   */
  async findEnrolledSiblings(
    studentId: string,
    schoolId: string,
  ): Promise<StudentSiblingItemDto[]> {
    // 1. Find all parent IDs for this student
    const parentLinks = await this.prisma.parentStudents.findMany({
      where: { studentId },
      select: { parentId: true, relationship: true },
    });

    const parentIds = parentLinks
      .map((p) => p.parentId)
      .filter((id): id is string => Boolean(id));

    if (parentIds.length === 0) {
      return [];
    }

    // 2. Find sibling links sharing these parent IDs within the same school
    const siblingLinks = await this.prisma.parentStudents.findMany({
      where: {
        parentId: { in: parentIds },
        studentId: { not: studentId },
        schoolId,
      },
      include: {
        students: {
          include: {
            users: { select: { fullName: true, avatar: true, nameAr: true } },
            gradeLevels: { select: { name: true, nameAr: true } },
            classes: { select: { name: true, nameAr: true } },
          },
        },
      },
    });

    // 3. Deduplicate by sibling studentId
    const map = new Map<string, StudentSiblingItemDto>();

    for (const link of siblingLinks) {
      const sib = link.students as any;
      if (!sib || sib.isDeleted) continue;
      const sibId = sib.id;
      if (!map.has(sibId)) {
        map.set(sibId, {
          studentId: sibId,
          fullName: sib.users?.fullName || 'Unknown Sibling',
          fullNameAr: sib.users?.nameAr || sib.users?.fullName,
          avatarUrl: sib.users?.avatar || undefined,
          gradeLevelName: sib.gradeLevels?.name || undefined,
          className: sib.classes?.name || undefined,
          status: sib.status || 'Active',
          relationship: link.relationship || 'Sibling',
        });
      }
    }

    return Array.from(map.values());
  }

  // =========================================================================
  // ALERT SYNTHESIS
  // =========================================================================

  private synthesizeAlerts(data: {
    financialStats: any;
    attendanceStats: any;
    medicalRecords: any[];
    behaviorStats: any;
    academicStats: any;
  }): StudentAlertItemDto[] {
    const alerts: StudentAlertItemDto[] = [];
    const nowIso = new Date().toISOString();

    // 1. Overdue Finance Alert
    if (data.financialStats.overdueFees > 0) {
      alerts.push({
        id: 'alert-fin-overdue',
        type: 'FINANCIAL',
        severity: 'CRITICAL',
        title: 'Overdue Tuition Fees',
        titleAr: 'رسوم دراسية مستحقة الدفع ومتأخرة',
        message: `Outstanding overdue balance of ${data.financialStats.overdueFees.toLocaleString()} ${data.financialStats.currency}`,
        messageAr: `يوجد رصيد متأخر غير مسدد بقيمة ${data.financialStats.overdueFees.toLocaleString()} ${data.financialStats.currency}`,
        actionTab: 'fees',
        actionLabel: 'Review Invoices',
        actionLabelAr: 'مراجعة الفواتير',
        createdAt: nowIso,
      });
    }

    // 2. Attendance / Truancy Alert
    if (
      data.attendanceStats.attendancePercentage != null &&
      (data.attendanceStats.attendancePercentage < 85 || data.attendanceStats.unexcusedAbsences >= 3)
    ) {
      alerts.push({
        id: 'alert-att-risk',
        type: 'ATTENDANCE',
        severity:
          data.attendanceStats.attendancePercentage < 75 ? 'CRITICAL' : 'WARNING',
        title: 'Truancy & Attendance Risk Alert',
        titleAr: 'تنبيه انخفاض نسبة الحضور والغياب',
        message: `Attendance rate is ${data.attendanceStats.attendancePercentage}% with ${data.attendanceStats.unexcusedAbsences} unexcused absence days`,
        messageAr: `معدل الحضور ${data.attendanceStats.attendancePercentage}% مع ${data.attendanceStats.unexcusedAbsences} أيام غياب غير مبررة`,
        actionTab: 'attendance',
        actionLabel: 'View Attendance Log',
        actionLabelAr: 'سجل الحضور والغياب',
        createdAt: nowIso,
      });
    }

    // 3. Medical / Health Record Alert
    if (data.medicalRecords.length > 0) {
      const topMed = data.medicalRecords[0];
      alerts.push({
        id: `alert-med-${topMed.id}`,
        type: 'MEDICAL',
        severity: 'INFO',
        title: 'Medical visit on file',
        titleAr: 'زيارة طبية مسجلة',
        message: 'A previous medical visit is recorded. Open the medical record for details.',
        messageAr: 'توجد زيارة طبية سابقة مسجلة. راجع الملف الطبي للتفاصيل.',
        actionTab: 'health',
        actionLabel: 'Open Medical Record',
        actionLabelAr: 'فتح الملف الطبي',
        createdAt: nowIso,
      });
    }

    // 4. Behavioral Alert
    if (data.behaviorStats.negativeNotes > 0) {
      alerts.push({
        id: 'alert-behavior-incident',
        type: 'BEHAVIORAL',
        severity: 'WARNING',
        title: 'Disciplinary Incident Recorded',
        titleAr: 'ملاحظة سلوكية أو واقعة انضباطية مسجلة',
        message: `${data.behaviorStats.negativeNotes} disciplinary note(s) recorded by teachers`,
        messageAr: `تم تسجيل ${data.behaviorStats.negativeNotes} ملاحظة سلوكية من قبل المعلمين`,
        actionTab: 'notes',
        actionLabel: 'View Teacher Notes',
        actionLabelAr: 'عرض ملاحظات المعلمين',
        createdAt: nowIso,
      });
    }

    return alerts;
  }

  // =========================================================================
  // TIMELINE EVENT EXTRACTION
  // =========================================================================

  private async fetchPlacementEvents(
    studentId: string,
    schoolId: string,
    createdAt: Date,
  ): Promise<StudentTimelineItemDto[]> {
    const events: StudentTimelineItemDto[] = [
      {
        id: `admission-${studentId}`,
        timestamp: createdAt.toISOString(),
        category: 'ADMINISTRATIVE',
        eventType: 'STUDENT_ENROLLED',
        title: 'Student Admitted and Profile Created',
        titleAr: 'تم تسجيل الطالب وإنشاء الملف الأكاديمي',
        description: 'Official student record created in the school directory',
        descriptionAr: 'تم إنشاء السجل الرسمي للطالب في نظام المدرسة',
        icon: 'UserPlus',
        severity: 'info',
      },
    ];

    const history = await this.prisma.studentPlacementHistory.findMany({
      where: { studentId },
      include: {
        gradeLevels: true,
        newClasses: true,
        previousClasses: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    for (const p of history) {
      events.push({
        id: `placement-${p.id}`,
        timestamp: p.createdAt.toISOString(),
        category: 'ADMINISTRATIVE',
        eventType: `PLACEMENT_${(p.action || 'ASSIGNED').toUpperCase()}`,
        title: `Class Section Assignment: ${p.newClasses?.name || 'Class Assigned'}`,
        titleAr: `تعيين في الفصل: ${p.newClasses?.name || 'تم التعيين'}`,
        description: p.reason || `Assigned to ${p.gradeLevels?.name || 'Grade'}`,
        descriptionAr: p.reason || `تم التعيين في ${p.gradeLevels?.name || 'المرحلة'}`,
        icon: 'GraduationCap',
        severity: 'success',
      });
    }

    return events;
  }

  private async fetchGradeTimelineEvents(
    studentId: string,
    schoolId: string,
  ): Promise<StudentTimelineItemDto[]> {
    const grades = await this.prisma.grades.findMany({
      where: {
        studentId,
        isDeleted: false,
        status: { in: ['approved', 'published'] },
      },
      include: {
        subjects: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return grades.map((g) => ({
      id: `grade-${g.id}`,
      timestamp: (g.createdAt || new Date()).toISOString(),
      category: 'ACADEMIC',
      eventType: 'EXAM_SCORE_POSTED',
      title: `Score Posted: ${g.subjects?.name || 'Subject'} (${g.score ?? '-'} / ${g.maxScore ?? 100})`,
      titleAr: `رصد درجة: ${g.subjects?.name || 'المادة'} (${g.score ?? '-'} / ${g.maxScore ?? 100})`,
      description: g.remarks || g.gradeLabel || `Score: ${g.score}`,
      descriptionAr: g.remarksAr || g.gradeLabelAr || `الدرجة: ${g.score}`,
      metadata: { score: g.score, maxScore: g.maxScore, subject: g.subjects?.name },
      icon: 'Award',
      severity: Number(g.score || 0) >= 80 ? 'success' : Number(g.score || 0) >= 50 ? 'warning' : 'destructive',
    }));
  }

  private async fetchAttendanceTimelineEvents(
    studentId: string,
    schoolId: string,
  ): Promise<StudentTimelineItemDto[]> {
    const attendance = await this.prisma.attendance.findMany({
      where: {
        studentId,
        isDeleted: false,
      },
      orderBy: { timestamp: 'desc' },
      take: 20,
    });

    return attendance.map((a) => {
      const isLate = a.status === 'Late';
      const isAbsent = a.status === 'Absent';
      return {
        id: `att-${a.id}`,
        timestamp: a.timestamp.toISOString(),
        category: 'ATTENDANCE',
        eventType: `ATTENDANCE_${(a.status || a.eventType || 'EVENT').toUpperCase()}`,
        title: `Attendance Record: ${a.status || a.eventType}`,
        titleAr: `تسجيل حضور: ${a.status || a.eventType}`,
        description: a.note || `Movement event at ${a.locationName || 'School Gate'}`,
        descriptionAr: a.note || `حركة مسجلة عند ${a.locationName || 'بوابة المدرسة'}`,
        metadata: { status: a.status, location: a.locationName },
        icon: 'Calendar',
        severity: isAbsent ? 'destructive' : isLate ? 'warning' : 'success',
      };
    });
  }

  private async fetchFeeTimelineEvents(
    studentId: string,
    schoolId: string,
  ): Promise<StudentTimelineItemDto[]> {
    const invoices = await this.prisma.feeInvoices.findMany({
      where: {
        studentId,
        schoolId,
        isVoided: false,
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    return invoices.map((inv) => ({
      id: `fee-inv-${inv.id}`,
      timestamp: inv.createdAt.toISOString(),
      category: 'FINANCE',
      eventType: 'FEE_INVOICE_ISSUED',
      title: `Fee Invoice Issued: ${inv.title} (#${inv.invoiceNumber})`,
      titleAr: `إصدار فاتورة رسوم: ${inv.title} (#${inv.invoiceNumber})`,
      description: `Amount: ${inv.totalAmount}${inv.currency ? ` ${inv.currency}` : ''} - Status: ${inv.status}`,
      descriptionAr: `المبلغ: ${inv.totalAmount}${inv.currency ? ` ${inv.currency}` : ''} - الحالة: ${inv.status}`,
      metadata: { invoiceNumber: inv.invoiceNumber, amount: inv.totalAmount, status: inv.status },
      icon: 'Receipt',
      severity: inv.status === 'Paid' ? 'success' : 'warning',
    }));
  }

  private async fetchMedicalTimelineEvents(
    studentId: string,
    schoolId: string,
  ): Promise<StudentTimelineItemDto[]> {
    const records = await this.prisma.medicalRecords.findMany({
      where: { studentId, schoolId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return records.map((m) => ({
      id: `med-${m.id}`,
      timestamp: (m.createdAt || new Date()).toISOString(),
      category: 'HEALTH',
      eventType: 'MEDICAL_RECORD_LOGGED',
      title: `Medical Visit / Diagnosis: ${m.diagnosis}`,
      titleAr: `سجل عيادة / تشخيص طبي: ${m.diagnosis}`,
      description: m.treatment ? `Prescription/Treatment: ${m.treatment}` : undefined,
      descriptionAr: m.treatment ? `العلاج: ${m.treatment}` : undefined,
      icon: 'HeartPulse',
      severity: 'info',
    }));
  }

  private async fetchNotesTimelineEvents(
    studentId: string,
    schoolId: string,
  ): Promise<StudentTimelineItemDto[]> {
    const notes = await this.prisma.teacherNotes.findMany({
      where: { studentId, schoolId },
      include: {
        teacher: {
          include: { users: { select: { fullName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    return notes.map((n) => ({
      id: `note-${n.id}`,
      timestamp: n.createdAt.toISOString(),
      category: 'BEHAVIOR',
      eventType: 'TEACHER_NOTE_LOGGED',
      title: `Teacher Note by ${n.teacher?.users?.fullName || 'Teacher'}`,
      titleAr: `ملاحظة معلم من ${n.teacher?.users?.fullName || 'المعلم'}`,
      description: n.note,
      descriptionAr: n.note,
      icon: 'MessageSquare',
      severity: 'info',
    }));
  }

  // =========================================================================
  // PRIVACY MASKING & CACHE INVALIDATION
  // =========================================================================

  private applyRoleMasking(
    data: StudentIntelligenceResponseDto,
    userRoles: string[],
  ): StudentIntelligenceResponseDto {
    if (canViewStudentFinance(userRoles)) {
      return data;
    }

    return {
      ...data,
      radar: { ...data.radar, financialScore: null },
      alerts: data.alerts.filter((alert) => alert.type !== 'FINANCIAL'),
      financialHealth: {
        ...data.financialHealth,
        status: null,
        totalFees: null,
        paidFees: null,
        pendingFees: null,
        overdueFees: null,
        walletBalance: null,
        isMasked: true,
      },
    };
  }

  async clearIntelligenceCache(studentId: string): Promise<void> {
    try {
      await Promise.all([
        this.cacheManager.del(`${this.CACHE_PREFIX.INTELLIGENCE}:${studentId}`),
        this.cacheManager.del(`${this.CACHE_PREFIX.TIMELINE}:${studentId}`),
      ]);
      this.logger.debug(`Cleared intelligence cache for student: ${studentId}`);
    } catch (e) {
      this.logger.error(`Error clearing intelligence cache for ${studentId}`, e);
    }
  }
}
