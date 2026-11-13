'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Filter, X } from 'lucide-react';
import { useActivityAttendanceList } from '@/lib/api/hooks/use-activity-attendance';
import { useActivities } from '@/lib/api/hooks/use-activities';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import { DataTable } from '@/components/ui/data-table/DataTable';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useActivityAttendanceColumns } from './columns';
import { ActivityAttendanceQueryDto, AttendanceStatus } from '@/types/activities';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';

interface ActivityAttendanceListProps {
  locale: string;
}

export default function ActivityAttendanceList({ locale }: ActivityAttendanceListProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const [filters, setFilters] = useState<ActivityAttendanceQueryDto>({
    page: 1,
    limit: 10,
    sortBy: 'date',
    sortOrder: 'desc',
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useActivityAttendanceList(filters);
  const { data: activitiesData } = useActivities({
    page: 1,
    limit: 100,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  const { data: countersSummary } = useModuleCounters('activity-attendance');

  const records = data?.data?.data || [];
  const meta = data?.data?.meta;
  const activities = activitiesData?.data?.data || [];
  const counters = countersSummary?.counters;
  const columns = useActivityAttendanceColumns(locale);

  const presentFallback = records.filter((r) => r.status === AttendanceStatus.Present).length;
  const absentFallback = records.filter((r) => r.status === AttendanceStatus.Absent).length;
  const lateFallback = records.filter((r) => r.status === AttendanceStatus.Late).length;
  const totalFallback = meta?.total ?? records.length;

  const kpis = [
    {
      key: 'total',
      label: t('attendanceList.kpis.total'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'present',
      label: t('attendanceList.kpis.present'),
      value: getCounterValue(counters, 'present', presentFallback),
      tone: 'success' as const,
    },
    {
      key: 'absent',
      label: t('attendanceList.kpis.absent'),
      value: getCounterValue(counters, 'absent', absentFallback),
      tone: 'destructive' as const,
    },
    {
      key: 'late',
      label: t('attendanceList.kpis.late'),
      value: getCounterValue(counters, 'late', lateFallback),
      tone: 'warning' as const,
    },
  ];

  const handlePageChange = (page: number) => setFilters((prev) => ({ ...prev, page }));
  const handlePageSizeChange = (limit: number) => setFilters((prev) => ({ ...prev, limit, page: 1 }));

  const handleFilterChange = (key: keyof ActivityAttendanceQueryDto, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value || undefined, page: 1 }));
  };

  const clearFilters = () =>
    setFilters({
      page: 1,
      limit: filters.limit,
      sortBy: 'date',
      sortOrder: 'desc',
    });

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.activityId,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('attendanceList.title')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t('attendanceList.description')}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => setShowFilters((v) => !v)}
          className="gap-2 self-start sm:self-auto"
        >
          <Filter className="h-4 w-4" />
          {t('attendanceList.filter')}
          {hasActiveFilters && (
            <span className="ml-1 rounded-full bg-primary text-primary-foreground text-xs w-4 h-4 flex items-center justify-center">
              !
            </span>
          )}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      {showFilters && (
        <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">{t('attendanceList.filterTitle')}</span>
            {hasActiveFilters ? (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                type="button"
              >
                <X className="h-3 w-3" />
                {t('attendanceList.clearFilters')}
              </button>
            ) : null}
          </div>

          <div className="grid gap-3 xl:grid-cols-4">
            <div className="form-field">
              <label className="form-label">{tCommon('actions.search')}</label>
              <Input
                placeholder={t('attendanceList.searchPlaceholder')}
                value={filters.search || ''}
                onChange={(e) => handleFilterChange('search', e.target.value)}
              />
            </div>

            <Select
              label={t('attendanceList.activityLabel')}
              value={filters.activityId || ''}
              placeholder={t('common.select')}
              onChange={(value) => handleFilterChange('activityId', value)}
              options={[
                { value: '', label: t('attendanceList.allActivities') },
                ...activities.map((activity) => ({
                  value: activity.id,
                  label: activity.nameAr || activity.name,
                })),
              ]}
            />

            <Select
              label={t('attendanceList.statusLabel')}
              value={filters.status || ''}
              placeholder={t('common.select')}
              onChange={(value) => handleFilterChange('status', value)}
              options={[
                { value: '', label: t('attendanceList.allStatuses') },
                ...Object.values(AttendanceStatus).map((status) => ({
                  value: status,
                  label: t(`attendance.${status.toLowerCase()}`),
                })),
              ]}
            />

            <div className="form-field">
              <label className="form-label">{t('attendanceList.dateFrom')}</label>
              <Input
                type="date"
                value={filters.dateFrom || ''}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">{t('attendanceList.dateTo')}</label>
              <Input
                type="date"
                value={filters.dateTo || ''}
                onChange={(e) => handleFilterChange('dateTo', e.target.value)}
              />
            </div>

            <Select
              label={t('attendanceList.sortByLabel')}
              value={filters.sortBy || 'date'}
              placeholder={t('common.select')}
              onChange={(value) => handleFilterChange('sortBy', value || 'date')}
              options={[
                { value: 'date', label: t('attendanceList.date') },
                { value: 'status', label: t('attendanceList.status') },
                { value: 'activityId', label: t('attendanceList.activity') },
                { value: 'studentId', label: t('attendanceList.student') },
              ]}
            />

            <div className="grid grid-cols-2 gap-2">
              <Select
                label={t('attendanceList.sortOrderLabel')}
                value={filters.sortOrder || 'desc'}
                placeholder={t('common.select')}
                onChange={(value) => handleFilterChange('sortOrder', value || 'desc')}
                options={[
                  { value: 'desc', label: t('attendanceList.newestFirst') },
                  { value: 'asc', label: t('attendanceList.oldestFirst') },
                ]}
              />
              <div className="flex items-end">
                <Button variant="outline" onClick={clearFilters}>
                  {t('workspace.reset')}
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <DataTable
        data={records}
        columns={columns}
        loading={isLoading}
        pagination={{
          page: meta?.page || 1,
          limit: meta?.limit || 10,
          total: meta?.total || 0,
          totalPages: meta?.totalPages || 1,
        }}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        getRowId={(row) => row.id}
        emptyState={{
          title: t('attendanceList.empty'),
          description: t('attendanceList.emptyDescription'),
        }}
      />
    </div>
  );
}
