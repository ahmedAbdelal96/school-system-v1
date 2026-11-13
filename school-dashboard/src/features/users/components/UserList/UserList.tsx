'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plus, Filter, X } from 'lucide-react';
import { useUserList } from '@/lib/api/hooks/use-users';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { useUserColumns } from './columns';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Select from '@/components/form/Select';
import type { QueryUsersDto } from '@/types/users';

interface UserListProps {
  locale: string;
}

export default function UserList({ locale }: UserListProps) {
  const t = useTranslations('users');
  const [filters, setFilters] = useState<QueryUsersDto>({ page: 1, limit: 10 });
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useUserList(filters);
  const users = data?.data ?? [];
  const meta = data?.meta;
  const columns = useUserColumns(locale);

  const hasActiveFilters = !!(filters.status);

  const total = meta?.total ?? users.length;
  const activeCount = users.filter((u) => u.status === 'Active').length;
  const inactiveCount = users.filter((u) => u.status === 'Inactive').length;
  const suspendedCount = users.filter((u) => u.status === 'Suspended').length;

  const kpis = [
    { key: 'total', label: t('kpis.total'), value: total, tone: 'default' as const },
    { key: 'active', label: t('kpis.active'), value: activeCount, tone: 'success' as const },
    { key: 'inactive', label: t('kpis.inactive'), value: inactiveCount, tone: 'warning' as const },
    { key: 'suspended', label: t('kpis.suspended'), value: suspendedCount, tone: 'error' as const },
  ];

  const clearFilters = () => setFilters((prev) => ({ page: 1, limit: prev.limit }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('navigation.allUsers')}</h1>
          <p className="text-muted-foreground">{t('navigation.users')}</p>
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
          <Link href={`/${locale}/super-admin/users/new`}>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              {t('navigation.createUser')}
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
                  { value: 'Suspended', label: t('status.suspended') },
                  { value: 'Pending', label: t('status.pending') },
                  { value: 'Locked', label: t('status.locked') },
                ]}
                value={filters.status || ''}
                onChange={(v) => setFilters((prev) => ({ ...prev, status: (v as any) || undefined, page: 1 }))}
                placeholder={t('filters.allStatuses')}
              />
            </div>
          </div>
        </div>
      )}

      <DataTable
        data={users}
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
