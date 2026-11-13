'use client';

import React, { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useHomeworkList, useHomeworkStats } from '@/lib/api/hooks/use-homework';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import Input from '@/components/ui/input';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { getCounterValue } from '@/lib/kpi-utils';
import HomeworkTable from '@/features/homework/components/HomeworkTable';
import { classesApi } from '@/lib/api/classes';
import { subjectsApi } from '@/lib/api/subjects';
import type { ComboboxOption } from '@/components/ui/searchable-combobox';

export default function AdminHomeworkPage() {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  const params = useParams();
  const locale = params.locale as string;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [subjectLabel, setSubjectLabel] = useState('');
  const [status, setStatus] = useState('');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const [dueDateTo, setDueDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'dueDate' | 'title' | 'totalMarks'>('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const { data: statsResponse, isLoading: statsLoading } = useHomeworkStats();
  const { data: homeworkResponse, isLoading: listLoading } = useHomeworkList({
    page,
    limit,
    search: search || undefined,
    classId: classId || undefined,
    subjectId: subjectId || undefined,
    status: (status as 'active' | 'overdue' | 'completed') || undefined,
    dueDateFrom: dueDateFrom ? `${dueDateFrom}T00:00:00.000Z` : undefined,
    dueDateTo: dueDateTo ? `${dueDateTo}T23:59:59.999Z` : undefined,
    sortBy,
    sortOrder,
  });

  const stats = statsResponse?.data;
  const homeworkData = homeworkResponse?.data;
  const homeworkList = homeworkData?.data || [];

  const loadClassOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await classesApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        sortBy: 'name',
        sortOrder: 'asc',
      });

      return (response.data.data || []).map((item) => ({
        value: item.id,
        label: locale === 'ar' && item.nameAr ? item.nameAr : item.name,
      }));
    },
    [locale],
  );

  const loadSubjectOptions = useCallback(
    async (lookup: string): Promise<ComboboxOption[]> => {
      const response = await subjectsApi.getAll({
        page: 1,
        limit: 30,
        search: lookup,
        sortBy: 'name',
        sortOrder: 'asc',
      });

      return (response.data.data || []).map((item) => ({
        value: item.id,
        label: locale === 'ar' && item.nameAr ? item.nameAr : item.name,
      }));
    },
    [locale],
  );

  const kpis = [
    {
      key: 'totalHomework',
      label: t('stats.totalHomework'),
      value: getCounterValue(undefined, 'totalHomework', stats?.totalHomework || 0),
      tone: 'default' as const,
    },
    {
      key: 'activeHomework',
      label: t('workspace.status.active'),
      value: getCounterValue(undefined, 'activeHomework', stats?.activeHomework || 0),
      tone: 'warning' as const,
    },
    {
      key: 'overdueHomework',
      label: t('workspace.status.overdue'),
      value: getCounterValue(undefined, 'overdueHomework', stats?.overdueHomework || 0),
      tone: 'destructive' as const,
    },
    {
      key: 'pendingGrading',
      label: t('stats.ungradedSubmissions'),
      value: getCounterValue(undefined, 'pendingGrading', stats?.pendingGrading || stats?.ungradedSubmissions || 0),
      tone: 'success' as const,
    },
  ];

  const resetFilters = () => {
    setSearch('');
    setClassId('');
    setClassLabel('');
    setSubjectId('');
    setSubjectLabel('');
    setStatus('');
    setDueDateFrom('');
    setDueDateTo('');
    setSortBy('dueDate');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('titles.stats')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('workspace.adminDescription')}</p>
      </div>

      <ListKpiBar items={kpis} loading={statsLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              value={search}
              placeholder={t('workspace.searchPlaceholder')}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <AsyncFilterCombobox
            label={t('fields.class')}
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
          <AsyncFilterCombobox
            label={t('fields.subject')}
            value={subjectId}
            valueLabel={subjectLabel}
            placeholder={t('workspace.all')}
            searchPlaceholder={t('workspace.searchPlaceholder')}
            loadOptions={loadSubjectOptions}
            onChange={(value, option) => {
              setSubjectId(value);
              setSubjectLabel(value ? option?.label || '' : '');
              setPage(1);
            }}
            allowClear
          />
          <Select
            label={t('fields.status')}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: '', label: t('workspace.all') },
              { value: 'active', label: t('workspace.status.active') },
              { value: 'overdue', label: t('workspace.status.overdue') },
              { value: 'completed', label: t('workspace.status.completed') },
            ]}
          />
          <div className="form-field">
            <label className="form-label">{t('workspace.dueDateFrom')}</label>
            <Input
              type="date"
              value={dueDateFrom}
              onChange={(e) => {
                setDueDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('workspace.dueDateTo')}</label>
            <Input
              type="date"
              value={dueDateTo}
              onChange={(e) => {
                setDueDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'createdAt' | 'dueDate' | 'title' | 'totalMarks');
              setPage(1);
            }}
            options={[
              { value: 'dueDate', label: t('workspace.sort.dueDate') },
              { value: 'createdAt', label: t('workspace.sort.createdAt') },
              { value: 'title', label: t('workspace.sort.title') },
              { value: 'totalMarks', label: t('workspace.sort.totalMarks') },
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

      <HomeworkTable
        data={homeworkList}
        isLoading={listLoading}
        role="admin"
        locale={locale}
        pagination={
          homeworkData
            ? {
                page: homeworkData.page,
                limit: homeworkData.limit,
                total: homeworkData.total,
                totalPages: homeworkData.totalPages,
              }
            : undefined
        }
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />
    </div>
  );
}
