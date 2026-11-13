'use client';

import React, { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import StudentTable from './StudentTable';
import { useStudentList, useDeleteStudent } from '@/lib/api/hooks/use-students';
import { PlusIcon } from '@/icons';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { StudentStatus } from '@/types/students';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import { gradeLevelsApi } from '@/lib/api/grade-levels';
import { classesApi } from '@/lib/api/classes';
import type { ComboboxOption } from '@/components/ui/searchable-combobox';
import { useLocale } from 'next-intl';

interface StudentListProps {
  basePath?: string;
}

export default function StudentList({ basePath = '' }: StudentListProps) {
  const t = useTranslations('students');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [gradeLevelLabel, setGradeLevelLabel] = useState('');
  const [classId, setClassId] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const { data, isLoading } = useStudentList({
    page,
    limit,
    search: search || undefined,
    gradeLevelId: gradeLevelId || undefined,
    classId: classId || undefined,
    status: (status as StudentStatus) || undefined,
    sortBy,
    sortOrder,
  });
  const { data: countersSummary } = useModuleCounters('students');
  const deleteMutation = useDeleteStudent();
  const students = data?.data || [];
  const counters = countersSummary?.counters;

  const loadGradeLevelOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await gradeLevelsApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        includeDeleted: false,
        sortBy: 'name',
        sortOrder: 'asc',
      });

      return (response.data.data || []).map((item) => ({
        value: item.id,
        label: locale.startsWith('ar') && item.nameAr ? item.nameAr : item.name,
      }));
    },
    [locale],
  );

  const loadClassOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await classesApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        gradeLevelId: gradeLevelId || undefined,
        sortBy: 'name',
        sortOrder: 'asc',
      });

      return (response.data.data || []).map((item) => ({
        value: item.id,
        label: locale.startsWith('ar') && item.nameAr ? item.nameAr : item.name,
      }));
    },
    [gradeLevelId, locale],
  );

  const activeFallback = students.filter((item) => item.status === StudentStatus.Active).length;
  const inactiveFallback = students.filter((item) => item.status === StudentStatus.Inactive).length;
  const totalFallback = data?.meta?.total ?? students.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalStudents'),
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
      value: getCounterValue(counters, 'deleted', 0),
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
    setGradeLevelId('');
    setGradeLevelLabel('');
    setClassId('');
    setClassLabel('');
    setStatus('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {t('page.heading')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t('page.description')}
          </p>
        </div>
        
        <Link href={`${basePath}/students/admission`}>
          <Button startIcon={<PlusIcon className="w-5 h-5" />}>
            {t('actions.addNew')}
          </Button>
        </Link>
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
          <AsyncFilterCombobox
            label={t('workspace.grade')}
            value={gradeLevelId}
            valueLabel={gradeLevelLabel}
            placeholder={t('workspace.all')}
            searchPlaceholder={t('workspace.searchPlaceholder')}
            loadOptions={loadGradeLevelOptions}
            onChange={(value, option) => {
              setGradeLevelId(value);
              setGradeLevelLabel(value ? option?.label || '' : '');
              setClassId('');
              setClassLabel('');
              setPage(1);
            }}
            allowClear
          />
          <AsyncFilterCombobox
            label={t('workspace.class')}
            value={classId}
            valueLabel={classLabel}
            placeholder={t('workspace.all')}
            searchPlaceholder={t('workspace.searchPlaceholder')}
            loadOptions={loadClassOptions}
            onChange={(value, option) => {
              setClassId(value);
              setClassLabel(value ? option?.label || '' : '');
              setPage(1);
            }}
            allowClear
          />
          <Select
            label={t('table.status')}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: '', label: t('workspace.all') },
              { value: StudentStatus.Active, label: t('status.active') },
              { value: StudentStatus.Inactive, label: t('status.inactive') },
              { value: StudentStatus.Suspended, label: t('status.suspended') },
              { value: StudentStatus.Graduated, label: t('status.graduated') },
              { value: StudentStatus.Transferred, label: t('status.transferred') },
            ]}
          />
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value);
              setPage(1);
            }}
            options={[
              { value: 'createdAt', label: t('workspace.createdDate') },
              { value: 'updatedAt', label: t('workspace.updatedDate') },
            ]}
          />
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
      </section>

      {/* Table */}
      <StudentTable
        data={students}
        isLoading={isLoading}
        pagination={data?.meta ? {
            currentPage: data.meta.page,
            totalPages: data.meta.totalPages,
            totalItems: data.meta.total,
            itemsPerPage: data.meta.limit
        } : undefined}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
        basePath={basePath}
      />
    </div>
  );
}
