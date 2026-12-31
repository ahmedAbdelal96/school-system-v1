import { ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';
import { AcademicContextService } from '../../academics/academic-years/services/academic-context.service';
import { pendingPlacementWhere } from '../../people/students/placement/pending-placement-where';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  obligationsSql,
  overdueSummary,
  reportCurrency,
} from '../../../common/finance/finance-definitions';

/**
 * ============================================================================
 * SCHOOL TODAY OVERVIEW  (GET /dashboard/today)
 * ============================================================================
 * One computed, honest snapshot of the school day. Nothing here is stored or
 * hand-aggregated: every number is derived at read time from the source
 * tables of the caller's own school, in parallel, with no cache that could
 * hide today's numbers.
 *
 * Section visibility (fixed contract with the frontend):
 *  - finance:    Admin/Manager/Accountant AND the finance:reports:read
 *                permission (same masking rule as the executive dashboard;
 *                a non-explicit company operator bypasses).
 *  - clinic:     Admin/Manager/Nurse
 *  - library:    Admin/Manager/Librarian
 *  - complaints: Admin/Manager/Counselor
 *  - messaging:  Admin/Manager/Accountant
 *  - attendance: Admin/Manager/Receptionist/Counselor (front desk and
 *                counselor work from today's absence list)
 *  - admission:  Admin/Manager/Receptionist
 *  - timetable / results / upcoming: Admin/Manager
 * Every other section is returned as `null`, and invisible sections are not
 * even queried. HR owns no section yet, so it receives all-null sections
 * (documented gap, not a bug to paper over by leaking another role's data).
 *
 * Honest-null rules: a rate with no denominator is null, a capacity that is
 * not recorded is null, and facts the schema cannot express (complaint
 * priority/assignee, clinic follow-ups) are null/empty rather than invented.
 * ============================================================================
 */

export interface SchoolTodayResponse {
  date: string;
  currency: string | null;
  attendance: {
    present: number;
    absent: number;
    late: number;
    excused: number;
    ratePercent: number | null;
    unrecordedSections: Array<{ id: string; name: string }>;
    unexcusedAbsent: Array<{ studentId: string; name: string; sectionName: string | null }>;
  } | null;
  finance: {
    todayCollected: number;
    monthCollected: number;
    overdueTotal: number;
    overdueCount: number;
    overdueLabelAr?: string;
    dueTodayTotal?: number;
    dueTodayLabelAr?: string;
    collectedLabelAr?: string;
    dueThisWeek: number;
    monthExpenses: number;
    monthExpensesLabelAr?: string;
    monthPayroll: number;
    monthPayrollLabelAr?: string;
    monthCafeteria: number;
    monthPurchases: number;
    monthNet: number;
    monthNetLabelAr?: string;
    topOverdue: Array<{ studentId: string; name: string; amount: number; dueDate: string }>;
  } | null;
  timetable: {
    sectionsTotal: number;
    sectionsComplete: number;
    completenessPercent: number | null;
    incompleteSections: Array<{ id: string; name: string; missingPeriods: number }>;
    overloadedTeachers: Array<{ teacherId: string; name: string; periods: number; cap: number }>;
    subjectsWithoutTeacher: number;
  } | null;
  results: {
    weakestSubjects: Array<{
      subjectId: string;
      name: string;
      averagePercent: number;
      students: number;
    }>;
    weakestSections: Array<{
      sectionId: string;
      name: string;
      averagePercent: number;
      students: number;
    }>;
    missingGrades: number;
    belowPassStudents: number;
  } | null;
  upcoming: Array<{
    id: string;
    type: 'activity' | 'event' | 'exam';
    title: string;
    startsAt: string;
    registered: number;
    capacity: number | null;
  }> | null;
  clinic: {
    todayVisits: number;
    openFollowUps: Array<{ studentId: string; name: string; reason: string; date: string }>;
  } | null;
  library: {
    overdueLoans: number;
    dueToday: number;
    longestOverdueDays: number;
    topOverdue: Array<{ studentId: string; name: string; bookTitle: string; daysLate: number }>;
  } | null;
  complaints: {
    open: number;
    urgentUnassigned: number | null;
    oldest: Array<{
      id: string;
      title: string;
      studentName: string | null;
      ageDays: number;
      priority: string | null;
    }>;
  } | null;
  admission: {
    pendingPlacement: number | null;
    seatsAvailable: number | null;
    byGrade: Array<{
      gradeId: string;
      name: string;
      capacity: number | null;
      enrolled: number;
      available: number | null;
    }>;
  } | null;
  messaging: {
    failedLast7Days: number;
    recentFailed: Array<{
      parentName: string | null;
      channel: string | null;
      at: string;
      reason: string | null;
    }>;
  } | null;
}

export type SchoolTodaySection =
  | 'attendance'
  | 'finance'
  | 'timetable'
  | 'results'
  | 'upcoming'
  | 'clinic'
  | 'library'
  | 'complaints'
  | 'admission'
  | 'messaging';

/** Pure visibility rule, exported for unit tests. */
export function schoolTodayVisibility(
  user: Pick<AuthUserContext, 'roles' | 'permissions' | 'permissionsAreExplicit'>,
): Record<SchoolTodaySection, boolean> {
  const roles = (user.roles || []).map((role) => role.toUpperCase());
  const companyOperator =
    roles.some((role) => ['SUPERADMIN', 'ITSUPPORT'].includes(role)) &&
    !user.permissionsAreExplicit;
  const adminLike = companyOperator || roles.some((role) => ['ADMIN', 'MANAGER'].includes(role));
  const has = (role: string) => companyOperator || roles.includes(role);
  const finance =
    companyOperator ||
    ((adminLike || roles.includes('ACCOUNTANT')) &&
      (user.permissions || []).includes('finance:reports:read'));
  return {
    attendance: adminLike || has('RECEPTIONIST') || has('COUNSELOR'),
    finance,
    timetable: adminLike,
    results: adminLike,
    upcoming: adminLike,
    clinic: adminLike || has('NURSE'),
    library: adminLike || has('LIBRARIAN'),
    complaints: adminLike || has('COUNSELOR'),
    admission: adminLike || has('RECEPTIONIST'),
    messaging: adminLike || has('ACCOUNTANT'),
  };
}

interface DayWindow {
  /** School-local calendar date, YYYY-MM-DD. */
  date: string;
  /** UTC instant of school-local midnight today / tomorrow. */
  startUtc: Date;
  endUtc: Date;
  /** Date-only value (UTC midnight) for @db.Date comparisons. */
  dateOnly: Date;
  monthStartUtc: Date;
  monthEndUtc: Date;
  monthStartOnly: Date;
  monthEndOnly: Date;
  year: number;
  month: number;
}

/** School-local day/month windows derived from the configured timezone. */
export function schoolDayWindow(now: Date, timeZone: string): DayWindow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${year}-${pad(month)}-${pad(day)}`;

  // Offset of the school timezone at `now`: local wall time minus UTC.
  const localAsUtc = Date.UTC(year, month - 1, day);
  const offsetMs = (() => {
    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const t = (type: string) => Number(timeParts.find((p) => p.type === type)?.value);
    const wallAsUtc = Date.UTC(year, month - 1, day, t('hour'), t('minute'), t('second'));
    return wallAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  })();

  const startUtc = new Date(localAsUtc - offsetMs);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  const monthStartOnly = new Date(Date.UTC(year, month - 1, 1));
  const monthEndOnly = new Date(Date.UTC(year, month, 1));
  return {
    date,
    startUtc,
    endUtc,
    dateOnly: new Date(localAsUtc),
    monthStartUtc: new Date(monthStartOnly.getTime() - offsetMs),
    monthEndUtc: new Date(monthEndOnly.getTime() - offsetMs),
    monthStartOnly,
    monthEndOnly,
    year,
    month,
  };
}

const num = (value: unknown): number => Number(value ?? 0);
const money = (value: unknown): number => Math.round(num(value) * 100) / 100;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const displayName = (nameAr?: string | null, fullName?: string | null): string =>
  (nameAr && nameAr.trim()) || fullName || '';

@Injectable()
export class SchoolTodayService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  async getToday(user: AuthUserContext, now = new Date()): Promise<SchoolTodayResponse> {
    const schoolId = user.schoolId;
    if (!schoolId) {
      throw new ForbiddenException('يتطلب عرض يوم المدرسة سياق مدرسة محددًا');
    }
    const visible = schoolTodayVisibility(user);

    const [school, settings] = await Promise.all([
      this.prisma.schools.findUnique({
        where: { id: schoolId },
        select: { currency: true },
      }),
      this.prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: { currency: true, timezone: true, maxTeacherWeeklyPeriods: true },
      }),
    ]);
    const timeZone = settings?.timezone || 'Asia/Riyadh';
    const win = schoolDayWindow(now, timeZone);
    const currency = settings?.currency || school?.currency || null;

    const currentYear = this.academicContext
      ? await this.academicContext.getCurrentYear(schoolId, now)
      : await this.prisma.academicYears.findFirst({
          where: {
            schoolId,
            status: 'active',
            deletedAt: null,
            startDate: { lte: win.dateOnly },
            endDate: { gte: win.dateOnly },
          },
          orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
        });
    const currentYearId: string | null = currentYear?.id ?? null;
    const teacherCap = settings?.maxTeacherWeeklyPeriods ?? 24;

    const [
      attendance,
      finance,
      timetable,
      results,
      upcoming,
      clinic,
      library,
      complaints,
      admission,
      messaging,
    ] = await Promise.all([
      visible.attendance ? this.attendanceSection(schoolId, currentYearId, win) : null,
      visible.finance ? this.financeSection(schoolId, win) : null,
      visible.timetable ? this.timetableSection(schoolId, currentYearId, teacherCap) : null,
      visible.results ? this.resultsSection(schoolId, currentYearId) : null,
      visible.upcoming ? this.upcomingSection(schoolId, win) : null,
      visible.clinic ? this.clinicSection(schoolId, win) : null,
      visible.library ? this.librarySection(schoolId, win) : null,
      visible.complaints ? this.complaintsSection(schoolId, win) : null,
      visible.admission ? this.admissionSection(schoolId, currentYearId) : null,
      visible.messaging ? this.messagingSection(schoolId, now) : null,
    ]);

    return {
      date: win.date,
      currency,
      attendance,
      finance,
      timetable,
      results,
      upcoming,
      clinic,
      library,
      complaints,
      admission,
      messaging,
    };
  }

  // =========================================================================
  // ATTENDANCE — today's daily-movement register, current academic year.
  // One row per student: the latest status recorded today wins, so a
  // check-in/out pair or a corrected mark never double-counts a child.
  // =========================================================================
  private async attendanceSection(
    schoolId: string,
    currentYearId: string | null,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['attendance']>> {
    if (!currentYearId) {
      return {
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        ratePercent: null,
        unrecordedSections: [],
        unexcusedAbsent: [],
      };
    }

    const latestToday = Prisma.sql`
      SELECT DISTINCT ON (a."studentId")
        a."studentId" AS "studentId", a."status"::text AS status, a."classId" AS "classId"
      FROM "attendance" a
      WHERE a."schoolId" = ${schoolId}::uuid
        AND a."isDeleted" = false
        AND a."contextType" = 'DAILY_MOVEMENT'
        AND a."status" IN ('Present', 'Absent', 'Late', 'Excused')
        AND (a."academicYearId" = ${currentYearId}::uuid OR a."academicYearId" IS NULL)
        AND (a."attendanceDate" = ${win.dateOnly}::date
             OR (a."attendanceDate" IS NULL AND a."timestamp" >= ${win.startUtc} AND a."timestamp" < ${win.endUtc}))
      ORDER BY a."studentId", a."timestamp" DESC, a."createdAt" DESC`;

    const [counts, unexcused, unrecorded] = await Promise.all([
      this.prisma.$queryRaw<Array<{ status: string; count: bigint }>>(Prisma.sql`
        SELECT status, COUNT(*)::bigint AS count FROM (${latestToday}) latest GROUP BY status`),
      this.prisma.$queryRaw<
        Array<{
          studentId: string;
          nameAr: string | null;
          fullName: string;
          sectionName: string | null;
        }>
      >(Prisma.sql`
        SELECT latest."studentId" AS "studentId", u."nameAr" AS "nameAr", u."fullName" AS "fullName",
               COALESCE(NULLIF(c."nameAr", ''), c."name") AS "sectionName"
        FROM (${latestToday}) latest
        JOIN "students" s ON s."_id" = latest."studentId" AND s."isDeleted" = false
        JOIN "users" u ON u."_id" = s."userId"
        LEFT JOIN "classes" c ON c."_id" = COALESCE(latest."classId", s."classId")
        WHERE latest.status = 'Absent'
        ORDER BY u."fullName" ASC
        LIMIT 10`),
      // Sections with enrolled students but not a single attendance mark today.
      this.prisma.$queryRaw<Array<{ id: string; name: string }>>(Prisma.sql`
        SELECT c."_id" AS id, COALESCE(NULLIF(c."nameAr", ''), c."name") AS name
        FROM "classes" c
        WHERE c."schoolId" = ${schoolId}::uuid AND c."isDeleted" = false
          AND EXISTS (
            SELECT 1 FROM "studentAcademicYears" say
            JOIN "students" s ON s."_id" = say."studentId" AND s."isDeleted" = false
            WHERE say."schoolId" = ${schoolId}::uuid
              AND say."academicYearId" = ${currentYearId}::uuid
              AND say."classId" = c."_id"
              AND say."status" = 'Active'
          )
          AND NOT EXISTS (
            SELECT 1 FROM "attendance" a
            WHERE a."schoolId" = ${schoolId}::uuid
              AND a."isDeleted" = false
              AND a."contextType" = 'DAILY_MOVEMENT'
              AND a."classId" = c."_id"
              AND (a."attendanceDate" = ${win.dateOnly}::date
             OR (a."attendanceDate" IS NULL AND a."timestamp" >= ${win.startUtc} AND a."timestamp" < ${win.endUtc}))
          )
        ORDER BY name ASC`),
    ]);

    const byStatus = new Map(counts.map((row) => [row.status, num(row.count)]));
    const present = byStatus.get('Present') ?? 0;
    const absent = byStatus.get('Absent') ?? 0;
    const late = byStatus.get('Late') ?? 0;
    const excused = byStatus.get('Excused') ?? 0;
    const total = present + absent + late + excused;

    return {
      present,
      absent,
      late,
      excused,
      ratePercent: total > 0 ? round1(((present + late) / total) * 100) : null,
      unrecordedSections: unrecorded,
      unexcusedAbsent: unexcused.map((row) => ({
        studentId: row.studentId,
        name: displayName(row.nameAr, row.fullName),
        sectionName: row.sectionName,
      })),
    };
  }

  // =========================================================================
  // FINANCE — collections from actual FeePayments (net of reversals), never
  // from the cumulative paidAmount projection. Overdue/due obligations are
  // installment balances plus whole invoices that have no installment plan.
  // =========================================================================
  private async financeSection(
    schoolId: string,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['finance']>> {
    const currency = await reportCurrency(this.prisma, schoolId);
    const obligations = obligationsSql({ schoolId, currency });
    const monthDateRange = { gte: win.monthStartOnly, lt: win.monthEndOnly };
    const monthTsRange = { gte: win.monthStartUtc, lt: win.monthEndUtc };
    const [
      todayPeriod, monthPeriod, overdue, dueWeek, expenses, expenseReversals,
      payroll, payrollReversals, cafeteriaPaid, cafeteriaRefunded,
      purchasePayments, purchaseCashReturns, topOverdue,
    ] = await Promise.all([
        collectedInPeriod(this.prisma, schoolId, win.startUtc, win.endUtc, { currency }),
        collectedInPeriod(this.prisma, schoolId, win.monthStartUtc, win.monthEndUtc, { currency }),
        overdueSummary(this.prisma, { schoolId, currency }, win.dateOnly),
        this.prisma.$queryRaw<Array<{ total: string | null }>>(Prisma.sql`
          SELECT COALESCE(SUM(amount), 0) AS total
          FROM (${obligations}) o
          WHERE o."dueDate" >= ${win.dateOnly}::date
            AND o."dueDate" < (${win.dateOnly}::date + INTERVAL '7 days')`),
        this.prisma.financeExpense.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: { in: ['POSTED', 'REVERSED'] },
            date: monthDateRange,
          },
          _sum: { amount: true },
        }),
        this.prisma.financeExpense.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: 'REVERSED',
            reversedAt: monthTsRange,
          },
          _sum: { amount: true },
        }),
        // Cash basis, same as the income statement: payroll counts when
        // paid (paidDate), not when approved for the payroll month.
        this.prisma.payrollRun.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: { in: ['PAID', 'REVERSED'] },
            paidDate: monthDateRange,
          },
          _sum: { totalNet: true },
        }),
        this.prisma.payrollRun.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: 'REVERSED',
            reversedAt: monthTsRange,
            journalId: { not: null },
          },
          _sum: { totalNet: true },
        }),
        this.prisma.cafeteriaOrders.aggregate({
          where: { schoolId, status: { in: ['Completed', 'Refunded'] }, paidAt: monthTsRange },
          _sum: { totalPrice: true },
        }),
        this.prisma.cafeteriaOrders.aggregate({
          where: { schoolId, status: 'Refunded', refundedAt: monthTsRange },
          _sum: { totalPrice: true },
        }),
        this.prisma.financePurchasePayment.aggregate({
          where: { schoolId, ...(currency ? { currency } : {}), paidDate: monthDateRange },
          _sum: { amount: true },
        }),
        this.prisma.financePurchaseReturn.aggregate({
          where: { schoolId, ...(currency ? { currency } : {}), returnDate: monthDateRange },
          _sum: { cashPart: true },
        }),
        this.prisma.$queryRaw<
          Array<{ studentId: string; nameAr: string | null; fullName: string; amount: string; dueDate: Date }>
        >(Prisma.sql`
          SELECT o."studentId" AS "studentId", u."nameAr" AS "nameAr", u."fullName" AS "fullName",
                 SUM(o.amount) AS amount, MIN(o."dueDate") AS "dueDate"
          FROM (${obligations}) o
          JOIN "students" s ON s."_id" = o."studentId"
          JOIN "users" u ON u."_id" = s."userId"
          WHERE o."dueDate" < ${win.dateOnly}::date
          GROUP BY o."studentId", u."nameAr", u."fullName"
          ORDER BY amount DESC
          LIMIT 5`),
      ]);

    const todayCollected = todayPeriod.net;
    const monthCollected = monthPeriod.net;
    const monthExpenses = money(
      new Prisma.Decimal(expenses._sum.amount ?? 0).minus(expenseReversals._sum.amount ?? 0),
    );
    const monthPayroll = money(
      new Prisma.Decimal(payroll._sum.totalNet ?? 0).minus(payrollReversals._sum.totalNet ?? 0),
    );
    const monthCafeteria = money(
      new Prisma.Decimal(cafeteriaPaid._sum.totalPrice ?? 0).minus(
        cafeteriaRefunded._sum.totalPrice ?? 0,
      ),
    );
    const monthPurchases = money(
      new Prisma.Decimal(purchasePayments._sum.amount ?? 0).minus(
        purchaseCashReturns._sum.cashPart ?? 0,
      ),
    );
    // «صافي نقدي تشغيلي» — identical definition to the income
    // statement cash basis; reversals/refunds count in their own month.
    const monthNet = money(
      new Prisma.Decimal(monthCollected)
        .plus(monthCafeteria)
        .minus(monthExpenses)
        .minus(monthPayroll)
        .minus(monthPurchases),
    );

    return {
      todayCollected,
      monthCollected,
      overdueTotal: overdue.overdueTotal,
      overdueCount: overdue.overdueStudents,
      overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
      dueTodayTotal: overdue.dueTodayTotal,
      dueTodayLabelAr: FINANCE_DEFINITIONS.dueToday.labelAr,
      collectedLabelAr: FINANCE_DEFINITIONS.netCollectedPeriod.labelAr,
      dueThisWeek: money(dueWeek[0]?.total),
      monthExpenses,
      monthExpensesLabelAr: 'مصروفات مرحّلة في الشهر صافي العكس (أساس نقدي)',
      monthPayroll,
      monthPayrollLabelAr: 'رواتب مصروفة في الشهر (أساس نقدي)',
      monthCafeteria,
      monthPurchases,
      monthNet,
      monthNetLabelAr: FINANCE_DEFINITIONS.cashOperatingNet.labelAr,
      topOverdue: topOverdue.map((row) => ({
        studentId: row.studentId,
        name: displayName(row.nameAr, row.fullName),
        amount: money(row.amount),
        dueDate: new Date(row.dueDate).toISOString().slice(0, 10),
      })),
    };
  }

  // =========================================================================
  // TIMETABLE — expected weekly periods come from the grade curriculum;
  // scheduled periods come from the published timetable version when one
  // exists for the section, otherwise from teaching assignments.
  // =========================================================================
  private async timetableSection(
    schoolId: string,
    currentYearId: string | null,
    teacherCap: number,
  ): Promise<NonNullable<SchoolTodayResponse['timetable']>> {
    const sectionsTotal = await this.prisma.classes.count({
      where: { schoolId, isDeleted: false },
    });
    if (!currentYearId) {
      return {
        sectionsTotal,
        sectionsComplete: 0,
        completenessPercent: null,
        incompleteSections: [],
        overloadedTeachers: [],
        subjectsWithoutTeacher: 0,
      };
    }

    const [sections, overloaded, subjectsWithoutTeacher] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{ id: string; name: string; expected: bigint; scheduled: bigint }>
      >(Prisma.sql`
        SELECT c."_id" AS id,
               COALESCE(NULLIF(c."nameAr", ''), c."name") AS name,
               COALESCE(cur.expected, 0)::bigint AS expected,
               COALESCE(pub.scheduled, asg.scheduled, 0)::bigint AS scheduled
        FROM "classes" c
        LEFT JOIN (
          SELECT "gradeLevelId", SUM("weeklyPeriods") AS expected
          FROM "gradeLevelCurriculum"
          WHERE "schoolId" = ${schoolId}::uuid AND "academicYearId" = ${currentYearId}::uuid
          GROUP BY "gradeLevelId"
        ) cur ON cur."gradeLevelId" = c."gradeLevelId"
        LEFT JOIN (
          SELECT v."classId", COUNT(e."_id") AS scheduled
          FROM "timetableVersions" v
          JOIN "timetableVersionEntries" e ON e."versionId" = v."_id"
          WHERE v."schoolId" = ${schoolId}::uuid
            AND v."academicYearId" = ${currentYearId}::uuid
            AND v."status" = 'published'
          GROUP BY v."classId"
        ) pub ON pub."classId" = c."_id"
        LEFT JOIN (
          SELECT "classId", SUM(COALESCE("weeklyPeriods", 0)) AS scheduled
          FROM "classSubjects"
          WHERE "schoolId" = ${schoolId}::uuid AND "academicYearId" = ${currentYearId}::uuid
          GROUP BY "classId"
        ) asg ON asg."classId" = c."_id"
        WHERE c."schoolId" = ${schoolId}::uuid AND c."isDeleted" = false`),
      this.prisma.$queryRaw<
        Array<{ teacherId: string; nameAr: string | null; fullName: string; periods: bigint }>
      >(Prisma.sql`
        SELECT load."teacherId" AS "teacherId", u."nameAr" AS "nameAr",
               u."fullName" AS "fullName", load.periods::bigint AS periods
        FROM (
          SELECT "teacherId", SUM(periods) AS periods FROM (
            SELECT e."teacherId" AS "teacherId", COUNT(*) AS periods
            FROM "timetableVersionEntries" e
            JOIN "timetableVersions" v ON v."_id" = e."versionId"
            WHERE v."schoolId" = ${schoolId}::uuid
              AND v."academicYearId" = ${currentYearId}::uuid
              AND v."status" = 'published'
            GROUP BY e."teacherId"
            UNION ALL
            SELECT cs."teacherId", SUM(COALESCE(cs."weeklyPeriods", 0))
            FROM "classSubjects" cs
            WHERE cs."schoolId" = ${schoolId}::uuid
              AND cs."academicYearId" = ${currentYearId}::uuid
              AND NOT EXISTS (
                SELECT 1 FROM "timetableVersions" v2
                WHERE v2."schoolId" = ${schoolId}::uuid
                  AND v2."academicYearId" = ${currentYearId}::uuid
                  AND v2."status" = 'published'
                  AND v2."classId" = cs."classId"
              )
            GROUP BY cs."teacherId"
          ) combined
          GROUP BY "teacherId"
        ) load
        JOIN "users" u ON u."_id" = load."teacherId"
        WHERE load.periods > ${teacherCap}
        ORDER BY load.periods DESC
        LIMIT 10`),
      this.prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(DISTINCT cur."subjectId")::bigint AS count
        FROM "gradeLevelCurriculum" cur
        WHERE cur."schoolId" = ${schoolId}::uuid
          AND cur."academicYearId" = ${currentYearId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM "classSubjects" cs
            WHERE cs."schoolId" = ${schoolId}::uuid
              AND cs."academicYearId" = ${currentYearId}::uuid
              AND cs."subjectId" = cur."subjectId"
          )`),
    ]);

    const withCurriculum = sections.filter((row) => num(row.expected) > 0);
    const incomplete = withCurriculum
      .map((row) => ({
        id: row.id,
        name: row.name,
        missingPeriods: Math.max(0, num(row.expected) - num(row.scheduled)),
      }))
      .filter((row) => row.missingPeriods > 0)
      .sort((a, b) => b.missingPeriods - a.missingPeriods);
    const sectionsComplete = withCurriculum.length - incomplete.length;

    return {
      sectionsTotal,
      sectionsComplete,
      completenessPercent:
        withCurriculum.length > 0 ? round1((sectionsComplete / withCurriculum.length) * 100) : null,
      incompleteSections: incomplete.slice(0, 10),
      overloadedTeachers: overloaded.map((row) => ({
        teacherId: row.teacherId,
        name: displayName(row.nameAr, row.fullName),
        periods: num(row.periods),
        cap: teacherCap,
      })),
      subjectsWithoutTeacher: num(subjectsWithoutTeacher[0]?.count),
    };
  }

  // =========================================================================
  // RESULTS — approved/published grades of the current year only; student
  // counts are distinct students, never grade-row counts.
  // =========================================================================
  private async resultsSection(
    schoolId: string,
    currentYearId: string | null,
  ): Promise<NonNullable<SchoolTodayResponse['results']>> {
    if (!currentYearId) {
      return { weakestSubjects: [], weakestSections: [], missingGrades: 0, belowPassStudents: 0 };
    }
    const gradeWhere = Prisma.sql`
      g."schoolId" = ${schoolId}::uuid AND g."isDeleted" = false
      AND g."academicYearId" = ${currentYearId}::uuid
      AND g."status" IN ('approved', 'published')
      AND g."score" IS NOT NULL AND g."maxScore" > 0`;

    const [subjects, sections, missing, belowPass] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{ subjectId: string; name: string; averagePercent: string; students: bigint }>
      >(Prisma.sql`
        SELECT g."subjectId" AS "subjectId",
               COALESCE(NULLIF(s."nameAr", ''), s."name") AS name,
               AVG(100 * g."score" / g."maxScore") AS "averagePercent",
               COUNT(DISTINCT g."studentId")::bigint AS students
        FROM "grades" g
        JOIN "subjects" s ON s."_id" = g."subjectId"
        WHERE ${gradeWhere}
        GROUP BY g."subjectId", s."nameAr", s."name"
        ORDER BY "averagePercent" ASC
        LIMIT 3`),
      this.prisma.$queryRaw<
        Array<{ sectionId: string; name: string; averagePercent: string; students: bigint }>
      >(Prisma.sql`
        SELECT g."classId" AS "sectionId",
               COALESCE(NULLIF(c."nameAr", ''), c."name") AS name,
               AVG(100 * g."score" / g."maxScore") AS "averagePercent",
               COUNT(DISTINCT g."studentId")::bigint AS students
        FROM "grades" g
        JOIN "classes" c ON c."_id" = g."classId"
        WHERE ${gradeWhere} AND g."classId" IS NOT NULL
        GROUP BY g."classId", c."nameAr", c."name"
        ORDER BY "averagePercent" ASC
        LIMIT 3`),
      // Expected (student, subject) pairs from the grade curriculum of placed
      // students, minus pairs that already have an approved/published grade.
      this.prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS count
        FROM "studentAcademicYears" say
        JOIN "students" st ON st."_id" = say."studentId" AND st."isDeleted" = false
        JOIN "gradeLevelCurriculum" cur
          ON cur."schoolId" = ${schoolId}::uuid
         AND cur."academicYearId" = ${currentYearId}::uuid
         AND cur."gradeLevelId" = say."gradeLevelId"
        WHERE say."schoolId" = ${schoolId}::uuid
          AND say."academicYearId" = ${currentYearId}::uuid
          AND say."status" = 'Active'
          AND say."classId" IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM "grades" g
            WHERE g."schoolId" = ${schoolId}::uuid AND g."isDeleted" = false
              AND g."academicYearId" = ${currentYearId}::uuid
              AND g."status" IN ('approved', 'published')
              AND g."studentId" = say."studentId"
              AND g."subjectId" = cur."subjectId"
              AND g."score" IS NOT NULL
          )`),
      this.prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS count FROM (
          SELECT g."studentId"
          FROM "grades" g
          WHERE ${gradeWhere}
          GROUP BY g."studentId"
          HAVING AVG(100 * g."score" / g."maxScore") < 50
        ) below`),
    ]);

    return {
      weakestSubjects: subjects.map((row) => ({
        subjectId: row.subjectId,
        name: row.name,
        averagePercent: round1(num(row.averagePercent)),
        students: num(row.students),
      })),
      weakestSections: sections.map((row) => ({
        sectionId: row.sectionId,
        name: row.name,
        averagePercent: round1(num(row.averagePercent)),
        students: num(row.students),
      })),
      missingGrades: num(missing[0]?.count),
      belowPassStudents: num(belowPass[0]?.count),
    };
  }

  // =========================================================================
  // UPCOMING — activities, confirmed events and exams in the next 7 days.
  // =========================================================================
  private async upcomingSection(
    schoolId: string,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['upcoming']>> {
    const weekEndUtc = new Date(win.startUtc.getTime() + 7 * 24 * 60 * 60 * 1000);
    const weekEndOnly = new Date(win.dateOnly.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [activities, events, exams] = await Promise.all([
      this.prisma.activities.findMany({
        where: {
          schoolId,
          status: 'Active',
          startDate: { gte: win.dateOnly, lt: weekEndOnly },
        },
        orderBy: { startDate: 'asc' },
        take: 10,
        select: { id: true, name: true, nameAr: true, startDate: true, maxParticipants: true },
      }),
      this.prisma.events.findMany({
        where: {
          schoolId,
          isDeleted: false,
          eventStatus: 'Confirmed',
          startTime: { gte: win.startUtc, lt: weekEndUtc },
        },
        orderBy: { startTime: 'asc' },
        take: 10,
        select: { id: true, title: true, titleAr: true, startTime: true, maxAttendees: true },
      }),
      this.prisma.exams.findMany({
        where: { schoolId, examDate: { gte: win.dateOnly, lt: weekEndOnly } },
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
        take: 10,
        select: {
          id: true,
          name: true,
          nameAr: true,
          examDate: true,
          startTime: true,
          subject: { select: { name: true, nameAr: true } },
        },
      }),
    ]);

    const [activityCounts, eventCounts] = await Promise.all([
      activities.length
        ? this.prisma.activityRegistrations.groupBy({
            by: ['activityId'],
            where: {
              schoolId,
              activityId: { in: activities.map((a) => a.id) },
              status: 'registered',
            },
            _count: { _all: true },
          })
        : [],
      events.length
        ? this.prisma.eventAttendees.groupBy({
            by: ['eventId'],
            where: { schoolId, eventId: { in: events.map((e) => e.id) } },
            _count: { _all: true },
          })
        : [],
    ]);
    const activityRegistered = new Map<string, number>();
    for (const row of activityCounts as Array<{
      activityId: string | null;
      _count: { _all: number };
    }>) {
      if (row.activityId) activityRegistered.set(row.activityId, row._count._all);
    }
    const eventRegistered = new Map<string, number>();
    for (const row of eventCounts as Array<{ eventId: string; _count: { _all: number } }>) {
      eventRegistered.set(row.eventId, row._count._all);
    }

    const items: NonNullable<SchoolTodayResponse['upcoming']> = [
      ...activities.map((a) => ({
        id: a.id,
        type: 'activity' as const,
        title: displayName(a.nameAr, a.name),
        startsAt: (a.startDate as Date).toISOString(),
        registered: activityRegistered.get(a.id) ?? 0,
        capacity: a.maxParticipants ?? null,
      })),
      ...events.map((e) => ({
        id: e.id,
        type: 'event' as const,
        title: displayName(e.titleAr, e.title),
        startsAt: e.startTime.toISOString(),
        registered: eventRegistered.get(e.id) ?? 0,
        capacity: e.maxAttendees ?? null,
      })),
      ...exams.map((exam) => {
        const startsAt = new Date(exam.examDate);
        startsAt.setUTCHours(
          exam.startTime.getUTCHours(),
          exam.startTime.getUTCMinutes(),
          exam.startTime.getUTCSeconds(),
        );
        return {
          id: exam.id,
          type: 'exam' as const,
          title:
            displayName(exam.nameAr, exam.name) ||
            displayName(exam.subject?.nameAr, exam.subject?.name),
          startsAt: startsAt.toISOString(),
          registered: 0,
          capacity: null,
        };
      }),
    ];

    return items.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 10);
  }

  // =========================================================================
  // CLINIC — today's visits. MedicalRecords has no follow-up field, so
  // openFollowUps: open clinic follow-ups due today or overdue.
  // =========================================================================
  private async clinicSection(
    schoolId: string,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['clinic']>> {
    const [todayVisits, followUps] = await Promise.all([
      this.prisma.medicalRecords.count({ where: { schoolId, date: win.dateOnly } }),
      this.prisma.medicalFollowUps.findMany({
        where: { schoolId, status: 'open', dueDate: { lte: win.dateOnly } },
        orderBy: { dueDate: 'asc' }, take: 20,
      }),
    ]);
    const students = followUps.length
      ? await this.prisma.students.findMany({
          where: { schoolId, id: { in: followUps.map((f) => f.studentId) } },
          include: { users: { select: { fullName: true, nameAr: true } } },
        })
      : [];
    const nameBy = new Map(students.map((st) => [st.id, st.users?.nameAr || st.users?.fullName || '']));
    return {
      todayVisits,
      openFollowUps: followUps.map((f) => ({
        studentId: f.studentId, name: nameBy.get(f.studentId) ?? '',
        reason: f.reason, date: f.dueDate.toISOString().slice(0, 10),
      })),
    };
  }

  // =========================================================================
  // LIBRARY — active loans are unreturned and not marked returned.
  // =========================================================================
  private async librarySection(
    schoolId: string,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['library']>> {
    const activeLoan = Prisma.sql`
      b."schoolId" = ${schoolId}::uuid AND b."returnDate" IS NULL
      AND (b."status" IS NULL OR b."status" <> 'returned')`;

    const [summary, topOverdue] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{ overdue: bigint; due_today: bigint; longest: number | null }>
      >(Prisma.sql`
        SELECT
          COUNT(*) FILTER (WHERE b."expectedReturnDate" < ${win.startUtc})::bigint AS overdue,
          COUNT(*) FILTER (WHERE b."expectedReturnDate" >= ${win.startUtc}
                             AND b."expectedReturnDate" < ${win.endUtc})::bigint AS due_today,
          COALESCE(MAX(CASE WHEN b."expectedReturnDate" < ${win.startUtc}
            THEN FLOOR(EXTRACT(EPOCH FROM (${win.startUtc} - b."expectedReturnDate")) / 86400)
            END), 0)::int AS longest
        FROM "borrowRecords" b
        WHERE ${activeLoan}`),
      this.prisma.$queryRaw<
        Array<{
          studentId: string;
          nameAr: string | null;
          fullName: string;
          bookTitle: string;
          daysLate: number;
        }>
      >(Prisma.sql`
        SELECT b."studentId" AS "studentId", u."nameAr" AS "nameAr", u."fullName" AS "fullName",
               COALESCE(NULLIF(book."titleAr", ''), book."title") AS "bookTitle",
               FLOOR(EXTRACT(EPOCH FROM (${win.startUtc} - b."expectedReturnDate")) / 86400)::int AS "daysLate"
        FROM "borrowRecords" b
        JOIN "students" s ON s."_id" = b."studentId"
        JOIN "users" u ON u."_id" = s."userId"
        JOIN "libraryBooks" book ON book."_id" = b."bookId"
        WHERE ${activeLoan} AND b."expectedReturnDate" < ${win.startUtc}
        ORDER BY b."expectedReturnDate" ASC
        LIMIT 5`),
    ]);

    return {
      overdueLoans: num(summary[0]?.overdue),
      dueToday: num(summary[0]?.due_today),
      longestOverdueDays: num(summary[0]?.longest),
      topOverdue: topOverdue.map((row) => ({
        studentId: row.studentId,
        name: displayName(row.nameAr, row.fullName),
        bookTitle: row.bookTitle,
        daysLate: num(row.daysLate),
      })),
    };
  }

  // =========================================================================
  // COMPLAINTS — open = submitted or under review. The schema has no
  // priority or assignee, so urgentUnassigned/priority are honest nulls.
  // =========================================================================
  private async complaintsSection(
    schoolId: string,
    win: DayWindow,
  ): Promise<NonNullable<SchoolTodayResponse['complaints']>> {
    const openWhere: Prisma.ComplaintsWhereInput = {
      schoolId,
      status: { in: ['SUBMITTED', 'UNDER_REVIEW'] },
    };
    const [open, oldest] = await Promise.all([
      this.prisma.complaints.count({ where: openWhere }),
      this.prisma.complaints.findMany({
        where: openWhere,
        orderBy: { createdAt: 'asc' },
        take: 5,
        select: {
          id: true,
          subject: true,
          createdAt: true,
          relatedStudent: {
            select: { users: { select: { fullName: true, nameAr: true } } },
          },
        },
      }),
    ]);

    return {
      open,
      urgentUnassigned: null,
      oldest: oldest.map((complaint) => ({
        id: complaint.id,
        title: complaint.subject,
        studentName: complaint.relatedStudent
          ? displayName(
              complaint.relatedStudent.users?.nameAr,
              complaint.relatedStudent.users?.fullName,
            ) || null
          : null,
        ageDays: Math.max(
          0,
          Math.round(
            (win.dateOnly.getTime() -
              Date.UTC(
                complaint.createdAt.getUTCFullYear(),
                complaint.createdAt.getUTCMonth(),
                complaint.createdAt.getUTCDate(),
              )) /
              86400000,
          ),
        ),
        priority: null,
      })),
    };
  }

  // =========================================================================
  // ADMISSION — pending placement from the shared definition; capacity is
  // the sum of section maxStudents, null when any section has none recorded.
  // =========================================================================
  private async admissionSection(
    schoolId: string,
    currentYearId: string | null,
  ): Promise<NonNullable<SchoolTodayResponse['admission']>> {
    const [pendingPlacement, grades, classes, enrolledRows] = await Promise.all([
      currentYearId
        ? this.prisma.studentAcademicYears.count({
            where: pendingPlacementWhere(schoolId, currentYearId),
          })
        : Promise.resolve(null),
      this.prisma.gradeLevels.findMany({
        where: { schoolId, isDeleted: false },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, nameAr: true },
      }),
      this.prisma.classes.findMany({
        where: { schoolId, isDeleted: false },
        select: { gradeLevelId: true, maxStudents: true },
      }),
      currentYearId
        ? this.prisma.studentAcademicYears.groupBy({
            by: ['gradeLevelId'],
            where: {
              schoolId,
              academicYearId: currentYearId,
              students: { isDeleted: false },
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    const capacityByGrade = new Map<string, number | null>();
    for (const cls of classes) {
      const current = capacityByGrade.get(cls.gradeLevelId);
      if (current === null) continue;
      if (cls.maxStudents == null) {
        capacityByGrade.set(cls.gradeLevelId, null);
      } else {
        capacityByGrade.set(cls.gradeLevelId, (current ?? 0) + cls.maxStudents);
      }
    }
    const enrolledByGrade = new Map<string, number>();
    for (const row of enrolledRows as Array<{ gradeLevelId: string; _count: { _all: number } }>) {
      enrolledByGrade.set(row.gradeLevelId, row._count._all);
    }

    const byGrade = grades.map((grade) => {
      const capacity = capacityByGrade.has(grade.id) ? capacityByGrade.get(grade.id)! : null;
      const enrolled = enrolledByGrade.get(grade.id) ?? 0;
      return {
        gradeId: grade.id,
        name: displayName(grade.nameAr, grade.name),
        capacity,
        enrolled,
        available: capacity == null ? null : capacity - enrolled,
      };
    });
    const known = byGrade.filter((row) => row.available != null);

    return {
      pendingPlacement,
      seatsAvailable: known.length
        ? known.reduce((sum, row) => sum + Math.max(0, row.available as number), 0)
        : null,
      byGrade,
    };
  }

  // =========================================================================
  // MESSAGING — failed/dead-letter outbox deliveries of the last 7 days.
  // =========================================================================
  private async messagingSection(
    schoolId: string,
    now: Date,
  ): Promise<NonNullable<SchoolTodayResponse['messaging']>> {
    const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const where: Prisma.OutboxEventsWhereInput = {
      schoolId,
      status: { in: ['Failed', 'DeadLetter'] },
      createdAt: { gte: since },
    };
    const [failedLast7Days, recent] = await Promise.all([
      this.prisma.outboxEvents.count({ where }),
      this.prisma.outboxEvents.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: { eventType: true, payload: true, lastError: true, updatedAt: true },
      }),
    ]);

    const payloadOf = (row: (typeof recent)[number]) =>
      (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<
        string,
        unknown
      >;

    // Resolve recipient names for payloads that only carry a user id.
    const userIds = [
      ...new Set(
        recent
          .map((row) => payloadOf(row))
          .filter((payload) => !payload.recipientName)
          .map((payload) => (payload.recipientUserId || payload.userId) as string | undefined)
          .filter((id): id is string => typeof id === 'string'),
      ),
    ];
    const users = userIds.length
      ? await this.prisma.users.findMany({
          where: { id: { in: userIds }, schoolId },
          select: { id: true, fullName: true, nameAr: true },
        })
      : [];
    const nameById = new Map(users.map((u) => [u.id, displayName(u.nameAr, u.fullName)]));

    return {
      failedLast7Days,
      recentFailed: recent.map((row) => {
        const payload = payloadOf(row);
        const recipientId = (payload.recipientUserId || payload.userId) as string | undefined;
        return {
          parentName:
            (typeof payload.recipientName === 'string' && payload.recipientName) ||
            (recipientId ? (nameById.get(recipientId) ?? null) : null),
          channel:
            (typeof payload.channel === 'string' && payload.channel) ||
            row.eventType.split('.').pop() ||
            null,
          at: row.updatedAt.toISOString(),
          reason: row.lastError ?? null,
        };
      }),
    };
  }
}
