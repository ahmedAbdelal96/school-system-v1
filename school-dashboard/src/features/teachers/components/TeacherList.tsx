'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import TeacherTable from './TeacherTable';
import { useTeacherList, useDeleteTeacher } from '@/lib/api/hooks/use-teachers';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import { PlusIcon } from '@/icons';
import { useRouter } from 'next/navigation';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

interface TeacherListProps {
  basePath?: string;
}

export default function TeacherList({ basePath = '' }: TeacherListProps) {
  const t = useTranslations('teachers');
  const tCommon = useTranslations('common');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<'fullName' | 'createdAt' | 'updatedAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const { data, isLoading } = useTeacherList({
    page,
    limit,
    search: search || undefined,
    status: statusFilter === 'all' ? undefined : statusFilter,
    sortBy,
    sortOrder,
  });
  const { data: countersSummary } = useModuleCounters('teachers');
  const deleteMutation = useDeleteTeacher();
  const router = useRouter();
  const teachers = data?.data || [];
  const counters = countersSummary?.counters;

  const deletedFallback = teachers.filter((item) => item.isDeleted).length;
  const activeFallback = teachers.filter(
    (item) => !item.isDeleted && String(item.users?.status || '').toLowerCase() !== 'inactive',
  ).length;
  const inactiveFallback = teachers.filter(
    (item) => !item.isDeleted && String(item.users?.status || '').toLowerCase() === 'inactive',
  ).length;
  const totalFallback = data?.total ?? teachers.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalTeachers'),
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
      key: 'deleted',
      label: tCommon('kpis.deleted'),
      value: getCounterValue(counters, 'deleted', deletedFallback),
      tone: 'destructive' as const,
    },
  ];
  
  const handleDelete = async (id: string) => {
    if (confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {t('page.title')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t('page.description')}
          </p>
        </div>
        <Button onClick={() => router.push(`${basePath}/teachers/new`)} startIcon={<PlusIcon className="h-5 w-5" />}>
          {t('actions.addNew')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              placeholder={t('workspace.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label={t('table.status')}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'active', label: t('status.active') },
              { value: 'inactive', label: t('status.inactive') },
            ]}
          />
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'fullName' | 'createdAt' | 'updatedAt');
              setPage(1);
            }}
            options={[
              { value: 'createdAt', label: t('workspace.createdDate') },
              { value: 'updatedAt', label: t('workspace.updatedDate') },
              { value: 'fullName', label: t('table.name') },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('workspace.order')}
              value={sortOrder}
              onChange={(value) => {
                setSortOrder(value as 'asc' | 'desc');
                setPage(1);
              }}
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
      </section>

      <div className="rounded-xl border border-border-light bg-surface-elevated shadow-theme-xs">
        <TeacherTable
          data={teachers}
          isLoading={isLoading}
          total={data?.total || 0}
          page={data?.page || 1}
          limit={data?.limit || limit}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          onDelete={handleDelete}
          basePath={basePath}
        />
      </div>
    </div>
  );
}
