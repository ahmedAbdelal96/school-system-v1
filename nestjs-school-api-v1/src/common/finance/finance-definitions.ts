import { Prisma } from '@prisma/client';

/**
 * ============================================================================
 * ONE DEFINITION PER NUMBER (قاعدة ذهبية)
 * ============================================================================
 * Every finance surface (school day, finance reports, collection overview,
 * student file, student statement, receipt, print, Excel, parent alert)
 * must read its numbers from the definitions in this file, so the same
 * number can never differ between two screens. Differently-based numbers
 * carry different explicit Arabic names (see FINANCE_DEFINITIONS).
 *
 * Canonical definitions:
 * - المتأخرات (overdue): the part of what a student owes that was already
 *   due BEFORE today (school timezone) and is still unpaid: unpaid
 *   installment balances with dueDate < school-today, plus whole invoices
 *   that have no installments and whose dueDate < school-today. An amount
 *   due today is "مستحق اليوم", never overdue before the school day ends.
 * - إجمالي المستحق (outstanding): sum of POSITIVE invoice balances only.
 *   A student credit balance is never netted silently against it.
 * - رصيد الطالب الدائن (student credit): money held for the student
 *   (fee_student_credits remaining + any legacy negative invoice balance),
 *   always shown separately.
 * - صافي التحصيل في فترة (net collected in a period): payments whose
 *   paymentDate falls in the period MINUS reversals whose reversal date
 *   (fee_payment_reversals.createdAt) falls in the period. A reversal is
 *   attributed to the day it happened, not to the original payment day,
 *   so a partially reversed payment contributes its net (800 of 1000
 *   reversed by 200) instead of disappearing.
 * - القسط القادم (next installment): the earliest unpaid obligation whose
 *   dueDate is today or later (school timezone). Overdue amounts are not
 *   "next"; they are متأخرات.
 * ============================================================================
 */

export const FINANCE_DEFINITIONS = {
  overdue: {
    labelAr: 'المتأخرات المستحقة قبل اليوم',
    definitionAr:
      'أرصدة الأقساط غير المسددة التي حلّ موعدها قبل اليوم بتوقيت المدرسة، مضافًا إليها الفواتير بلا أقساط التي حلّ موعدها قبل اليوم. المستحق اليوم ليس متأخرًا قبل نهاية اليوم.',
  },
  dueToday: {
    labelAr: 'المستحق اليوم',
    definitionAr: 'أرصدة الأقساط والفواتير بلا أقساط التي يحل موعدها اليوم بتوقيت المدرسة ولم تُسدد بعد.',
  },
  outstandingAllYears: {
    labelAr: 'إجمالي المستحق على الطالب (كل السنوات)',
    definitionAr: 'مجموع أرصدة الفواتير الموجبة غير الملغاة في كل السنوات، دون خصم أي رصيد دائن.',
  },
  outstandingCurrentYear: {
    labelAr: 'المستحق على الطالب (السنة الحالية)',
    definitionAr: 'مجموع أرصدة الفواتير الموجبة غير الملغاة في السنة الدراسية الحالية فقط.',
  },
  studentCredit: {
    labelAr: 'رصيد الطالب الدائن لدى المدرسة',
    definitionAr:
      'مبالغ محتجزة لصالح الطالب (تسوية زائدة، نشاط مدفوع أُلغي، دفعة إلكترونية لم تُطبق) تظهر منفصلة ولا تُخصم صامتًا من المستحق.',
  },
  netCollectedPeriod: {
    labelAr: 'صافي التحصيل في الفترة (العكس بتاريخ العكس)',
    definitionAr:
      'الدفعات المسجلة داخل الفترة مطروحًا منها الإعكاسات التي حدثت داخل الفترة نفسها، أيًا كان تاريخ الدفعة الأصلية.',
  },
  grossCollectedPeriod: {
    labelAr: 'إجمالي التحصيل قبل العكس في الفترة',
    definitionAr: 'مجموع الدفعات المسجلة داخل الفترة قبل طرح أي عكس.',
  },
  reversalsPeriod: {
    labelAr: 'إعكاسات الفترة',
    definitionAr: 'مجموع مبالغ العكس التي حدثت داخل الفترة، منسوبة لتاريخ العكس.',
  },
  cashOperatingNet: {
    labelAr: 'صافي نقدي تشغيلي (تحصيل وكافتيريا ناقص مصروفات ورواتب مدفوعة ومدفوعات موردين)',
    definitionAr:
      'أساس نقدي: صافي تحصيل الرسوم (العكس بتاريخه) + مبيعات الكافتيريا المدفوعة بتاريخ الدفع ناقص استرداداتها بتاريخ الاسترداد − المصروفات المرحّلة بتاريخها مضافًا إليها عكسها بتاريخ العكس − الرواتب المصروفة بتاريخ الصرف مضافًا إليها عكسها − مدفوعات الموردين بتاريخ الدفع مضافًا إليها مرتجعات المشتريات النقدية بتاريخ المرتجع. لا يشمل فواتير غير محصلة ولا التزامات غير مدفوعة.',
  },
  accrualLedgerNet: {
    labelAr: 'صافي استحقاقي دفتري (إيرادات الدفتر ناقص مصروفات الدفتر)',
    definitionAr:
      'أساس استحقاقي من قيود الدفتر فقط: إيراد الرسوم الصافي من الضريبة عند الإصدار + إيراد الكافتيريا عند البيع − الخصومات والمصروفات والرواتب الإجمالية عند الاعتماد والمشتريات عند الاستلام، والعكس بتاريخ حدوثه. يختلف عن الصافي النقدي التشغيلي ولا يختلط به.',
  },
  supplierPayable: {
    labelAr: 'مستحق الموردين (مستلم غير مدفوع)',
    definitionAr:
      'مشتريات مستلمة أو مدفوعة جزئيًا: الإجمالي ناقص المرتجع ناقص المدفوع. الطلبات غير المستلمة ليست مستحقًا وتظهر برقم منفصل باسمها.',
  },
  outstandingPurchaseOrders: {
    labelAr: 'طلبات مشتريات قائمة غير مستلمة',
    definitionAr: 'طلبات بحالة ORDERED لم تُستلم بعد؛ ليست التزامًا ولا تدخل مستحق الموردين.',
  },
  nextInstallment: {
    labelAr: 'القسط القادم',
    definitionAr: 'أقرب التزام غير مسدد يحل موعده اليوم أو بعده بتوقيت المدرسة؛ المتأخرات ليست قسطًا قادمًا.',
  },
} as const;

export const money2 = (value: unknown): number =>
  Math.round(Number(value ?? 0) * 100) / 100;

export interface SchoolDayWindow {
  /** School-local calendar date, YYYY-MM-DD. */
  date: string;
  timeZone: string;
  /** UTC instant of school-local midnight today / tomorrow (exclusive). */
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

function tzOffsetMs(now: Date, timeZone: string, year: number, month: number, day: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const t = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wallAsUtc = Date.UTC(year, month - 1, day, t('hour'), t('minute'), t('second'));
  return wallAsUtc - Math.floor(now.getTime() / 1000) * 1000;
}

/** School-local day/month windows derived from the configured timezone. */
export function schoolDayWindow(now: Date, timeZone: string): SchoolDayWindow {
  let tz = timeZone || 'Asia/Riyadh';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
  } catch {
    tz = 'Asia/Riyadh';
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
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
  const localAsUtc = Date.UTC(year, month - 1, day);
  const offsetMs = tzOffsetMs(now, tz, year, month, day);
  const startUtc = new Date(localAsUtc - offsetMs);
  // Tomorrow's local midnight: recompute offset at that instant so DST
  // transitions do not shift the boundary.
  const approxTomorrow = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  const tParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(approxTomorrow);
  const tg = (type: string) => Number(tParts.find((p) => p.type === type)?.value);
  const tomorrowLocalAsUtc = Date.UTC(tg('year'), tg('month') - 1, tg('day'));
  const endUtc = new Date(
    tomorrowLocalAsUtc - tzOffsetMs(approxTomorrow, tz, tg('year'), tg('month'), tg('day')),
  );
  const monthStartOnly = new Date(Date.UTC(year, month - 1, 1));
  const monthEndOnly = new Date(Date.UTC(year, month, 1));
  const monthOffset = tzOffsetMs(
    new Date(monthStartOnly.getTime() - offsetMs),
    tz,
    year,
    month,
    1,
  );
  const nextMonthOffset = tzOffsetMs(
    new Date(monthEndOnly.getTime() - offsetMs),
    tz,
    month === 12 ? year + 1 : year,
    month === 12 ? 1 : month + 1,
    1,
  );
  return {
    date,
    timeZone: tz,
    startUtc,
    endUtc,
    dateOnly: new Date(localAsUtc),
    monthStartUtc: new Date(monthStartOnly.getTime() - monthOffset),
    monthEndUtc: new Date(monthEndOnly.getTime() - nextMonthOffset),
    monthStartOnly,
    monthEndOnly,
    year,
    month,
  };
}

/** The school's configured timezone (settings), never the server's. */
export async function resolveSchoolTimeZone(client: any, schoolId: string): Promise<string> {
  try {
    const settings = await client?.schoolSettings?.findUnique?.({
      where: { schoolId },
      select: { timezone: true },
    });
    const tz = settings?.timezone;
    if (tz) {
      new Intl.DateTimeFormat('en-CA', { timeZone: tz });
      return tz;
    }
  } catch {
    /* fall through to the documented default */
  }
  return 'Asia/Riyadh';
}

export async function schoolWindowFor(
  client: any,
  schoolId: string,
  now = new Date(),
): Promise<SchoolDayWindow> {
  return schoolDayWindow(now, await resolveSchoolTimeZone(client, schoolId));
}

/**
 * The school's currency for report aggregation: rows explicitly in a
 * different currency (or with no currency snapshot) are never summed
 * into a school-currency total. Null when unconfigured (no filter can
 * be applied honestly then).
 */
export async function reportCurrency(client: any, schoolId: string): Promise<string | null> {
  try {
    const settings = await client?.schoolSettings?.findUnique?.({
      where: { schoolId },
      select: { currency: true },
    });
    const code = String(settings?.currency ?? '').trim().toUpperCase();
    return code || null;
  } catch {
    return null;
  }
}

export interface ObligationScope {
  currency?: string | null;
  schoolId: string;
  studentId?: string;
  studentIds?: string[];
  academicYearId?: string | null;
  structureIds?: string[];
}

/**
 * The one obligations relation: unpaid installment balances plus whole
 * invoices that have no installment plan. Columns: invoiceId, studentId,
 * academicYearId, amount, dueDate.
 */
export function obligationsSql(scope: ObligationScope): Prisma.Sql {
  const studentFilter = scope.studentId
    ? Prisma.sql`AND fi."studentId" = ${scope.studentId}::uuid`
    : scope.studentIds?.length
      ? Prisma.sql`AND fi."studentId" IN (${Prisma.join(scope.studentIds.map((id) => Prisma.sql`${id}::uuid`))})`
      : Prisma.empty;
  const yearFilter = scope.academicYearId
    ? Prisma.sql`AND fi."academicYearId" = ${scope.academicYearId}::uuid`
    : Prisma.empty;
  const structureFilter = scope.structureIds?.length
    ? Prisma.sql`AND fi."structureId" IN (${Prisma.join(scope.structureIds.map((id) => Prisma.sql`${id}::uuid`))})`
    : Prisma.empty;
  const currencyFilter = scope.currency
    ? Prisma.sql`AND fi."currency" = ${scope.currency}`
    : Prisma.empty;
  return Prisma.sql`
    SELECT fi."_id" AS "invoiceId", fi."studentId" AS "studentId",
           fi."academicYearId" AS "academicYearId",
           inst."balance" AS amount, inst."dueDate" AS "dueDate"
    FROM "fee_installments" inst
    JOIN "fee_invoices" fi ON fi."_id" = inst."invoiceId"
    WHERE inst."schoolId" = ${scope.schoolId}::uuid AND fi."schoolId" = ${scope.schoolId}::uuid
      AND inst."balance" > 0 AND fi."isVoided" = false
      ${studentFilter} ${yearFilter} ${structureFilter} ${currencyFilter}
    UNION ALL
    SELECT fi."_id", fi."studentId", fi."academicYearId", fi."balanceAmount", fi."dueDate"
    FROM "fee_invoices" fi
    WHERE fi."schoolId" = ${scope.schoolId}::uuid AND fi."isVoided" = false
      AND fi."balanceAmount" > 0
      ${studentFilter} ${yearFilter} ${structureFilter} ${currencyFilter}
      AND NOT EXISTS (SELECT 1 FROM "fee_installments" i2 WHERE i2."invoiceId" = fi."_id")`;
}

export interface OverdueSummary {
  /** المتأخرات المستحقة قبل اليوم */
  overdueTotal: number;
  overdueObligations: number;
  overdueInvoices: number;
  overdueStudents: number;
  /** المستحق اليوم (ليس متأخرًا) */
  dueTodayTotal: number;
  /** إجمالي الالتزامات غير المسددة من الأقساط/الفواتير بلا أقساط */
  obligationsTotal: number;
  asOfDate: string;
}

export async function overdueSummary(
  client: any,
  scopeIn: ObligationScope,
  todayOnly: Date,
): Promise<OverdueSummary> {
  const scope = { ...scopeIn, currency: scopeIn.currency ?? (await reportCurrency(client, scopeIn.schoolId)) };
  const rows = await client.$queryRaw(Prisma.sql`
    SELECT
      COALESCE(SUM(amount) FILTER (WHERE "dueDate" < ${todayOnly}::date), 0) AS overdue_total,
      COUNT(*) FILTER (WHERE "dueDate" < ${todayOnly}::date)::int AS overdue_obligations,
      COUNT(DISTINCT "invoiceId") FILTER (WHERE "dueDate" < ${todayOnly}::date)::int AS overdue_invoices,
      COUNT(DISTINCT "studentId") FILTER (WHERE "dueDate" < ${todayOnly}::date)::int AS overdue_students,
      COALESCE(SUM(amount) FILTER (WHERE "dueDate" = ${todayOnly}::date), 0) AS due_today_total,
      COALESCE(SUM(amount), 0) AS obligations_total
    FROM (${obligationsSql(scope)}) o`);
  const row = rows[0] ?? {};
  return {
    overdueTotal: money2(row.overdue_total),
    overdueObligations: Number(row.overdue_obligations ?? 0),
    overdueInvoices: Number(row.overdue_invoices ?? 0),
    overdueStudents: Number(row.overdue_students ?? 0),
    dueTodayTotal: money2(row.due_today_total),
    obligationsTotal: money2(row.obligations_total),
    asOfDate: todayOnly.toISOString().slice(0, 10),
  };
}

/** إجمالي المستحق: positive invoice balances only, never netted. */
export async function outstandingTotal(
  client: any,
  scopeIn: ObligationScope,
): Promise<number> {
  const scope = { ...scopeIn, currency: scopeIn.currency ?? (await reportCurrency(client, scopeIn.schoolId)) };
  const rows = await client.$queryRaw(Prisma.sql`
    SELECT COALESCE(SUM("balanceAmount"), 0) AS total
    FROM "fee_invoices" fi
    WHERE fi."schoolId" = ${scope.schoolId}::uuid AND fi."isVoided" = false
      AND fi."balanceAmount" > 0
      ${scope.studentId ? Prisma.sql`AND fi."studentId" = ${scope.studentId}::uuid` : Prisma.empty}
      ${scope.studentIds?.length ? Prisma.sql`AND fi."studentId" IN (${Prisma.join(scope.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
      ${scope.academicYearId ? Prisma.sql`AND fi."academicYearId" = ${scope.academicYearId}::uuid` : Prisma.empty}
      ${scope.structureIds?.length ? Prisma.sql`AND fi."structureId" IN (${Prisma.join(scope.structureIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
      ${scope.currency ? Prisma.sql`AND fi."currency" = ${scope.currency}` : Prisma.empty}`);
  return money2(rows[0]?.total);
}

/** رصيد الطالب الدائن: explicit credit rows + legacy negative balances. */
export async function studentCreditTotal(
  client: any,
  schoolId: string,
  studentId?: string,
): Promise<number> {
  const currency = await reportCurrency(client, schoolId);
  const rows = await client.$queryRaw(Prisma.sql`
    SELECT
      (SELECT COALESCE(SUM("remainingAmount"), 0) FROM "fee_student_credits"
        WHERE "schoolId" = ${schoolId}::uuid AND "remainingAmount" > 0
          ${currency ? Prisma.sql`AND "currency" = ${currency}` : Prisma.empty}
        ${studentId ? Prisma.sql`AND "studentId" = ${studentId}::uuid` : Prisma.empty})
      +
      (SELECT COALESCE(SUM(-"balanceAmount"), 0) FROM "fee_invoices"
        WHERE "schoolId" = ${schoolId}::uuid AND "isVoided" = false AND "balanceAmount" < 0
          ${currency ? Prisma.sql`AND "currency" = ${currency}` : Prisma.empty}
        ${studentId ? Prisma.sql`AND "studentId" = ${studentId}::uuid` : Prisma.empty})
      AS total`);
  return money2(rows[0]?.total);
}

export interface CollectedPeriod {
  gross: number;
  reversals: number;
  /** صافي التحصيل في الفترة (العكس بتاريخ العكس) */
  net: number;
  paymentsCount: number;
  reversalsCount: number;
  byMethod: Array<{
    method: string;
    channel: string;
    count: number;
    gross: number;
    reversals: number;
    net: number;
  }>;
}

/**
 * صافي التحصيل في فترة: payments in [fromUtc, toUtc) minus reversals that
 * HAPPENED in [fromUtc, toUtc), regardless of the original payment date.
 * The upper bound is exclusive and always applied, so future-dated rows
 * never leak into "today"/"this month".
 */
export async function collectedInPeriod(
  client: any,
  schoolId: string,
  fromUtc: Date,
  toUtc: Date,
  opts: { studentIds?: string[]; academicYearId?: string | null; structureIds?: string[]; cashierUserId?: string; currency?: string | null } = {},
): Promise<CollectedPeriod> {
  const currency = opts.currency ?? (await reportCurrency(client, schoolId));
  const paymentCurrencyFilter = currency ? Prisma.sql`AND p."currency" = ${currency}` : Prisma.empty;
  const reversalCurrencyFilter = currency ? Prisma.sql`AND r."currency" = ${currency}` : Prisma.empty;
  const invoiceFilter = Prisma.sql`
    ${opts.academicYearId ? Prisma.sql`AND fi."academicYearId" = ${opts.academicYearId}::uuid` : Prisma.empty}
    ${opts.structureIds?.length ? Prisma.sql`AND fi."structureId" IN (${Prisma.join(opts.structureIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}`;
  const [totals, byMethod] = await Promise.all([
    client.$queryRaw(Prisma.sql`
      SELECT
        (SELECT COALESCE(SUM(p.amount), 0) FROM "fee_payments" p
          JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE p."schoolId" = ${schoolId}::uuid
            AND p."paymentDate" >= ${fromUtc} AND p."paymentDate" < ${toUtc}
            ${opts.studentIds?.length ? Prisma.sql`AND p."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${opts.cashierUserId ? Prisma.sql`AND p."receivedByUserId" = ${opts.cashierUserId}::uuid` : Prisma.empty}
            ${invoiceFilter} ${paymentCurrencyFilter}) AS gross,
        (SELECT COUNT(*)::int FROM "fee_payments" p
          JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE p."schoolId" = ${schoolId}::uuid
            AND p."paymentDate" >= ${fromUtc} AND p."paymentDate" < ${toUtc}
            ${opts.studentIds?.length ? Prisma.sql`AND p."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${opts.cashierUserId ? Prisma.sql`AND p."receivedByUserId" = ${opts.cashierUserId}::uuid` : Prisma.empty}
            ${invoiceFilter} ${paymentCurrencyFilter}) AS payments_count,
        (SELECT COALESCE(SUM(r.amount), 0) FROM "fee_payment_reversals" r
          JOIN "fee_payments" p ON p."_id" = r."paymentId"
          JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE r."schoolId" = ${schoolId}::uuid
            AND r."createdAt" >= ${fromUtc} AND r."createdAt" < ${toUtc}
            ${opts.studentIds?.length ? Prisma.sql`AND r."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${opts.cashierUserId ? Prisma.sql`AND COALESCE(r."reversedBy", p."receivedByUserId") = ${opts.cashierUserId}::uuid` : Prisma.empty}
            ${invoiceFilter} ${reversalCurrencyFilter}) AS reversals,
        (SELECT COUNT(*)::int FROM "fee_payment_reversals" r
          JOIN "fee_payments" p ON p."_id" = r."paymentId"
          JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
          WHERE r."schoolId" = ${schoolId}::uuid
            AND r."createdAt" >= ${fromUtc} AND r."createdAt" < ${toUtc}
            ${opts.studentIds?.length ? Prisma.sql`AND r."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
            ${opts.cashierUserId ? Prisma.sql`AND COALESCE(r."reversedBy", p."receivedByUserId") = ${opts.cashierUserId}::uuid` : Prisma.empty}
            ${invoiceFilter} ${reversalCurrencyFilter}) AS reversals_count`),
    client.$queryRaw(Prisma.sql`
      SELECT method, channel,
             SUM(cnt)::int AS count, SUM(gross) AS gross, SUM(reversals) AS reversals
      FROM (
        SELECT p.method::text AS method, COALESCE(p.channel, 'cashier') AS channel,
               COUNT(*) AS cnt, SUM(p.amount) AS gross, 0::numeric AS reversals
        FROM "fee_payments" p
        JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
        WHERE p."schoolId" = ${schoolId}::uuid
          AND p."paymentDate" >= ${fromUtc} AND p."paymentDate" < ${toUtc}
          ${opts.studentIds?.length ? Prisma.sql`AND p."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
          ${opts.cashierUserId ? Prisma.sql`AND p."receivedByUserId" = ${opts.cashierUserId}::uuid` : Prisma.empty}
          ${invoiceFilter} ${paymentCurrencyFilter}
        GROUP BY 1, 2
        UNION ALL
        SELECT p.method::text, COALESCE(p.channel, 'cashier'),
               0, 0::numeric, SUM(r.amount)
        FROM "fee_payment_reversals" r
        JOIN "fee_payments" p ON p."_id" = r."paymentId"
        JOIN "fee_invoices" fi ON fi."_id" = p."invoiceId"
        WHERE r."schoolId" = ${schoolId}::uuid
          AND r."createdAt" >= ${fromUtc} AND r."createdAt" < ${toUtc}
          ${opts.studentIds?.length ? Prisma.sql`AND r."studentId" IN (${Prisma.join(opts.studentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
          ${opts.cashierUserId ? Prisma.sql`AND COALESCE(r."reversedBy", p."receivedByUserId") = ${opts.cashierUserId}::uuid` : Prisma.empty}
          ${invoiceFilter} ${reversalCurrencyFilter}
        GROUP BY 1, 2
      ) combined
      GROUP BY method, channel
      ORDER BY SUM(gross) - SUM(reversals) DESC`),
  ]);
  const row = totals[0] ?? {};
  const gross = money2(row.gross);
  const reversals = money2(row.reversals);
  return {
    gross,
    reversals,
    net: money2(gross - reversals),
    paymentsCount: Number(row.payments_count ?? 0),
    reversalsCount: Number(row.reversals_count ?? 0),
    byMethod: (byMethod as any[]).map((r) => ({
      method: r.method,
      channel: r.channel,
      count: Number(r.count ?? 0),
      gross: money2(r.gross),
      reversals: money2(r.reversals),
      net: money2(Number(r.gross ?? 0) - Number(r.reversals ?? 0)),
    })),
  };
}

/** Window for an explicit school-local calendar date (YYYY-MM-DD). */
export function schoolWindowForDate(dateStr: string, timeZone: string): SchoolDayWindow {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  // Noon UTC is inside the same local date for every real timezone offset
  // between -12 and +12; for +13/+14 it is still the same date at noon UTC
  // only when offset < 12h... use a search: find the instant whose local
  // date equals the target by scanning from UTC midnight of the target.
  let instant = Date.UTC(y, m - 1, d, 12);
  for (let i = 0; i < 4; i += 1) {
    const win = schoolDayWindow(new Date(instant), timeZone);
    if (win.date === dateStr.slice(0, 10)) return win;
    const diffDays = Math.round(
      (Date.UTC(y, m - 1, d) - Date.parse(`${win.date}T00:00:00.000Z`)) / 86400000,
    );
    instant += diffDays * 86400000;
  }
  return schoolDayWindow(new Date(instant), timeZone);
}

/** Overdue aging buckets from the same obligations relation. */
export async function overdueAging(
  client: any,
  scope: ObligationScope,
  todayOnly: Date,
): Promise<{
  under30Days: number;
  between30And60Days: number;
  over60Days: number;
  studentsOver60Days: number;
}> {
  const rows = await client.$queryRaw(Prisma.sql`
    SELECT
      COALESCE(SUM(amount) FILTER (WHERE (${todayOnly}::date - "dueDate") BETWEEN 1 AND 30), 0) AS under_30,
      COALESCE(SUM(amount) FILTER (WHERE (${todayOnly}::date - "dueDate") BETWEEN 31 AND 60), 0) AS between_30_60,
      COALESCE(SUM(amount) FILTER (WHERE (${todayOnly}::date - "dueDate") > 60), 0) AS over_60,
      COUNT(DISTINCT "studentId") FILTER (WHERE (${todayOnly}::date - "dueDate") > 60)::int AS students_over_60
    FROM (${obligationsSql(scope)}) o
    WHERE o."dueDate" < ${todayOnly}::date`);
  const row = rows[0] ?? {};
  return {
    under30Days: money2(row.under_30),
    between30And60Days: money2(row.between_30_60),
    over60Days: money2(row.over_60),
    studentsOver60Days: Number(row.students_over_60 ?? 0),
  };
}
