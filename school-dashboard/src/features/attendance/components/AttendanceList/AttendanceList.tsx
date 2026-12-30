'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Plus, Filter, X } from 'lucide-react';
import { useAttendanceList } from '@/lib/api/hooks/use-attendance';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import { DataTable } from '@/components/ui/data-table/DataTable';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useAttendanceColumns } from './columns';
import {
  AttendanceQueryDto,
  AttendanceStatus,
  AttendanceEventType,
  AttendanceLocationType,
} from '@/types/attendance';

interface AttendanceListProps {
  locale: string;
}

export default function AttendanceList({ locale }: AttendanceListProps) {
  const t = useTranslations('attendance');
  const tCommon = useTranslations('common');

  // Seed filters from the URL so "school day" cards land on a filtered list.
  const searchParams = useSearchParams();
  const seededStatus = searchParams.get('status');
  const [filters, setFilters] = useState<AttendanceQueryDto>({
    page: 1,
    limit: 10,
    status: (Object.values(AttendanceStatus) as string[]).includes(seededStatus ?? '')
      ? (seededStatus as AttendanceStatus)
      : undefined,
    studentId: searchParams.get('studentId') || undefined,
    dateFrom: searchParams.get('dateFrom') || undefined,
    dateTo: searchParams.get('dateTo') || undefined,
  });
  const [showFilters, setShowFilters] = useState(
    Boolean(seededStatus || searchParams.get('dateFrom') || searchParams.get('dateTo')),
  );

  const { data, isLoading } = useAttendanceList(filters);
  const { data: countersSummary } = useModuleCounters('attendance');

  const records = data?.data || [];
  const meta = data
    ? {
        page: data.page,
        limit: data.limit,
        total: data.total,
        totalPages: data.totalPages,
      }
    : undefined;
  const counters = countersSummary?.counters;
  const columns = useAttendanceColumns(locale);

  // KPI fallbacks from current page data
  const presentFallback = records.filter((r) => r.status === AttendanceStatus.Present).length;
  const absentFallback = records.filter((r) => r.status === AttendanceStatus.Absent).length;
  const lateFallback = records.filter((r) => r.status === AttendanceStatus.Late).length;
  const totalFallback = meta?.total ?? records.length;

  const kpis = [
    {
      key: 'total',
      label: t('kpis.total'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'present',
      label: t('kpis.present'),
      value: getCounterValue(counters, 'present', presentFallback),
      tone: 'success' as const,
    },
    {
      key: 'absent',
      label: t('kpis.absent'),
      value: getCounterValue(counters, 'absent', absentFallback),
      tone: 'error' as const,
    },
    {
      key: 'late',
      label: t('kpis.late'),
      value: getCounterValue(counters, 'late', lateFallback),
      tone: 'warning' as const,
    },
  ];

  const handlePageChange = (page: number) => setFilters((prev) => ({ ...prev, page }));
  const handlePageSizeChange = (limit: number) => setFilters((prev) => ({ ...prev, limit, page: 1 }));

  const handleFilterChange = (key: keyof AttendanceQueryDto, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
      page: 1,
    }));
  };

  const clearFilters = () => {
    setFilters({ page: 1, limit: filters.limit });
  };

  const hasActiveFilters =
    filters.status || filters.eventType || filters.locationType || filters.dateFrom || filters.dateTo;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('page.title')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t('page.description')}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowFilters((v) => !v)}
            className="gap-2"
          >
            <Filter className="h-4 w-4" />
            {t('actions.filter')}
            {hasActiveFilters && (
              <span className="ml-1 rounded-full bg-primary text-primary-foreground text-xs w-4 h-4 flex items-center justify-center">
                !
              </span>
            )}
          </Button>
          <Link href={`/${locale}/admin/attendance/check-in`}>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              {t('actions.recordAttendance')}
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Bar */}
      <ListKpiBar items={kpis} loading={isLoading} />

      {/* Filters Panel */}
      {showFilters && (
        <div className="rounded-lg border bg-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{t('filters.title')}</span>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-3 w-3" />
                {t('filters.clearAll')}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Status Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('filters.status')}
              </label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={filters.status || ''}
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <option value="">{t('filters.allStatuses')}</option>
                {Object.values(AttendanceStatus).map((s) => (
                  <option key={s} value={s}>
                    {t(`status.${s.toLowerCase()}`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Event Type Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('filters.eventType')}
              </label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={filters.eventType || ''}
                onChange={(e) => handleFilterChange('eventType', e.target.value)}
              >
                <option value="">{t('filters.allEventTypes')}</option>
                {Object.values(AttendanceEventType).map((e) => (
                  <option key={e} value={e}>
                    {t(`eventType.${e.toLowerCase()}`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Location Type Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('filters.locationType')}
              </label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={filters.locationType || ''}
                onChange={(e) => handleFilterChange('locationType', e.target.value)}
              >
                <option value="">{t('filters.allLocations')}</option>
                {Object.values(AttendanceLocationType).map((l) => (
                  <option key={l} value={l}>
                    {t(`locationType.${l.toLowerCase()}`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('filters.dateFrom')}
              </label>
              <input
                type="date"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={filters.dateFrom || ''}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
              />
            </div>

            {/* Date To */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('filters.dateTo')}
              </label>
              <input
                type="date"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={filters.dateTo || ''}
                onChange={(e) => handleFilterChange('dateTo', e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <DataTable
        printTitle={t('page.title')}
        printContextLines={[
          filters.dateFrom || filters.dateTo
            ? `${filters.dateFrom ?? ''} — ${filters.dateTo ?? ''}`
            : '',
        ]}
        printDocumentType="attendance-sheet"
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
          title: t('table.empty'),
          description: t('table.emptyDescription'),
        }}
      />
    </div>
  );
}
