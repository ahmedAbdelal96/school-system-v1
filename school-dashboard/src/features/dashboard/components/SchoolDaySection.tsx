'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  HeartPulse,
  MessageSquareWarning,
  RefreshCw,
  Sun,
  TableProperties,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useDashboardToday } from '@/lib/api/hooks/use-dashboard';
import type { DashboardToday, SchoolDaySectionKey } from '@/types/school-day';

/**
 * "School day" overview: computed numbers for today from GET /dashboard/today.
 * Sections the caller's role may not see arrive null and are not rendered.
 * Every card and every name is one click to the matching filtered list
 * (list pages seed their filters from the query string).
 */

const SECTION_ORDER: SchoolDaySectionKey[] = [
  'attendance',
  'finance',
  'timetable',
  'results',
  'upcoming',
  'clinic',
  'library',
  'complaints',
  'admission',
  'messaging',
];

const SECTION_ICONS: Record<SchoolDaySectionKey, { icon: LucideIcon; tint: string }> = {
  attendance: { icon: ClipboardCheck, tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  finance: { icon: Wallet, tint: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  timetable: { icon: TableProperties, tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
  results: { icon: GraduationCap, tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
  upcoming: { icon: CalendarClock, tint: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  clinic: { icon: HeartPulse, tint: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
  library: { icon: BookOpen, tint: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  complaints: { icon: AlertTriangle, tint: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
  admission: { icon: UserPlus, tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  messaging: { icon: MessageSquareWarning, tint: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
};

interface SchoolDaySectionProps {
  /** full = admin dashboard; role = compact strip inside a role home */
  variant?: 'full' | 'role';
  /** Restrict to these sections (role homes); backend nulls still apply. */
  sections?: SchoolDaySectionKey[];
}

export function SchoolDaySection({ variant = 'full', sections }: SchoolDaySectionProps) {
  const t = useTranslations('dashboard.today');
  const locale = useLocale();
  const { data, isLoading, isError, refetch } = useDashboardToday();

  if (isLoading) {
    return (
      <section aria-busy="true" aria-label={t('title')} className="space-y-4">
        <div className="h-7 w-48 animate-pulse rounded-xl bg-surface-tertiary" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-border-light bg-surface-secondary" />
          ))}
        </div>
      </section>
    );
  }

  if (isError || !data) {
    // A role home must not break because today's numbers are unavailable.
    if (variant === 'role') return null;
    return (
      <section className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
            <Sun className="h-5 w-5 text-amber-500" aria-hidden />
            {t('title')}
          </h2>
          <button
            type="button"
            onClick={() => void refetch()}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-border-light px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t('retry')}
          </button>
        </div>
        <p className="mt-2 text-sm text-text-muted">{t('error')}</p>
      </section>
    );
  }

  const visible = SECTION_ORDER.filter(
    (key) => (!sections || sections.includes(key)) && data[key] !== null && data[key] !== undefined,
  );

  if (visible.length === 0) {
    if (variant === 'role') return null;
    return (
      <section className="rounded-2xl border border-dashed border-border-light bg-surface-secondary p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
          <Sun className="h-5 w-5 text-amber-500" aria-hidden />
          {t('title')}
        </h2>
        <p className="mt-2 text-sm text-text-muted">{t('noSections')}</p>
      </section>
    );
  }

  const fmt = {
    num: (value: number | null | undefined) =>
      value === null || value === undefined
        ? '—'
        : new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US').format(value),
    percent: (value: number | null | undefined) =>
      value === null || value === undefined
        ? '—'
        : `${new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 1 }).format(value)}${locale === 'ar' ? '٪' : '%'}`,
    money: (value: number | null | undefined) => {
      if (value === null || value === undefined) return '—';
      if (data.currency) {
        try {
          return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
            style: 'currency',
            currency: data.currency,
            maximumFractionDigits: 2,
          }).format(value);
        } catch {
          return `${fmt.num(value)} ${data.currency}`;
        }
      }
      return fmt.num(value);
    },
    date: (value: string | null | undefined) => {
      if (!value) return '—';
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime())
        ? value
        : parsed.toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
    },
    dateTime: (value: string) => {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime())
        ? value
        : parsed.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          });
    },
  };

  return (
    <section aria-label={t('title')} className="space-y-4">
      <header>
        <h2 className="flex items-center gap-2 text-lg font-black tracking-tight text-text-primary sm:text-xl">
          <span className="rounded-lg bg-amber-500/10 p-1.5 text-amber-600 dark:text-amber-400">
            <Sun className="h-5 w-5" aria-hidden />
          </span>
          {t('title')}
          <span className="text-sm font-semibold text-text-muted">{fmt.date(data.date)}</span>
        </h2>
        <p className="mt-1 text-xs text-text-secondary sm:text-sm">
          {variant === 'role' ? t('roleSubtitle') : t('subtitle')}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((key) => (
          <SectionCard key={key} sectionKey={key} data={data} fmt={fmt} />
        ))}
      </div>
    </section>
  );
}

type Fmt = {
  num: (v: number | null | undefined) => string;
  percent: (v: number | null | undefined) => string;
  money: (v: number | null | undefined) => string;
  date: (v: string | null | undefined) => string;
  dateTime: (v: string) => string;
};

function CardShell({
  sectionKey,
  href,
  headline,
  headlineLabel,
  children,
}: {
  sectionKey: SchoolDaySectionKey;
  href: string;
  headline: string;
  headlineLabel: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations('dashboard.today');
  const { icon: Icon, tint } = SECTION_ICONS[sectionKey];
  return (
    <article className="flex flex-col rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-text-primary">
          <span className={`rounded-lg p-1.5 ${tint}`}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          {t(`sections.${sectionKey}`)}
        </h3>
        <Link
          href={href}
          className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {t('openList')}
        </Link>
      </div>
      <Link href={href} className="mt-3 block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
        <span className="block text-3xl font-black tracking-tight text-text-primary">
          <bdi>{headline}</bdi>
        </span>
        <span className="mt-0.5 block text-xs font-medium text-text-muted">{headlineLabel}</span>
      </Link>
      {children}
    </article>
  );
}

function StatRow({ items }: { items: Array<{ label: string; value: string; href?: string; tone?: 'danger' | 'warning' }> }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-2">
      {items.map((item) => {
        const body = (
          <>
            <dt className="text-[11px] font-medium text-text-muted">{item.label}</dt>
            <dd
              className={`text-sm font-bold ${
                item.tone === 'danger'
                  ? 'text-rose-600 dark:text-rose-400'
                  : item.tone === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-text-primary'
              }`}
            >
              <bdi>{item.value}</bdi>
            </dd>
          </>
        );
        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            className="rounded-xl bg-surface-secondary px-3 py-2 transition-colors hover:bg-surface-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {body}
          </Link>
        ) : (
          <div key={item.label} className="rounded-xl bg-surface-secondary px-3 py-2">
            {body}
          </div>
        );
      })}
    </dl>
  );
}

function NameList({
  title,
  emptyText,
  items,
}: {
  title: string;
  emptyText?: string;
  items: Array<{ key: string; name: string; meta?: string; href: string }>;
}) {
  if (items.length === 0) {
    return emptyText ? <p className="mt-4 text-xs font-medium text-text-muted">{emptyText}</p> : null;
  }
  return (
    <div className="mt-4 border-t border-border-light pt-3">
      <h4 className="text-[11px] font-bold tracking-wide text-text-muted">{title}</h4>
      <ul className="mt-1.5 space-y-0.5">
        {items.slice(0, 5).map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="flex min-h-9 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <span className="truncate font-semibold text-text-primary">{item.name}</span>
              {item.meta ? <span className="shrink-0 text-text-muted"><bdi>{item.meta}</bdi></span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionCard({ sectionKey, data, fmt }: { sectionKey: SchoolDaySectionKey; data: DashboardToday; fmt: Fmt }) {
  const t = useTranslations('dashboard.today');
  const today = data.date.slice(0, 10);

  switch (sectionKey) {
    case 'attendance': {
      const s = data.attendance!;
      const absentHref = `/admin/attendance?status=Absent&dateFrom=${today}&dateTo=${today}`;
      return (
        <CardShell sectionKey={sectionKey} href={absentHref} headline={fmt.percent(s.ratePercent)} headlineLabel={t('attendance.rate')}>
          <StatRow
            items={[
              { label: t('attendance.present'), value: fmt.num(s.present), href: `/admin/attendance?status=Present&dateFrom=${today}&dateTo=${today}` },
              { label: t('attendance.absent'), value: fmt.num(s.absent), href: absentHref, tone: s.absent > 0 ? 'danger' : undefined },
              { label: t('attendance.late'), value: fmt.num(s.late), href: `/admin/attendance?status=Late&dateFrom=${today}&dateTo=${today}`, tone: s.late > 0 ? 'warning' : undefined },
              { label: t('attendance.excused'), value: fmt.num(s.excused) },
            ]}
          />
          <NameList
            title={t('attendance.unrecorded')}
            emptyText={t('attendance.allRecorded')}
            items={s.unrecordedSections.map((section) => ({
              key: section.id,
              name: section.name,
              href: `/admin/classes/${section.id}`,
            }))}
          />
          <NameList
            title={t('attendance.unexcusedAbsent')}
            items={s.unexcusedAbsent.map((student) => ({
              key: student.studentId,
              name: student.name,
              meta: student.sectionName ?? undefined,
              href: `/admin/students/${student.studentId}?tab=attendance`,
            }))}
          />
        </CardShell>
      );
    }
    case 'finance': {
      const s = data.finance!;
      const overdueHref = '/admin/fees-finance?status=Overdue';
      return (
        <CardShell sectionKey={sectionKey} href={overdueHref} headline={fmt.money(s.overdueTotal)} headlineLabel={`${t('finance.overdue')} • ${t('finance.overdueCount', { count: s.overdueCount })}`}>
          <StatRow
            items={[
              { label: t('finance.todayCollected'), value: fmt.money(s.todayCollected), href: '/admin/fees-finance/payments' },
              { label: t('finance.monthCollected'), value: fmt.money(s.monthCollected), href: '/admin/reports/finance' },
              { label: t('finance.dueThisWeek'), value: fmt.money(s.dueThisWeek), href: '/admin/fees-finance?status=Open' },
              { label: t('finance.monthNet'), value: fmt.money(s.monthNet), href: '/admin/reports/finance', tone: s.monthNet < 0 ? 'danger' : undefined },
              { label: t('finance.monthExpenses'), value: fmt.money(s.monthExpenses), href: '/admin/finance-expenses' },
              { label: t('finance.monthPayroll'), value: fmt.money(s.monthPayroll), href: '/admin/payroll' },
              { label: t('finance.monthCafeteria'), value: fmt.money(s.monthCafeteria ?? 0), href: '/admin/cafeteria' },
              { label: t('finance.monthPurchases'), value: fmt.money(s.monthPurchases ?? 0), href: '/admin/finance-purchases' },
            ]}
          />
          <NameList
            title={t('finance.topOverdue')}
            items={s.topOverdue.map((row) => ({
              key: row.studentId,
              name: row.name,
              meta: `${fmt.money(row.amount)}${row.dueDate ? ` • ${t('finance.dueOn', { date: fmt.date(row.dueDate) })}` : ''}`,
              href: `/admin/fees-finance?status=Overdue&studentId=${row.studentId}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'timetable': {
      const s = data.timetable!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/timetables/classes"
          headline={fmt.percent(s.completenessPercent)}
          headlineLabel={t('timetable.complete', { complete: s.sectionsComplete, total: s.sectionsTotal })}
        >
          <StatRow
            items={[
              {
                label: t('timetable.subjectsWithoutTeacher'),
                value: fmt.num(s.subjectsWithoutTeacher),
                href: '/admin/academics/teacher-subjects',
                tone: s.subjectsWithoutTeacher > 0 ? 'warning' : undefined,
              },
              { label: t('timetable.overloaded'), value: fmt.num(s.overloadedTeachers.length), href: '/admin/timetables/teachers' },
            ]}
          />
          <NameList
            title={t('timetable.incomplete')}
            emptyText={t('timetable.allComplete')}
            items={s.incompleteSections.map((section) => ({
              key: section.id,
              name: section.name,
              meta: t('timetable.missingPeriods', { count: section.missingPeriods }),
              href: `/admin/classes/${section.id}`,
            }))}
          />
          <NameList
            title={t('timetable.overloaded')}
            items={s.overloadedTeachers.map((teacher) => ({
              key: teacher.teacherId,
              name: teacher.name,
              meta: t('timetable.periodsOfCap', { periods: teacher.periods, cap: teacher.cap }),
              href: `/admin/teachers/${teacher.teacherId}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'results': {
      const s = data.results!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/assessment/results"
          headline={fmt.num(s.belowPassStudents)}
          headlineLabel={t('results.belowPass')}
        >
          <StatRow
            items={[
              {
                label: t('results.missingGrades'),
                value: fmt.num(s.missingGrades),
                href: '/admin/assessment/results',
                tone: s.missingGrades > 0 ? 'warning' : undefined,
              },
              { label: t('results.belowPass'), value: fmt.num(s.belowPassStudents), href: '/admin/grades/reports' },
            ]}
          />
          <NameList
            title={t('results.weakestSubjects')}
            items={s.weakestSubjects.map((subject) => ({
              key: subject.subjectId,
              name: subject.name,
              meta: `${t('results.average', { percent: fmt.num(subject.averagePercent) })} • ${t('results.studentsCount', { count: subject.students })}`,
              href: '/admin/assessment/results',
            }))}
          />
          <NameList
            title={t('results.weakestSections')}
            items={s.weakestSections.map((section) => ({
              key: section.sectionId,
              name: section.name,
              meta: `${t('results.average', { percent: fmt.num(section.averagePercent) })} • ${t('results.studentsCount', { count: section.students })}`,
              href: `/admin/classes/${section.sectionId}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'upcoming': {
      const items = data.upcoming ?? [];
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/events"
          headline={fmt.num(items.length)}
          headlineLabel={t('sections.upcoming')}
        >
          <NameList
            title={t('sections.upcoming')}
            emptyText={t('upcoming.empty')}
            items={items.map((item) => ({
              key: item.id,
              name: item.title,
              meta: [
                fmt.dateTime(item.startsAt),
                item.registered !== null
                  ? item.capacity !== null
                    ? t('upcoming.registeredOf', { registered: item.registered, capacity: item.capacity })
                    : t('upcoming.registered', { registered: item.registered })
                  : null,
              ]
                .filter(Boolean)
                .join(' • '),
              href: item.type === 'activity' ? `/admin/activities/${item.id}` : '/admin/events',
            }))}
          />
        </CardShell>
      );
    }
    case 'clinic': {
      const s = data.clinic!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/medical-records"
          headline={fmt.num(s.todayVisits)}
          headlineLabel={t('clinic.todayVisits')}
        >
          <NameList
            title={t('clinic.openFollowUps')}
            emptyText={t('clinic.noFollowUps')}
            items={s.openFollowUps.map((row) => ({
              key: row.studentId,
              name: row.name,
              meta: [row.reason, row.date ? fmt.date(row.date) : null].filter(Boolean).join(' • ') || undefined,
              href: `/admin/students/${row.studentId}?tab=health`,
            }))}
          />
        </CardShell>
      );
    }
    case 'library': {
      const s = data.library!;
      const overdueHref = '/admin/library/borrowings?status=overdue';
      return (
        <CardShell sectionKey={sectionKey} href={overdueHref} headline={fmt.num(s.overdueLoans)} headlineLabel={t('library.overdueLoans')}>
          <StatRow
            items={[
              { label: t('library.dueToday'), value: fmt.num(s.dueToday), href: '/admin/library/borrowings?status=borrowed' },
              {
                label: t('library.overdueLoans'),
                value: s.longestOverdueDays !== null ? t('library.longestOverdue', { days: s.longestOverdueDays }) : fmt.num(s.overdueLoans),
                href: overdueHref,
                tone: s.overdueLoans > 0 ? 'danger' : undefined,
              },
            ]}
          />
          <NameList
            title={t('library.topOverdue')}
            items={s.topOverdue.map((row) => ({
              key: `${row.studentId}-${row.bookTitle}`,
              name: row.name,
              meta: `${row.bookTitle} • ${t('library.daysLate', { days: row.daysLate })}`,
              href: `/admin/library/borrowings?status=overdue&studentId=${row.studentId}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'complaints': {
      const s = data.complaints!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/complaints/manage?status=SUBMITTED"
          headline={fmt.num(s.open)}
          headlineLabel={t('complaints.open')}
        >
          <StatRow
            items={[
              {
                label: t('complaints.urgentUnassigned'),
                value: fmt.num(s.urgentUnassigned),
                href: '/admin/complaints/manage?status=SUBMITTED',
                tone: (s.urgentUnassigned ?? 0) > 0 ? 'danger' : undefined,
              },
              { label: t('complaints.open'), value: fmt.num(s.open), href: '/admin/complaints/manage' },
            ]}
          />
          <NameList
            title={t('complaints.oldest')}
            items={s.oldest.map((row) => ({
              key: row.id,
              name: row.title,
              meta: [row.studentName, t('complaints.ageDays', { days: row.ageDays })].filter(Boolean).join(' • '),
              href: `/admin/complaints/manage/${row.id}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'admission': {
      const s = data.admission!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/students/placement"
          headline={fmt.num(s.pendingPlacement)}
          headlineLabel={t('admission.pendingPlacement')}
        >
          <StatRow
            items={[
              { label: t('admission.seatsAvailable'), value: fmt.num(s.seatsAvailable), href: '/admin/students/placement' },
              { label: t('admission.pendingPlacement'), value: fmt.num(s.pendingPlacement), href: '/admin/students/placement', tone: (s.pendingPlacement ?? 0) > 0 ? 'warning' : undefined },
            ]}
          />
          <NameList
            title={t('admission.byGrade')}
            items={s.byGrade.map((grade) => ({
              key: grade.gradeId,
              name: grade.name,
              meta: t('admission.gradeSeats', { available: fmt.num(grade.available), capacity: fmt.num(grade.capacity), enrolled: grade.enrolled }),
              href: `/admin/students/placement?gradeLevelId=${grade.gradeId}`,
            }))}
          />
        </CardShell>
      );
    }
    case 'messaging': {
      const s = data.messaging!;
      return (
        <CardShell
          sectionKey={sectionKey}
          href="/admin/messaging"
          headline={fmt.num(s.failedLast7Days)}
          headlineLabel={t('messaging.failedLast7Days')}
        >
          <NameList
            title={t('messaging.recentFailed')}
            items={s.recentFailed.map((row, index) => ({
              key: `${row.parentName}-${row.at}-${index}`,
              name: row.parentName,
              meta: [row.channel, fmt.dateTime(row.at), row.reason].filter(Boolean).join(' • '),
              href: '/admin/messaging',
            }))}
          />
        </CardShell>
      );
    }
    default:
      return null;
  }
}

export default SchoolDaySection;
