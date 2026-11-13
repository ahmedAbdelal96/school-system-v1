'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useSubjectList, useDeleteSubject, useRestoreSubject } from '@/lib/api/hooks/use-subjects';
import { SubjectTable } from './SubjectTable';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import NativeSelect from '@/components/ui/native-select';
import { PlusIcon, Search } from 'lucide-react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

interface SubjectListProps {
  basePath?: string;
}

export default function SubjectList({ basePath = '' }: SubjectListProps) {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deleted'>('active');
  const [limit, setLimit] = useState(10);

  const { data, isLoading, error} = useSubjectList({
    page,
    limit,
    search: search || undefined,
    schoolId: me?.user?.schoolId,
    sortBy: 'name',
    sortOrder: 'asc',
    // Backend filtering based on status
    includeDeleted: statusFilter !== 'active', // false for active, true for deleted/all
  });
  // Client-side filter only for 'deleted' view
  // For 'active' and 'all', backend already returns correct data
  const filteredData = statusFilter === 'deleted'
    ? data?.data?.filter(subject => subject.isDeleted)
    : data?.data;
  const allSubjects = data?.data || [];
  const { data: countersSummary } = useModuleCounters('subjects');
  const counters = countersSummary?.counters;

  const deleteMutation = useDeleteSubject();
  const restoreMutation = useRestoreSubject();

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const handleRestore = async (id: string) => {
    await restoreMutation.mutateAsync(id);
  };

  // Construct pagination object with fallback for old backend structure
  const pagination = statusFilter === 'deleted' 
    ? {
        page: 1,
        limit: filteredData?.length || 10,
        total: filteredData?.length || 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      }
    : data?.meta || (data ? {
        page: (data as any).page || 1,
        limit: (data as any).limit || 10,
        total: (data as any).total || 0,
        totalPages: (data as any).totalPages || 1,
        hasNextPage: false,
        hasPreviousPage: false,
      } : undefined);

  const activeFallback = allSubjects.filter((item) => !item.isDeleted).length;
  const deletedFallback = allSubjects.filter((item) => item.isDeleted).length;
  const totalFallback = data?.meta?.total ?? allSubjects.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalSubjects'),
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
      key: 'deleted',
      label: tCommon('kpis.deleted'),
      value: getCounterValue(counters, 'deleted', deletedFallback),
      tone: 'destructive' as const,
    },
    {
      key: 'view',
      label: tCommon('kpis.currentView'),
      value: filteredData?.length || 0,
      tone: 'info' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          {/* Search */}
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <Input
              placeholder={t('table.search')}
              value={search}
              onChange={handleSearch}
              className="pl-10"
            />
          </div>

          {/* Status Filter */}
          <NativeSelect
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'deleted');
              setPage(1);
            }}
            className="px-4 py-2"
          >
            <option value="active">{t('filters.active')}</option>
            <option value="deleted">{t('filters.deleted')}</option>
            <option value="all">{t('filters.all')}</option>
          </NativeSelect>
        </div>

        {/* Add New Button */}
        <Button
          onClick={() => router.push(`${basePath}/academics/subjects/new`)}
          className="w-full sm:w-auto"
          startIcon={<PlusIcon className="h-5 w-5" />}
        >
          {t('actions.add')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      {/* Subjects Table */}
      <SubjectTable
        data={filteredData || []}
        loading={isLoading}
        pagination={pagination}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
        onRestore={handleRestore}
      />

      {/* Error State */}
      {error && (
        <div className="text-center py-8">
          <p className="text-error-600">{t('messages.createError')}</p>
        </div>
      )}
    </div>
  );
}
