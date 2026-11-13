'use client';

import { useTranslations } from 'next-intl';
import { useActivities } from '@/lib/api/hooks/use-activities';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { useActivityColumns } from './columns';
import Button from '@/components/ui/button/Button';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { ActivityQueryDto } from '@/types/activities';
import { useState } from 'react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';

interface ActivityListProps {
  locale: string;
}

export default function ActivityList({ locale }: ActivityListProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const [filters, setFilters] = useState<ActivityQueryDto>({
    page: 1,
    limit: 10,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const { data, isLoading } = useActivities(filters);
  const { data: countersSummary } = useModuleCounters('activities');
  const activityList = data?.data?.data || [];
  const activityMeta = data?.data?.meta;
  const counters = countersSummary?.counters;
  const columns = useActivityColumns(locale);

  const activeFallback = activityList.filter((item: any) => String(item.status || '').toLowerCase() === 'active').length;
  const inactiveFallback = activityList.filter((item: any) => String(item.status || '').toLowerCase() === 'inactive').length;
  const completedFallback = activityList.filter((item: any) => String(item.status || '').toLowerCase() === 'completed').length;
  const totalFallback = activityMeta?.total ?? activityList.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalActivities'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'active',
      label: tCommon('kpis.active'),
      value: getCounterValue(counters, 'active', activeFallback),
      tone: 'success' as const,
    },
    {
      key: 'inactive',
      label: tCommon('kpis.inactive'),
      value: getCounterValue(counters, 'inactive', inactiveFallback),
      tone: 'warning' as const,
    },
    {
      key: 'completed',
      label: tCommon('kpis.completed'),
      value: getCounterValue(counters, 'completed', completedFallback),
      tone: 'info' as const,
    },
  ];

  const handlePageChange = (page: number) => {
    setFilters(prev => ({ ...prev, page }));
  };

  const handlePageSizeChange = (limit: number) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  };

  const resetFilters = () => {
    setFilters({
      page: 1,
      limit: filters.limit || 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.category ||
      filters.location ||
      filters.startDate ||
      filters.endDate,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('navigation.allActivities')}</h1>
          <p className="text-muted-foreground">
            {t('navigation.activities')}
          </p>
        </div>
        <div className="flex gap-2">
            <Link href={`/${locale}/admin/activities/new`}>
                <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {t('navigation.createActivity')}
                </Button>
            </Link>
        </div>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              placeholder={t('workspace.searchPlaceholder')}
              value={filters.search || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value || undefined, page: 1 }))
              }
            />
          </div>
          <Select
            label={t('fields.status')}
            value={filters.status || ''}
            placeholder={t('common.select')}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                status: (value || undefined) as ActivityQueryDto['status'],
                page: 1,
              }))
            }
            options={[
              { value: '', label: t('workspace.all') },
              { value: 'Active', label: t('status.active') },
              { value: 'Inactive', label: t('status.inactive') },
              { value: 'Completed', label: t('status.completed') },
              { value: 'Cancelled', label: t('status.cancelled') },
            ]}
          />
          <Select
            label={t('fields.category')}
            value={filters.category || ''}
            placeholder={t('common.select')}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                category: (value || undefined) as ActivityQueryDto['category'],
                page: 1,
              }))
            }
            options={[
              { value: '', label: t('workspace.all') },
              { value: 'Sports', label: t('categories.sports') },
              { value: 'Arts', label: t('categories.arts') },
              { value: 'Science', label: t('categories.science') },
              { value: 'Music', label: t('categories.music') },
              { value: 'Other', label: t('categories.other') },
            ]}
          />
          <div className="form-field">
            <label className="form-label">{t('fields.location')}</label>
            <Input
              placeholder={t('workspace.locationPlaceholder')}
              value={filters.location || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, location: e.target.value || undefined, page: 1 }))
              }
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('fields.startDate')}</label>
            <Input
              type="date"
              value={filters.startDate || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, startDate: e.target.value || undefined, page: 1 }))
              }
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('fields.endDate')}</label>
            <Input
              type="date"
              value={filters.endDate || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, endDate: e.target.value || undefined, page: 1 }))
              }
            />
          </div>
          <Select
            label={t('workspace.sortBy')}
            value={filters.sortBy || 'createdAt'}
            placeholder={t('common.select')}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                sortBy: (value || 'createdAt') as ActivityQueryDto['sortBy'],
                page: 1,
              }))
            }
            options={[
              { value: 'createdAt', label: t('workspace.createdDate') },
              { value: 'name', label: t('fields.name') },
              { value: 'startDate', label: t('fields.startDate') },
              { value: 'currentParticipants', label: t('fields.participants') },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('workspace.order')}
              value={filters.sortOrder || 'desc'}
              placeholder={t('common.select')}
              onChange={(value) =>
                setFilters((prev) => ({
                  ...prev,
                  sortOrder: (value || 'desc') as ActivityQueryDto['sortOrder'],
                  page: 1,
                }))
              }
              options={[
                { value: 'desc', label: t('workspace.desc') },
                { value: 'asc', label: t('workspace.asc') },
              ]}
            />
            <div className="flex items-end">
              <Button variant="outline" onClick={resetFilters}>
                {t('workspace.reset')}
              </Button>
            </div>
          </div>
        </div>
        {hasActiveFilters ? (
          <p className="mt-3 text-xs text-text-secondary">{t('workspace.activeFiltersHint')}</p>
        ) : null}
      </section>

      <DataTable
        data={activityList}
        columns={columns}
        loading={isLoading}
        pagination={{
            page: activityMeta?.page || 1,
            limit: activityMeta?.limit || 10,
            total: activityMeta?.total || 0,
            totalPages: activityMeta?.totalPages || 1,
        }}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        getRowId={(row) => row.id}
      />
    </div>
  );
}
