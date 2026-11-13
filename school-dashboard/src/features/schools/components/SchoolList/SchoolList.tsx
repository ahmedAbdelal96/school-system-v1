'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plus, Filter, X } from 'lucide-react';
import { useSchoolList } from '@/lib/api/hooks/use-schools';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { useSchoolColumns } from './columns';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Select from '@/components/form/Select';
import type { QuerySchoolsDto } from '@/types/schools';

interface SchoolListProps {
  locale: string;
}

export default function SchoolList({ locale }: SchoolListProps) {
  const t = useTranslations('schools');
  const [filters, setFilters] = useState<QuerySchoolsDto>({ page: 1, limit: 10 });
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useSchoolList(filters);
  const schools = data?.data ?? [];
  const meta = data?.meta;
  const columns = useSchoolColumns(locale);

  const hasActiveFilters = !!(filters.status || filters.type);

  const total = meta?.total ?? schools.length;
  const activeCount = schools.filter((s) => s.status === 'Active').length;
  const inactiveCount = schools.filter((s) => s.status === 'Inactive').length;
  const deletedCount = schools.filter((s) => s.status === 'Deleted').length;

  const kpis = [
    { key: 'total', label: t('kpis.total'), value: total, tone: 'default' as const },
    { key: 'active', label: t('kpis.active'), value: activeCount, tone: 'success' as const },
    { key: 'inactive', label: t('kpis.inactive'), value: inactiveCount, tone: 'warning' as const },
    { key: 'deleted', label: t('kpis.deleted'), value: deletedCount, tone: 'error' as const },
  ];

  const clearFilters = () => setFilters((prev) => ({ page: 1, limit: prev.limit }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('navigation.allSchools')}</h1>
          <p className="text-muted-foreground">{t('navigation.schools')}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowFilters((v) => !v)}
            className="relative"
          >
            <Filter className="h-4 w-4 mr-2" />
            {t('filters.title')}
            {hasActiveFilters && (
              <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-primary" />
            )}
          </Button>
          <Link href={`/${locale}/super-admin/schools/new`}>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              {t('navigation.createSchool')}
            </Button>
          </Link>
        </div>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      {showFilters && (
        <div className="rounded-lg border bg-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{t('filters.title')}</span>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-3 w-3 mr-1" />
                {t('filters.clear')}
              </Button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="form-label">{t('fields.status')}</label>
              <Select
                options={[
                  { value: '', label: t('filters.allStatuses') },
                  { value: 'Active', label: t('status.active') },
                  { value: 'Inactive', label: t('status.inactive') },
                  { value: 'Deleted', label: t('status.deleted') },
                ]}
                value={filters.status || ''}
                onChange={(v) => setFilters((prev) => ({ ...prev, status: (v as any) || undefined, page: 1 }))}
                placeholder={t('filters.allStatuses')}
              />
            </div>
            <div>
              <label className="form-label">{t('fields.type')}</label>
              <Select
                options={[
                  { value: '', label: t('filters.allTypes') },
                  { value: 'Public', label: t('types.public') },
                  { value: 'Private', label: t('types.private') },
                  { value: 'International', label: t('types.international') },
                ]}
                value={filters.type || ''}
                onChange={(v) => setFilters((prev) => ({ ...prev, type: (v as any) || undefined, page: 1 }))}
                placeholder={t('filters.allTypes')}
              />
            </div>
          </div>
        </div>
      )}

      <DataTable
        data={schools}
        columns={columns}
        loading={isLoading}
        pagination={{
          page: meta?.page || 1,
          limit: meta?.limit || 10,
          total: meta?.total || 0,
          totalPages: meta?.totalPages || 1,
        }}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
        getRowId={(row) => row.id}
      />
    </div>
  );
}
