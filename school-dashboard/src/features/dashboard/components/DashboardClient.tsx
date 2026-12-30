'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import StatsOverview from '@/features/dashboard/components/StatsOverview';
import CalendarWidget from '@/features/dashboard/components/CalendarWidget';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useExecutiveDashboard } from '@/lib/api/hooks/use-dashboard';
import { DashboardFailureState } from '@/features/dashboard/components/DashboardFailureState';
import { SchoolDaySection } from '@/features/dashboard/components/SchoolDaySection';
import { Link } from '@/i18n/navigation';
import { CalendarClock, Megaphone, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DashboardClient() {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';
  const meQuery = useMe();
  const user = meQuery.data?.user;
  const authScope = user ? `${user.id}:${user.schoolId ?? 'global'}:${(user.roles ?? []).slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}` : undefined;
  const dashboardQuery = useExecutiveDashboard(authScope);

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="page-header">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
          {t('welcome', { name: user?.nameAr || user?.fullName || 'User' })}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {t('schoolOverview')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/announcements/new">
            <Button size="sm" variant="outline" startIcon={<Megaphone className="h-4 w-4" />}>
              {isAr ? 'إعلان جديد' : 'New announcement'}
            </Button>
          </Link>
          <Link href="/admin/academic-calendar">
            <Button size="sm" variant="outline" startIcon={<CalendarClock className="h-4 w-4" />}>
              {isAr ? 'التقويم الأكاديمي' : 'Academic calendar'}
            </Button>
          </Link>
        <Link href="/admin/students/admission">
            <Button size="sm" startIcon={<Plus className="h-4 w-4" />}>
              {isAr ? 'إضافة طالب' : 'Add student'}
            </Button>
          </Link>
        </div>
      </div>

      {/* School day: today's computed numbers first */}
      <SchoolDaySection />

      {/* Stats Cards */}
      {meQuery.isError || dashboardQuery.isError ? (
        <DashboardFailureState onRetry={() => {
          if (meQuery.isError) void meQuery.refetch();
          if (dashboardQuery.isError) void dashboardQuery.refetch();
        }} />
      ) : (
        <StatsOverview kpis={dashboardQuery.data?.kpis} isLoading={meQuery.isLoading || dashboardQuery.isLoading} />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Content - Calendar */}
        <div className="lg:col-span-2">
          <CalendarWidget />
        </div>

        {/* Sidebar - Upcoming Events / Quick Actions (Placeholder) */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
             <h3 className="font-bold text-text-primary mb-4">
                {t('calendar.upcomingEvents')}
             </h3>
             <p className="text-sm text-text-muted text-center py-8">
                {t('calendar.noEvents')}
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
