'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  School,
  CalendarDays,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Receipt,
  Megaphone,
  CalendarClock,
} from 'lucide-react';
import { ActionToolbar } from '@/components/dashboard/ActionToolbar';
import type { ExecutiveSchoolHeader } from '@/types/dashboard';

interface ExecutiveHeaderProps {
  header?: ExecutiveSchoolHeader;
  userName?: string;
  isLoading?: boolean;
}

export function ExecutiveHeader({ header, userName, isLoading }: ExecutiveHeaderProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs animate-pulse space-y-4">
        <div className="h-7 w-64 bg-surface-tertiary rounded" />
        <div className="h-4 w-96 bg-surface-tertiary rounded" />
      </div>
    );
  }

  const schoolName = isAr && header?.schoolNameAr ? header.schoolNameAr : header?.schoolName || 'Smart School System';
  const academicYear = isAr && header?.academicYearNameAr ? header.academicYearNameAr : header?.academicYearName || 'Current Year';
  const termName = isAr && header?.termNameAr ? header.termNameAr : header?.termName || 'Active Term';
  const alertsCount = header?.criticalAlertsCount ?? 0;

  const formattedDate = new Date().toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const quickActions = [
    {
      label: t('executive.actions.newAdmission'),
      href: '/admin/students/admission',
      variant: 'default' as const,
      icon: <Plus className="h-4 w-4" />,
    },
    {
      label: t('executive.actions.issueInvoice'),
      href: '/admin/fees/invoices',
      variant: 'outline' as const,
      icon: <Receipt className="h-4 w-4" />,
    },
    {
      label: t('executive.actions.newAnnouncement'),
      href: '/admin/announcements/new',
      variant: 'outline' as const,
      icon: <Megaphone className="h-4 w-4" />,
    },
    {
      label: t('executive.actions.academicCalendar'),
      href: '/admin/academic-calendar',
      variant: 'outline' as const,
      icon: <CalendarClock className="h-4 w-4" />,
    },
  ];

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* School & Executive Overview */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
              <School className="h-5 w-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text-primary">
              {schoolName}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-surface-tertiary text-text-secondary border border-border-light">
              {academicYear} • {termName}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-text-muted">
            {t('welcome', { name: userName || 'Administrator' })} — {t('executiveSubtitle')}
          </p>
        </div>

        {/* Date & Critical Alerts Summary */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border-light bg-surface-secondary text-xs text-text-secondary">
            <CalendarDays className="h-4 w-4 text-text-muted" />
            <span className="font-semibold">{formattedDate}</span>
          </div>

          {alertsCount > 0 ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900/40 dark:text-rose-300 text-xs font-bold">
              <AlertTriangle className="h-4 w-4 text-rose-600 animate-pulse" />
              <span>{alertsCount} {t('executive.header.criticalAlerts')}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900/40 dark:text-emerald-300 text-xs font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{t('executive.header.allSystemsNominal')}</span>
            </div>
          )}
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="pt-2 border-t border-border-light">
        <ActionToolbar actions={quickActions} />
      </div>
    </div>
  );
}

export default ExecutiveHeader;
