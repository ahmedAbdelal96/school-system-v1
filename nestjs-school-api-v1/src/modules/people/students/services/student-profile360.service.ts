import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AcademicContextService } from '../../../academics/academic-years/services/academic-context.service';
import {
  StudentProfile360QueryDto,
  StudentTimelineDomain,
  StudentTimelineV2QueryDto,
  UpsertStudentHealthProfileDto,
} from '../dto/student-profile360.dto';
import { canViewStudentHealth, canViewStudentProfileFinance } from '../utils/student-data-access';

/**
 * ============================================================================
 * STUDENT PROFILE 360 + FULL-HISTORY TIMELINE
 * ============================================================================
 * "The student's file from day one": cards and alerts are computed from the
 * source tables (optionally scoped to one academic year, otherwise the
 * whole history), and the timeline pages through every domain with a real
 * server cursor — no per-domain caps like the legacy timeline.
 *
 * Privacy: finance facts are null/omitted for callers without finance
 * access and health facts are null/omitted for non-clinic/non-admin
 * callers, even when the domain is explicitly requested. Every query is
 * bound to the caller's school AND the student; a student from another
 * school is indistinguishable from a missing one (404).
 * ============================================================================
 */

export interface StudentHealthProfileDto {
  bloodType: string | null;
  allergies: string | null;
  chronicConditions: string | null;
  medications: string | null;
  notes: string | null;
  updatedAt: string;
}

export interface StudentProfile360Response {
  student: {
    id: string;
    name: string;
    nameAr: string | null;
    code: string;
    status: string;
    admissionDate: string;
    admissionNumber: string | null;
    photoUrl: string | null;
    sectionName: string | null;
    gradeName: string | null;
    academicYearName: string | null;
    parentName: string | null;
    parentPhone: string | null;
  };
  yearsInSchool: number;
  years: Array<{ id: string; name: string; isCurrent: boolean }>;
  scope: 'all' | 'year';
  cards: {
    attendancePercent: number | null;
    absentDays: number;
    unexcusedDays: number;
    averagePercent: number | null;
    weakestSubject: string | null;
    dueTotal: number | null;
    overdueTotal: number | null;
    nextInstallment: { amount: number; dueDate: string } | null;
    activeLoans: number;
    overdueLoans: number;
  };
  alerts: Array<{
    type:
      | 'overdue_installment'
      | 'overdue_book'
      | 'open_complaint'
      | 'clinic_followup'
      | 'late_homework'
      | 'unexcused_absence';
    title: string;
    detail: string;
    date: string;
  }>;
  healthProfile: StudentHealthProfileDto | null;
}

export interface StudentTimelineV2Response {
  items: Array<{
    id: string;
    domain: StudentTimelineDomain;
    type: string;
    at: string;
    title: string;
    detail: string | null;
    academicYearId: string | null;
  }>;
  nextCursor: string | null;
  total: number;
}

export interface StudentProfileActor {
  sub?: string;
  id?: string;
  schoolId?: string | null;
  roles?: string[];
  permissions?: string[];
  permissionsAreExplicit?: boolean;
}

const num = (value: unknown): number => Number(value ?? 0);
const money = (value: unknown): number => Math.round(num(value) * 100) / 100;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const displayName = (nameAr?: string | null, fullName?: string | null): string =>
  (nameAr && nameAr.trim()) || fullName || '';
const isoDate = (value: Date | string): string => new Date(value).toISOString().slice(0, 10);

@Injectable()
export class StudentProfile360Service {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  // =========================================================================
  // PROFILE 360
  // =========================================================================
  async getProfile360(
    studentId: string,
    schoolId: string,
    actor: StudentProfileActor,
    query: StudentProfile360QueryDto = {},
  ): Promise<StudentProfile360Response> {
    const student = await this.resolveStudent(studentId, schoolId);
    const scopeYearId = query.academicYearId ?? null;
    const scopeYear = scopeYearId ? await this.resolveYear(scopeYearId, schoolId) : null;
    const canFinance = canViewStudentProfileFinance(actor);
    const canHealth = canViewStudentHealth(actor.roles || []);

    const [
      enrollments,
      parentLink,
      currentYear,
      attendance,
      grades,
      finance,
      loans,
      alerts,
      health,
    ] = await Promise.all([
      this.prisma.studentAcademicYears.findMany({
        where: { studentId, schoolId },
        orderBy: { enrolledAt: 'asc' },
        select: {
          academicYearId: true,
          enrolledAt: true,
          gradeLevels: { select: { name: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
          academicYears: { select: { id: true, name: true, nameAr: true, startDate: true } },
        },
      }),
      this.prisma.parentStudents.findFirst({
        where: { studentId, schoolId },
        orderBy: { isPrimary: 'desc' },
        select: { users: { select: { fullName: true, nameAr: true, phone: true } } },
      }),
      this.currentYear(schoolId),
      this.attendanceCards(studentId, schoolId, scopeYearId),
      this.gradeCards(studentId, schoolId, scopeYearId),
      canFinance ? this.financeCards(studentId, schoolId, scopeYearId) : Promise.resolve(null),
      this.loanCards(studentId, schoolId),
      this.buildAlerts(studentId, schoolId, scopeYear, canFinance),
      canHealth
        ? this.prisma.studentHealthProfiles.findFirst({
            where: { studentId, schoolId },
          })
        : Promise.resolve(null),
    ]);

    const years = enrollments
      .filter((row) => row.academicYears)
      .map((row) => ({
        id: row.academicYears!.id,
        name: displayName(row.academicYears!.nameAr, row.academicYears!.name),
        isCurrent: row.academicYears!.id === currentYear?.id,
      }))
      .filter((year, index, all) => all.findIndex((y) => y.id === year.id) === index);

    const currentEnrollment =
      enrollments.find((row) => row.academicYearId === currentYear?.id) ??
      enrollments[enrollments.length - 1];
    const earliestEnrollment = enrollments.find((row) => row.enrolledAt)?.enrolledAt;
    const admissionDate =
      earliestEnrollment && earliestEnrollment < student.createdAt
        ? earliestEnrollment
        : student.createdAt;

    return {
      student: {
        id: student.id,
        name: student.users?.fullName || '',
        nameAr: student.users?.nameAr || null,
        code: student.studentCode,
        status: student.status,
        admissionDate: isoDate(admissionDate),
        admissionNumber: student.admissionNumber,
        photoUrl: student.users?.avatar ?? null,
        sectionName: currentEnrollment?.classes
          ? displayName(currentEnrollment.classes.nameAr, currentEnrollment.classes.name)
          : student.classes
            ? displayName(student.classes.nameAr, student.classes.name)
            : null,
        gradeName: currentEnrollment?.gradeLevels
          ? displayName(currentEnrollment.gradeLevels.nameAr, currentEnrollment.gradeLevels.name)
          : student.gradeLevels
            ? displayName(student.gradeLevels.nameAr, student.gradeLevels.name)
            : null,
        academicYearName: currentYear
          ? displayName(currentYear.nameAr, currentYear.name)
          : currentEnrollment?.academicYears
            ? displayName(
                currentEnrollment.academicYears.nameAr,
                currentEnrollment.academicYears.name,
              )
            : null,
        parentName: parentLink?.users
          ? displayName(parentLink.users.nameAr, parentLink.users.fullName) || null
          : null,
        parentPhone: parentLink?.users?.phone ?? null,
      },
      yearsInSchool: years.length,
      years,
      scope: scopeYearId ? 'year' : 'all',
      cards: {
        attendancePercent: attendance.percent,
        absentDays: attendance.absentDays,
        unexcusedDays: attendance.unexcusedDays,
        averagePercent: grades.averagePercent,
        weakestSubject: grades.weakestSubject,
        dueTotal: finance ? finance.dueTotal : null,
        overdueTotal: finance ? finance.overdueTotal : null,
        nextInstallment: finance ? finance.nextInstallment : null,
        activeLoans: loans.activeLoans,
        overdueLoans: loans.overdueLoans,
      },
      alerts,
      healthProfile: health ? this.mapHealthProfile(health) : null,
    };
  }

  // =========================================================================
  // HEALTH PROFILE (permanent clinic file)
  // =========================================================================
  async upsertHealthProfile(
    studentId: string,
    schoolId: string,
    actor: StudentProfileActor,
    dto: UpsertStudentHealthProfileDto,
  ): Promise<StudentHealthProfileDto> {
    await this.resolveStudent(studentId, schoolId);
    const data = {
      bloodType: dto.bloodType ?? null,
      allergies: dto.allergies ?? null,
      chronicConditions: dto.chronicConditions ?? null,
      medications: dto.medications ?? null,
      notes: dto.notes ?? null,
      updatedBy: actor.sub || actor.id || null,
    };
    const profile = await this.prisma.studentHealthProfiles.upsert({
      where: { studentId },
      create: { schoolId, studentId, ...data },
      update: data,
    });
    return this.mapHealthProfile(profile);
  }

  private mapHealthProfile(profile: {
    bloodType: string | null;
    allergies: string | null;
    chronicConditions: string | null;
    medications: string | null;
    notes: string | null;
    updatedAt: Date;
  }): StudentHealthProfileDto {
    return {
      bloodType: profile.bloodType,
      allergies: profile.allergies,
      chronicConditions: profile.chronicConditions,
      medications: profile.medications,
      notes: profile.notes,
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  // =========================================================================
  // Shared resolution helpers
  // =========================================================================
  private async resolveStudent(studentId: string, schoolId: string) {
    if (!schoolId) throw new ForbiddenException('يتطلب الوصول إلى ملف الطالب سياق مدرسة محددًا');
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: {
        id: true,
        userId: true,
        schoolId: true,
        status: true,
        studentCode: true,
        admissionNumber: true,
        createdAt: true,
        users: { select: { fullName: true, nameAr: true, avatar: true } },
        classes: { select: { name: true, nameAr: true } },
        gradeLevels: { select: { name: true, nameAr: true } },
      },
    });
    if (!student) throw new NotFoundException('الطالب غير موجود في هذه المدرسة');
    return student;
  }

  private async resolveYear(academicYearId: string, schoolId: string) {
    const year = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, schoolId, deletedAt: null },
      select: { id: true, name: true, nameAr: true, startDate: true, endDate: true },
    });
    if (!year) throw new NotFoundException('السنة الدراسية غير موجودة في هذه المدرسة');
    return year;
  }

  private async currentYear(schoolId: string) {
    if (this.academicContext) return this.academicContext.getCurrentYear(schoolId);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
        deletedAt: null,
        startDate: { lte: today },
        endDate: { gte: today },
      },
      orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
    });
  }

  // =========================================================================
  // Cards
  // =========================================================================
  private async attendanceCards(studentId: string, schoolId: string, scopeYearId: string | null) {
    // One status per school day (latest mark wins), daily-movement register.
    const rows = await this.prisma.$queryRaw<Array<{ status: string; days: bigint }>>(Prisma.sql`
      SELECT status, COUNT(*)::bigint AS days FROM (
        SELECT DISTINCT ON (COALESCE(a."attendanceDate", (a."timestamp" AT TIME ZONE 'UTC')::date))
          a."status"::text AS status
        FROM "attendance" a
        WHERE a."schoolId" = ${schoolId}::uuid
          AND a."studentId" = ${studentId}::uuid
          AND a."isDeleted" = false
          AND a."contextType" = 'DAILY_MOVEMENT'
          AND a."status" IN ('Present', 'Absent', 'Late', 'Excused')
          ${scopeYearId ? Prisma.sql`AND a."academicYearId" = ${scopeYearId}::uuid` : Prisma.empty}
        ORDER BY COALESCE(a."attendanceDate", (a."timestamp" AT TIME ZONE 'UTC')::date),
                 a."timestamp" DESC, a."createdAt" DESC
      ) per_day
      GROUP BY status`);
    const byStatus = new Map(rows.map((row) => [row.status, num(row.days)]));
    const present = byStatus.get('Present') ?? 0;
    const late = byStatus.get('Late') ?? 0;
    const absent = byStatus.get('Absent') ?? 0;
    const excused = byStatus.get('Excused') ?? 0;
    const total = present + late + absent + excused;
    return {
      percent: total > 0 ? round1(((present + late) / total) * 100) : null,
      absentDays: absent + excused,
      unexcusedDays: absent,
    };
  }

  private async gradeCards(studentId: string, schoolId: string, scopeYearId: string | null) {
    const where = Prisma.sql`
      g."schoolId" = ${schoolId}::uuid AND g."studentId" = ${studentId}::uuid
      AND g."isDeleted" = false AND g."status" IN ('approved', 'published')
      AND g."score" IS NOT NULL AND g."maxScore" > 0
      ${scopeYearId ? Prisma.sql`AND g."academicYearId" = ${scopeYearId}::uuid` : Prisma.empty}`;
    const [average, weakest] = await Promise.all([
      this.prisma.$queryRaw<Array<{ average: string | null }>>(Prisma.sql`
        SELECT AVG(100 * g."score" / g."maxScore") AS average FROM "grades" g WHERE ${where}`),
      this.prisma.$queryRaw<Array<{ name: string; average: string }>>(Prisma.sql`
        SELECT COALESCE(NULLIF(s."nameAr", ''), s."name") AS name,
               AVG(100 * g."score" / g."maxScore") AS average
        FROM "grades" g
        JOIN "subjects" s ON s."_id" = g."subjectId"
        WHERE ${where}
        GROUP BY s."nameAr", s."name"
        ORDER BY average ASC
        LIMIT 1`),
    ]);
    return {
      averagePercent: average[0]?.average == null ? null : round1(num(average[0].average)),
      weakestSubject: weakest[0]?.name ?? null,
    };
  }

  private async financeCards(studentId: string, schoolId: string, scopeYearId: string | null) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const obligations = Prisma.sql`
      SELECT inst."balance" AS amount, inst."dueDate" AS "dueDate"
      FROM "fee_installments" inst
      JOIN "fee_invoices" fi ON fi."_id" = inst."invoiceId"
      WHERE inst."schoolId" = ${schoolId}::uuid AND fi."studentId" = ${studentId}::uuid
        AND inst."balance" > 0 AND fi."isVoided" = false
        ${scopeYearId ? Prisma.sql`AND fi."academicYearId" = ${scopeYearId}::uuid` : Prisma.empty}
      UNION ALL
      SELECT fi."balanceAmount", fi."dueDate"
      FROM "fee_invoices" fi
      WHERE fi."schoolId" = ${schoolId}::uuid AND fi."studentId" = ${studentId}::uuid
        AND fi."isVoided" = false AND fi."balanceAmount" > 0
        ${scopeYearId ? Prisma.sql`AND fi."academicYearId" = ${scopeYearId}::uuid` : Prisma.empty}
        AND NOT EXISTS (SELECT 1 FROM "fee_installments" i2 WHERE i2."invoiceId" = fi."_id")`;

    const [due, overdue, next] = await Promise.all([
      this.prisma.feeInvoices.aggregate({
        where: {
          schoolId,
          studentId,
          isVoided: false,
          ...(scopeYearId ? { academicYearId: scopeYearId } : {}),
        },
        _sum: { balanceAmount: true },
      }),
      this.prisma.$queryRaw<Array<{ total: string | null }>>(Prisma.sql`
        SELECT COALESCE(SUM(amount), 0) AS total FROM (${obligations}) o
        WHERE o."dueDate" < ${today}::date`),
      this.prisma.$queryRaw<Array<{ amount: string; dueDate: Date }>>(Prisma.sql`
        SELECT amount, "dueDate" FROM (${obligations}) o
        ORDER BY o."dueDate" ASC LIMIT 1`),
    ]);

    return {
      dueTotal: money(due._sum.balanceAmount),
      overdueTotal: money(overdue[0]?.total),
      nextInstallment: next[0]
        ? { amount: money(next[0].amount), dueDate: isoDate(next[0].dueDate) }
        : null,
    };
  }

  private async loanCards(studentId: string, schoolId: string) {
    const now = new Date();
    const activeWhere = {
      schoolId,
      studentId,
      returnDate: null,
      OR: [{ status: null }, { status: { not: 'returned' } }],
    };
    const [activeLoans, overdueLoans] = await Promise.all([
      this.prisma.borrowRecords.count({ where: activeWhere }),
      this.prisma.borrowRecords.count({
        where: { ...activeWhere, expectedReturnDate: { lt: now } },
      }),
    ]);
    return { activeLoans, overdueLoans };
  }

  // =========================================================================
  // Alerts — only facts that exist; finance alerts follow finance access.
  // Clinic follow-ups cannot be expressed by the current schema, so that
  // alert type is never fabricated.
  // =========================================================================
  private async buildAlerts(
    studentId: string,
    schoolId: string,
    scopeYear: { id: string; startDate: Date; endDate: Date } | null,
    canFinance: boolean,
  ): Promise<StudentProfile360Response['alerts']> {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const yearRange = scopeYear ? { gte: scopeYear.startDate, lte: scopeYear.endDate } : undefined;

    const [overdueObligation, overdueLoans, openComplaints, lateHomework, unexcused] =
      await Promise.all([
        canFinance
          ? this.prisma.$queryRaw<
              Array<{ total: string | null; earliest: Date | null }>
            >(Prisma.sql`
              SELECT COALESCE(SUM(amount), 0) AS total, MIN("dueDate") AS earliest FROM (
                SELECT inst."balance" AS amount, inst."dueDate" AS "dueDate"
                FROM "fee_installments" inst
                JOIN "fee_invoices" fi ON fi."_id" = inst."invoiceId"
                WHERE inst."schoolId" = ${schoolId}::uuid AND fi."studentId" = ${studentId}::uuid
                  AND inst."balance" > 0 AND fi."isVoided" = false
                  ${scopeYear ? Prisma.sql`AND fi."academicYearId" = ${scopeYear.id}::uuid` : Prisma.empty}
                UNION ALL
                SELECT fi."balanceAmount", fi."dueDate"
                FROM "fee_invoices" fi
                WHERE fi."schoolId" = ${schoolId}::uuid AND fi."studentId" = ${studentId}::uuid
                  AND fi."isVoided" = false AND fi."balanceAmount" > 0
                  ${scopeYear ? Prisma.sql`AND fi."academicYearId" = ${scopeYear.id}::uuid` : Prisma.empty}
                  AND NOT EXISTS (SELECT 1 FROM "fee_installments" i2 WHERE i2."invoiceId" = fi."_id")
              ) o WHERE o."dueDate" < ${today}::date`)
          : Promise.resolve([]),
        this.prisma.borrowRecords.findMany({
          where: {
            schoolId,
            studentId,
            returnDate: null,
            expectedReturnDate: { lt: new Date() },
            OR: [{ status: null }, { status: { not: 'returned' } }],
          },
          orderBy: { expectedReturnDate: 'asc' },
          take: 5,
          select: {
            expectedReturnDate: true,
            libraryBooks: { select: { title: true, titleAr: true } },
          },
        }),
        this.prisma.complaints.findMany({
          where: {
            schoolId,
            relatedStudentId: studentId,
            status: { in: ['SUBMITTED', 'UNDER_REVIEW'] as const },
            ...(yearRange ? { createdAt: yearRange } : {}),
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { subject: true, createdAt: true },
        }),
        this.prisma.homeworkSubmissions.findMany({
          where: {
            schoolId,
            studentId,
            isLate: true,
            ...(yearRange ? { submittedAt: yearRange } : {}),
          },
          orderBy: { submittedAt: 'desc' },
          take: 5,
          select: {
            submittedAt: true,
            homework: { select: { title: true, titleAr: true } },
          },
        }),
        this.prisma.attendance.findMany({
          where: {
            schoolId,
            studentId,
            isDeleted: false,
            contextType: 'DAILY_MOVEMENT',
            status: 'Absent',
            ...(scopeYear ? { academicYearId: scopeYear.id } : {}),
          },
          orderBy: { timestamp: 'desc' },
          take: 5,
          select: { timestamp: true, attendanceDate: true },
        }),
      ]);

    const alerts: StudentProfile360Response['alerts'] = [];
    const overdue = overdueObligation[0];
    if (overdue && num(overdue.total) > 0 && overdue.earliest) {
      alerts.push({
        type: 'overdue_installment',
        title: 'قسط متأخر',
        detail: `يوجد مبلغ متأخر قدره ${money(overdue.total)} منذ ${isoDate(overdue.earliest)}`,
        date: isoDate(overdue.earliest),
      });
    }
    for (const loan of overdueLoans) {
      alerts.push({
        type: 'overdue_book',
        title: 'كتاب متأخر عن الإرجاع',
        detail: displayName(loan.libraryBooks?.titleAr, loan.libraryBooks?.title) || 'كتاب مكتبة',
        date: loan.expectedReturnDate ? isoDate(loan.expectedReturnDate) : isoDate(new Date()),
      });
    }
    for (const complaint of openComplaints) {
      alerts.push({
        type: 'open_complaint',
        title: 'شكوى مفتوحة',
        detail: complaint.subject,
        date: isoDate(complaint.createdAt),
      });
    }
    for (const submission of lateHomework) {
      alerts.push({
        type: 'late_homework',
        title: 'واجب سُلّم متأخرًا',
        detail: displayName(submission.homework?.titleAr, submission.homework?.title) || 'واجب',
        date: isoDate(submission.submittedAt),
      });
    }
    if (unexcused.length > 0) {
      const latest = unexcused[0];
      alerts.push({
        type: 'unexcused_absence',
        title: 'غياب بدون عذر',
        detail: `آخر غياب بدون عذر بتاريخ ${isoDate(latest.attendanceDate ?? latest.timestamp)}`,
        date: isoDate(latest.attendanceDate ?? latest.timestamp),
      });
    }
    return alerts.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  }

  // =========================================================================
  // TIMELINE V2 — full history from day one, server cursor, no domain caps.
  // One UNION ALL over the domain tables, every branch bound to the
  // caller's school and this student, ordered (at DESC, id DESC) with a
  // keyset cursor. Finance/clinic branches are only built for callers who
  // may see them, even when explicitly requested.
  // =========================================================================
  async getTimelineV2(
    studentId: string,
    schoolId: string,
    actor: StudentProfileActor,
    query: StudentTimelineV2QueryDto = {},
  ): Promise<StudentTimelineV2Response> {
    const student = await this.resolveStudent(studentId, schoolId);
    const scopeYear = query.academicYearId
      ? await this.resolveYear(query.academicYearId, schoolId)
      : null;
    const canFinance = canViewStudentProfileFinance(actor);
    const canHealth = canViewStudentHealth(actor.roles || []);

    const limit = query.limit === undefined ? 50 : Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('يجب أن يكون حد الصفحة بين 1 و100');
    }
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : null;

    const branches = this.timelineBranches({
      studentId,
      studentUserId: student.userId,
      schoolId,
      scopeYear,
      canFinance,
      canHealth,
      domain: query.domain ?? null,
    });
    if (branches.length === 0) {
      return { items: [], nextCursor: null, total: 0 };
    }
    const union = Prisma.join(branches, ' UNION ALL ');

    const [rows, totals] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{
          id: string;
          domain: StudentTimelineDomain;
          type: string;
          at: Date;
          title: string;
          detail: string | null;
          academicYearId: string | null;
        }>
      >(Prisma.sql`
        SELECT id, domain, type, at, title, detail, "academicYearId"
        FROM (${union}) AS timeline(id, domain, type, at, title, detail, "academicYearId")
        ${cursor ? Prisma.sql`WHERE (at, id) < (${cursor.at}::timestamp, ${cursor.id})` : Prisma.empty}
        ORDER BY at DESC, id DESC
        LIMIT ${limit + 1}`),
      this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS total FROM (${union}) AS timeline(id, domain, type, at, title, detail, "academicYearId")`),
    ]);

    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((row) => ({
        id: row.id,
        domain: row.domain,
        type: row.type,
        at: new Date(row.at).toISOString(),
        title: row.title,
        detail: row.detail,
        academicYearId: row.academicYearId,
      })),
      nextCursor:
        rows.length > limit && last
          ? Buffer.from(
              JSON.stringify({ at: new Date(last.at).toISOString(), id: last.id }),
            ).toString('base64url')
          : null,
      total: num(totals[0]?.total),
    };
  }

  private decodeCursor(raw: string): { at: string; id: string } {
    try {
      const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
      if (
        typeof parsed?.at !== 'string' ||
        typeof parsed?.id !== 'string' ||
        Number.isNaN(Date.parse(parsed.at))
      ) {
        throw new Error('invalid cursor shape');
      }
      return { at: parsed.at, id: parsed.id };
    } catch {
      throw new BadRequestException('مؤشر التصفح غير صالح');
    }
  }

  private timelineBranches(input: {
    studentId: string;
    studentUserId: string | null;
    schoolId: string;
    scopeYear: { id: string; startDate: Date; endDate: Date } | null;
    canFinance: boolean;
    canHealth: boolean;
    domain: StudentTimelineDomain | null;
  }): Prisma.Sql[] {
    const { studentId, schoolId, scopeYear } = input;
    const wanted = (domain: StudentTimelineDomain) => !input.domain || input.domain === domain;
    // Year filter for branches carrying an academicYearId column.
    const yearId = (column: Prisma.Sql) =>
      scopeYear ? Prisma.sql`AND ${column} = ${scopeYear.id}::uuid` : Prisma.empty;
    // Year filter for branches without one: the event date inside the year.
    const yearDate = (expr: Prisma.Sql) =>
      scopeYear
        ? Prisma.sql`AND ${expr} >= ${scopeYear.startDate}::date AND ${expr} <= ${scopeYear.endDate}::date`
        : Prisma.empty;

    const branches: Prisma.Sql[] = [];

    if (wanted('admission')) {
      branches.push(Prisma.sql`
        SELECT 'admission:student:' || s."_id"::text AS id, 'admission' AS domain,
               'admitted' AS type, s."createdAt" AS at,
               'تم تسجيل الطالب في المدرسة' AS title,
               s."admissionNumber" AS detail, NULL::uuid AS "academicYearId"
        FROM "students" s
        WHERE s."_id" = ${studentId}::uuid AND s."schoolId" = ${schoolId}::uuid
        ${yearDate(Prisma.sql`s."createdAt"::date`)}`);
      branches.push(Prisma.sql`
        SELECT 'admission:enrollment:' || say."_id"::text, 'admission', 'enrolled',
               COALESCE(say."enrolledAt", say."createdAt"),
               'التحق بالسنة الدراسية ' || COALESCE(NULLIF(ay."nameAr", ''), ay."name", ''),
               NULLIF(CONCAT_WS(' - ',
                 COALESCE(NULLIF(gl."nameAr", ''), gl."name"),
                 COALESCE(NULLIF(c."nameAr", ''), c."name")), ''),
               say."academicYearId"
        FROM "studentAcademicYears" say
        LEFT JOIN "academicYears" ay ON ay."_id" = say."academicYearId"
        LEFT JOIN "gradeLevels" gl ON gl."_id" = say."gradeLevelId"
        LEFT JOIN "classes" c ON c."_id" = say."classId"
        WHERE say."studentId" = ${studentId}::uuid AND say."schoolId" = ${schoolId}::uuid
        ${yearId(Prisma.sql`say."academicYearId"`)}`);
    }

    if (wanted('placement')) {
      branches.push(Prisma.sql`
        SELECT 'placement:' || h."_id"::text, 'placement', 'placement_' || h."action",
               h."createdAt",
               CASE h."action"
                 WHEN 'assign' THEN 'تم تسكينه في فصل'
                 WHEN 'move' THEN 'تم نقله إلى فصل آخر'
                 WHEN 'remove' THEN 'أُزيل من الفصل'
                 WHEN 'promote' THEN 'تمت ترقيته'
                 ELSE 'تغيير تسكين'
               END,
               NULLIF(CONCAT_WS(' - ',
                 COALESCE(NULLIF(gl."nameAr", ''), gl."name"),
                 COALESCE(NULLIF(nc."nameAr", ''), nc."name"),
                 h."reason"), ''),
               h."academicYearId"
        FROM "studentPlacementHistory" h
        LEFT JOIN "gradeLevels" gl ON gl."_id" = h."gradeLevelId"
        LEFT JOIN "classes" nc ON nc."_id" = h."newClassId"
        WHERE h."studentId" = ${studentId}::uuid AND h."schoolId" = ${schoolId}::uuid
        ${yearId(Prisma.sql`h."academicYearId"`)}`);
    }

    if (wanted('attendance')) {
      branches.push(Prisma.sql`
        SELECT 'attendance:' || day."_id"::text, 'attendance',
               LOWER(day."status"::text), day.at,
               CASE day."status"::text
                 WHEN 'Absent' THEN 'غياب بدون عذر'
                 WHEN 'Excused' THEN 'غياب بعذر'
                 WHEN 'Late' THEN 'تأخير عن الحضور'
                 ELSE 'حضور'
               END,
               day.note, day."academicYearId"
        FROM (
          SELECT DISTINCT ON (COALESCE(a."attendanceDate", (a."timestamp" AT TIME ZONE 'UTC')::date))
            a."_id", a."status", a."note", a."academicYearId",
            COALESCE(a."attendanceDate"::timestamp, a."timestamp") AS at
          FROM "attendance" a
          WHERE a."schoolId" = ${schoolId}::uuid AND a."studentId" = ${studentId}::uuid
            AND a."isDeleted" = false AND a."contextType" = 'DAILY_MOVEMENT'
            AND a."status" IN ('Absent', 'Late', 'Excused')
            ${yearId(Prisma.sql`a."academicYearId"`)}
          ORDER BY COALESCE(a."attendanceDate", (a."timestamp" AT TIME ZONE 'UTC')::date),
                   a."timestamp" DESC, a."createdAt" DESC
        ) day`);
    }

    if (wanted('grades')) {
      branches.push(Prisma.sql`
        SELECT 'grades:' || g."_id"::text, 'grades', 'grade_published',
               COALESCE(g."publishedAt", g."approvedAt", g."createdAt"),
               'درجة ' || COALESCE(NULLIF(s."nameAr", ''), s."name", 'مادة'),
               g."score"::text || ' من ' || g."maxScore"::text,
               g."academicYearId"
        FROM "grades" g
        LEFT JOIN "subjects" s ON s."_id" = g."subjectId"
        WHERE g."schoolId" = ${schoolId}::uuid AND g."studentId" = ${studentId}::uuid
          AND g."isDeleted" = false AND g."status" IN ('approved', 'published')
          AND g."score" IS NOT NULL
          ${yearId(Prisma.sql`g."academicYearId"`)}`);
    }

    if (wanted('certificates')) {
      branches.push(Prisma.sql`
        SELECT 'certificates:' || cert."_id"::text, 'certificates', 'certificate_issued',
               cert."publishedAt",
               'شهادة ' || CASE cert."resultStatus"
                 WHEN 'pass' THEN 'ناجح'
                 WHEN 'second_round' THEN 'دور ثانٍ'
                 WHEN 'fail' THEN 'راسب'
                 ELSE 'غير مكتملة'
               END,
               NULLIF(CONCAT_WS(' - ',
                 CASE WHEN cert."percent" IS NOT NULL THEN cert."percent"::text || '%' END,
                 cert."band",
                 CASE WHEN cert."rank" IS NOT NULL THEN 'الترتيب ' || cert."rank"::text END), ''),
               cert."academicYearId"
        FROM "certificates" cert
        WHERE cert."schoolId" = ${schoolId}::uuid AND cert."studentId" = ${studentId}::uuid
        ${yearId(Prisma.sql`cert."academicYearId"`)}`);
    }

    if (wanted('homework')) {
      branches.push(Prisma.sql`
        SELECT 'homework:' || sub."_id"::text, 'homework',
               CASE WHEN sub."gradedAt" IS NOT NULL THEN 'graded' ELSE 'late' END,
               COALESCE(sub."gradedAt", sub."submittedAt"),
               'واجب: ' || COALESCE(NULLIF(hw."titleAr", ''), hw."title", ''),
               NULLIF(CONCAT_WS(' - ',
                 CASE WHEN sub."isLate" THEN 'سُلّم متأخرًا' END,
                 CASE WHEN sub."marksObtained" IS NOT NULL
                   THEN 'الدرجة ' || sub."marksObtained"::text END,
                 sub."feedback"), ''),
               NULL::uuid
        FROM "homework_submissions" sub
        JOIN "homework" hw ON hw."_id" = sub."homeworkId"
        WHERE sub."schoolId" = ${schoolId}::uuid AND sub."studentId" = ${studentId}::uuid
          AND (sub."isLate" = true OR sub."gradedAt" IS NOT NULL)
          ${yearDate(Prisma.sql`COALESCE(sub."gradedAt", sub."submittedAt")::date`)}`);
    }

    if (wanted('exams')) {
      branches.push(Prisma.sql`
        SELECT 'exams:' || e."_id"::text, 'exams', 'exam',
               (e."examDate" + e."startTime"),
               'اختبار ' || COALESCE(NULLIF(e."nameAr", ''), e."name",
                 COALESCE(NULLIF(s."nameAr", ''), s."name", '')),
               e."room", e."academicYearId"
        FROM "exams" e
        JOIN "grades" g ON g."examId" = e."_id"
          AND g."studentId" = ${studentId}::uuid AND g."isDeleted" = false
        LEFT JOIN "subjects" s ON s."_id" = e."subjectId"
        WHERE e."schoolId" = ${schoolId}::uuid
        ${yearId(Prisma.sql`e."academicYearId"`)}
        GROUP BY e."_id", e."examDate", e."startTime", e."nameAr", e."name",
                 s."nameAr", s."name", e."room", e."academicYearId"`);
    }

    if (wanted('finance') && input.canFinance) {
      branches.push(Prisma.sql`
        SELECT 'finance:invoice:' || fi."_id"::text, 'finance',
               CASE WHEN fi."isVoided" THEN 'invoice_voided' ELSE 'invoice_issued' END,
               fi."createdAt",
               'فاتورة ' || fi."title",
               fi."invoiceNumber" || ' - ' || fi."totalAmount"::text,
               fi."academicYearId"
        FROM "fee_invoices" fi
        WHERE fi."schoolId" = ${schoolId}::uuid AND fi."studentId" = ${studentId}::uuid
        ${yearId(Prisma.sql`fi."academicYearId"`)}`);
      branches.push(Prisma.sql`
        SELECT 'finance:payment:' || p."_id"::text, 'finance', 'payment',
               p."paymentDate",
               'دفعة رسوم',
               p."receiptNumber" || ' - ' || p."amount"::text,
               fi."academicYearId"
        FROM "fee_payments" p
        JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
        WHERE p."schoolId" = ${schoolId}::uuid AND p."studentId" = ${studentId}::uuid
        ${yearId(Prisma.sql`fi."academicYearId"`)}`);
      branches.push(Prisma.sql`
        SELECT 'finance:adjustment:' || adj."_id"::text, 'finance',
               'adjustment_' || LOWER(adj."type"::text),
               adj."effectiveDate"::timestamp,
               CASE WHEN adj."type"::text = 'Credit' THEN 'إعفاء أو خصم' ELSE 'مبلغ إضافي' END,
               adj."reason" || ' - ' || adj."amount"::text,
               fi."academicYearId"
        FROM "fee_adjustments" adj
        JOIN "fee_invoices" fi ON fi."_id" = adj."invoiceId"
        WHERE adj."schoolId" = ${schoolId}::uuid AND adj."studentId" = ${studentId}::uuid
        ${yearId(Prisma.sql`fi."academicYearId"`)}`);
      branches.push(Prisma.sql`
        SELECT 'finance:reversal:' || rev."_id"::text, 'finance', 'payment_reversal',
               rev."createdAt",
               'عكس دفعة',
               rev."reason" || ' - ' || rev."amount"::text,
               fi."academicYearId"
        FROM "fee_payment_reversals" rev
        JOIN "fee_invoices" fi ON fi."_id" = rev."invoiceId"
        WHERE rev."schoolId" = ${schoolId}::uuid AND rev."studentId" = ${studentId}::uuid
        ${yearId(Prisma.sql`fi."academicYearId"`)}`);
    }

    if (wanted('clinic') && input.canHealth) {
      branches.push(Prisma.sql`
        SELECT 'clinic:' || m."_id"::text, 'clinic', 'clinic_visit',
               COALESCE(m."date"::timestamp, m."createdAt"),
               'زيارة عيادة: ' || m."diagnosis",
               m."treatment", NULL::uuid
        FROM "medicalRecords" m
        WHERE m."schoolId" = ${schoolId}::uuid AND m."studentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`COALESCE(m."date", m."createdAt"::date)`)}`);
    }

    if (wanted('library')) {
      branches.push(Prisma.sql`
        SELECT 'library:borrow:' || b."_id"::text, 'library', 'borrowed',
               COALESCE(b."borrowDate", b."createdAt"),
               'استعار كتابًا: ' || COALESCE(NULLIF(book."titleAr", ''), book."title", ''),
               CASE WHEN b."expectedReturnDate" IS NOT NULL
                 THEN 'موعد الإرجاع ' || b."expectedReturnDate"::date::text END,
               NULL::uuid
        FROM "borrowRecords" b
        LEFT JOIN "libraryBooks" book ON book."_id" = b."bookId"
        WHERE b."schoolId" = ${schoolId}::uuid AND b."studentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`COALESCE(b."borrowDate", b."createdAt")::date`)}`);
      branches.push(Prisma.sql`
        SELECT 'library:return:' || b."_id"::text, 'library', 'returned',
               b."returnDate",
               'أرجع كتابًا: ' || COALESCE(NULLIF(book."titleAr", ''), book."title", ''),
               NULL::text, NULL::uuid
        FROM "borrowRecords" b
        LEFT JOIN "libraryBooks" book ON book."_id" = b."bookId"
        WHERE b."schoolId" = ${schoolId}::uuid AND b."studentId" = ${studentId}::uuid
          AND b."returnDate" IS NOT NULL
        ${yearDate(Prisma.sql`b."returnDate"::date`)}`);
    }

    if (wanted('activities')) {
      branches.push(Prisma.sql`
        SELECT 'activities:registration:' || r."_id"::text, 'activities', 'activity_registered',
               COALESCE(r."registeredAt", r."createdAt"),
               'سجّل في نشاط: ' || COALESCE(NULLIF(a."nameAr", ''), a."name", ''),
               r."status", NULL::uuid
        FROM "activityRegistrations" r
        LEFT JOIN "activities" a ON a."_id" = r."activityId"
        WHERE r."schoolId" = ${schoolId}::uuid AND r."studentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`COALESCE(r."registeredAt", r."createdAt")::date`)}`);
      if (input.studentUserId) {
        branches.push(Prisma.sql`
          SELECT 'activities:event:' || ea."_id"::text, 'activities',
                 CASE WHEN e."eventType"::text = 'Trip' THEN 'trip' ELSE 'event_attended' END,
                 COALESCE(ea."checkedInAt", ea."createdAt"),
                 COALESCE(NULLIF(e."titleAr", ''), e."title", 'فعالية'),
                 e."venue", NULL::uuid
          FROM "event_attendees" ea
          JOIN "events" e ON e."_id" = ea."eventId" AND e."schoolId" = ${schoolId}::uuid
          WHERE ea."userId" = ${input.studentUserId}::uuid
          ${yearDate(Prisma.sql`COALESCE(ea."checkedInAt", ea."createdAt")::date`)}`);
        branches.push(Prisma.sql`
          SELECT 'activities:rsvp:' || rsvp."_id"::text, 'activities', 'event_rsvp',
                 rsvp."respondedAt",
                 'أكد حضور: ' || COALESCE(NULLIF(e."titleAr", ''), e."title", 'فعالية'),
                 NULL::text, NULL::uuid
          FROM "event_rsvps" rsvp
          JOIN "events" e ON e."_id" = rsvp."eventId" AND e."schoolId" = ${schoolId}::uuid
          WHERE rsvp."userId" = ${input.studentUserId}::uuid
            AND rsvp."rsvpStatus"::text = 'Going'
          ${yearDate(Prisma.sql`rsvp."respondedAt"::date`)}`);
      }
    }

    if (wanted('complaints')) {
      branches.push(Prisma.sql`
        SELECT 'complaints:' || c."_id"::text, 'complaints', 'complaint',
               c."createdAt",
               'شكوى: ' || c."subject",
               CASE c."status"::text
                 WHEN 'SUBMITTED' THEN 'قيد الاستلام'
                 WHEN 'UNDER_REVIEW' THEN 'قيد المعالجة'
                 WHEN 'RESOLVED' THEN 'تم الحل'
                 WHEN 'REJECTED' THEN 'مرفوضة'
                 ELSE c."status"::text
               END,
               NULL::uuid
        FROM "complaints" c
        WHERE c."schoolId" = ${schoolId}::uuid AND c."relatedStudentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`c."createdAt"::date`)}`);
    }

    if (wanted('transport')) {
      branches.push(Prisma.sql`
        SELECT 'transport:' || sbr."_id"::text, 'transport', 'bus_route_assigned',
               sbr."createdAt",
               'اشتراك نقل: ' || COALESCE(NULLIF(br."nameAr", ''), br."name", ''),
               NULLIF(CONCAT_WS(' - ', sbr."pickupPoint", sbr."pickupTime",
                 CASE WHEN sbr."isDeleted" THEN 'اشتراك منتهٍ' END), ''),
               NULL::uuid
        FROM "studentBusRoutes" sbr
        LEFT JOIN "busRoutes" br ON br."_id" = sbr."busRouteId"
        WHERE sbr."schoolId" = ${schoolId}::uuid AND sbr."studentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`sbr."createdAt"::date`)}`);
    }

    if (wanted('notes')) {
      branches.push(Prisma.sql`
        SELECT 'notes:' || n."_id"::text, 'notes', 'teacher_note',
               n."createdAt",
               'ملاحظة معلم' || CASE WHEN u."fullName" IS NOT NULL
                 THEN ' من ' || COALESCE(NULLIF(u."nameAr", ''), u."fullName") ELSE '' END,
               n."note", NULL::uuid
        FROM "teacher_notes" n
        LEFT JOIN "teachers" t ON t."_id" = n."teacherId"
        LEFT JOIN "users" u ON u."_id" = t."userId"
        WHERE n."schoolId" = ${schoolId}::uuid AND n."studentId" = ${studentId}::uuid
        ${yearDate(Prisma.sql`n."createdAt"::date`)}`);
    }

    return branches;
  }
}
