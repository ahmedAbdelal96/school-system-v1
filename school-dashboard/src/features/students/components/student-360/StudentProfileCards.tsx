'use client';

import React, { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AlertTriangle,
  BookOpen,
  Clock,
  CreditCard,
  GraduationCap,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import type { StudentProfile360, StudentProfile360Alert } from '@/types/student-profile';
import type { Student360TabKey } from './Student360Tabs';

/**
 * Overview cards + open alerts from GET /students/:id/profile360.
 * Null values mean "no permission or no data" and render as a dash with
 * an honest label, never as an invented zero.
 */

const ALERT_TAB_BY_TYPE: Record<string, Student360TabKey> = {
  attendance: 'attendance',
  absence: 'attendance',
  finance: 'fees',
  fees: 'fees',
  overdue: 'fees',
  installment: 'fees',
  academic: 'grades',
  grades: 'grades',
  exams: 'grades',
  health: 'health',
  medical: 'health',
  clinic: 'health',
  behavior: 'notes',
  notes: 'notes',
  admission: 'placement',
  placement: 'placement',
  enrollment: 'academic',
  guardians: 'guardians',
  library: 'timeline',
  complaints: 'timeline',
};

export function alertTab(alert: StudentProfile360Alert): Student360TabKey {
  return ALERT_TAB_BY_TYPE[alert.type.toLowerCase()] ?? 'timeline';
}

interface StudentProfileCardsProps {
  profile: StudentProfile360 | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onNavigateTab: (tab: Student360TabKey) => void;
  canViewFees?: boolean;
}

export function StudentProfileCards({
  profile,
  isLoading,
  isError,
  onRetry,
  onNavigateTab,
  canViewFees = true,
}: StudentProfileCardsProps) {
  const t = useTranslations('students.profile360');
  const locale = useLocale();
  const isAr = locale === 'ar';

  const fmtNum = (value: number | null | undefined) =>
    value === null || value === undefined
      ? null
      : new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 }).format(value);
  const fmtPercent = (value: number | null | undefined) => {
    const formatted = fmtNum(value);
    return formatted === null ? null : `${formatted}${isAr ? '٪' : '%'}`;
  };
  const fmtDate = (value: string | null | undefined) => {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const groupedAlerts = useMemo(() => {
    const groups = new Map<string, StudentProfile360Alert[]>();
    for (const alert of profile?.alerts ?? []) {
      const key = alert.type.toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), alert]);
    }
    return [...groups.entries()];
  }, [profile?.alerts]);

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label={t('cardsTitle')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl border border-border-light bg-surface-secondary" />
        ))}
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs">
        <p className="text-sm font-semibold text-text-primary">{t('cardsError')}</p>
        <button
          type="button"
          onClick={onRetry}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-border-light px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          {t('retry')}
        </button>
      </div>
    );
  }

  const cards = profile.cards;
  const cardDefs: Array<{
    key: string;
    icon: LucideIcon;
    tint: string;
    label: string;
    value: string | null;
    sub: string | null;
    tab: Student360TabKey;
    visible: boolean;
  }> = [
    {
      key: 'attendance',
      icon: Clock,
      tint: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      label: t('attendancePercent'),
      value: fmtPercent(cards.attendancePercent),
      sub:
        cards.absentDays === null
          ? null
          : `${t('absentDays')}: ${fmtNum(cards.absentDays)}${cards.unexcusedDays !== null ? ` • ${t('unexcusedDays')}: ${fmtNum(cards.unexcusedDays)}` : ''}`,
      tab: 'attendance',
      visible: true,
    },
    {
      key: 'average',
      icon: GraduationCap,
      tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      label: t('averagePercent'),
      value: fmtPercent(cards.averagePercent),
      sub: cards.weakestSubject ? t('weakestSubject', { subject: cards.weakestSubject }) : null,
      tab: 'grades',
      visible: true,
    },
    {
      key: 'fees',
      icon: CreditCard,
      tint: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      label: t('dueTotal'),
      value: fmtNum(cards.dueTotal),
      sub:
        cards.overdueTotal !== null
          ? `${t('overdueTotal')}: ${fmtNum(cards.overdueTotal)}`
          : cards.nextInstallment
            ? t('nextInstallment', {
                amount: fmtNum(cards.nextInstallment.amount) ?? '',
                date: fmtDate(cards.nextInstallment.dueDate) ?? '',
              })
            : null,
      tab: 'fees',
      visible: canViewFees,
    },
    {
      key: 'library',
      icon: BookOpen,
      tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      label: t('activeLoans'),
      value: fmtNum(cards.activeLoans),
      sub: cards.overdueLoans !== null ? `${t('overdueLoans')}: ${fmtNum(cards.overdueLoans)}` : null,
      tab: 'timeline',
      visible: true,
    },
  ];

  return (
    <div className="space-y-4">
      <section aria-label={t('cardsTitle')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cardDefs
          .filter((card) => card.visible)
          .map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onNavigateTab(card.tab)}
                className="rounded-2xl border border-border-strong bg-surface-primary p-5 text-start shadow-theme-xs transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <span className={`inline-flex rounded-lg p-1.5 ${card.tint}`}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="mt-3 block text-2xl font-black tracking-tight text-text-primary">
                  <bdi>{card.value ?? '—'}</bdi>
                </span>
                <span className="mt-0.5 block text-xs font-medium text-text-muted">
                  {card.label}
                  {card.value === null ? ` • ${t('noData')}` : ''}
                </span>
                {card.sub ? <span className="mt-2 block text-xs font-semibold text-text-secondary">{card.sub}</span> : null}
                {card.key === 'fees' && cards.nextInstallment && cards.overdueTotal !== null ? (
                  <span className="mt-1 block text-xs text-text-muted">
                    {t('nextInstallment', {
                      amount: fmtNum(cards.nextInstallment.amount) ?? '',
                      date: fmtDate(cards.nextInstallment.dueDate) ?? '',
                    })}
                  </span>
                ) : null}
              </button>
            );
          })}
      </section>

      {groupedAlerts.length > 0 && (
        <section
          aria-label={t('alertsTitle')}
          className="rounded-2xl border border-domain-alerts/40 bg-domain-alerts-soft/40 p-5 shadow-theme-xs"
        >
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-bold text-text-primary">
            <AlertTriangle className="h-4 w-4 text-domain-alerts" aria-hidden />
            {t('alertsTitle')}
            <span className="text-xs font-semibold text-text-muted">
              {t('alertsCount', { count: profile.alerts.length })}
            </span>
          </h3>
          <div className="mt-3 space-y-3">
            {groupedAlerts.map(([type, alerts]) => (
              <ul key={type} className="space-y-0.5">
                {alerts.map((alert, index) => (
                  <li key={`${type}-${index}`}>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(alertTab(alert))}
                      className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition-colors hover:bg-surface-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-text-primary">{alert.title}</span>
                        {alert.detail ? (
                          <span className="block truncate text-text-secondary">{alert.detail}</span>
                        ) : null}
                      </span>
                      {alert.date ? (
                        <span className="shrink-0 text-text-muted">{fmtDate(alert.date)}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default StudentProfileCards;
