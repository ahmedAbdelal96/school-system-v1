'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useMe } from '@/lib/api/hooks/use-auth';
import httpClient from '@/lib/api/http-client';
import { ClassTable } from './ClassTable';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import { PlusIcon, Search, Filter } from 'lucide-react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

/**
 * ClassList Component
 * Main component for displaying and managing classes list
 * 
 * Features:
 * - Search functionality
 * - Grade Level Filtering
 * - Pagination
 * - Add new class button
 */
interface ClassListProps {
  basePath?: string;
}

export function ClassList({ basePath = '' }: ClassListProps) {
  const t = useTranslations('classes');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  
  const { data: me } = useMe();
  
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [limit, setLimit] = useState(10);

  // Fetch grade levels for filter
  const { data: gradeLevelsData } = useQuery({
    queryKey: ['grade-levels', me?.user?.schoolId],
    queryFn: () => httpClient.get<{ data: { id: string; name: string; nameAr: string }[] }>(`/grade-levels`, {
      params: { schoolId: me?.user?.schoolId, limit: 100 }
    }).then(res => res.data),
    enabled: !!me?.user?.schoolId,
  });

  const gradeLevelOptions = [
    { value: '', label: t('table.allGradeLevels') },
    ...(gradeLevelsData?.data?.map((gl) => ({
      value: gl.id,
      label: locale === 'ar' && gl.nameAr ? gl.nameAr : gl.name,
    })) || [])
  ];

  // Fetch classes with filters
  const { data, isLoading, error } = useClassList({
    page,
    limit,
    search: search || undefined,
    gradeLevelId: gradeLevelId || undefined,
    schoolId: me?.user?.schoolId,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  const { data: countersSummary } = useModuleCounters('classes');
  const classes = data?.data || [];
  const counters = countersSummary?.counters;

  const deletedFallback = classes.filter((item) => item.isDeleted).length;
  const activeFallback = classes.filter((item) => !item.isDeleted).length;
  const fullFallback = classes.filter((item) => {
    const max = item.maxStudents || 0;
    const current = item.studentCount || 0;
    return max > 0 && current >= max;
  }).length;
  const totalFallback = data?.total ?? classes.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalClasses'),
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
      key: 'full',
      label: tCommon('kpis.atCapacity'),
      value: getCounterValue(counters, 'full', fullFallback, ['at_capacity']),
      tone: 'warning' as const,
    },
    {
      key: 'deleted',
      label: tCommon('kpis.deleted'),
      value: getCounterValue(counters, 'deleted', deletedFallback),
      tone: 'destructive' as const,
    },
  ];

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1); // Reset to first page on search
  };

  const handleFilterChange = (value: string) => {
    setGradeLevelId(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Filters Group */}
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <Input
              placeholder={t('table.name')}
              value={search}
              onChange={handleSearch}
              className="pl-10"
            />
          </div>

          {/* Grade Level Filter */}
          <div className="w-full sm:w-56">
             <Select
              options={gradeLevelOptions}
              onChange={handleFilterChange}
              placeholder={t('table.filterByGrade')}
              defaultValue=""
            />
          </div>
        </div>

        {/* Add New Button */}
        <Button
          onClick={() => router.push(`${basePath}/classes/new`)}
          className="w-full md:w-auto"
          startIcon={<PlusIcon className="h-5 w-5" />}
        >
          {t('actions.addNew')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      {/* Classes Table */}
      <ClassTable
        data={classes}
        loading={isLoading}
        pagination={
          data
            ? {
                total: data.total,
                page: data.page,
                limit: data.limit,
                totalPages: data.totalPages,
              }
            : undefined
        }
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        basePath={basePath}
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
