'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useAdminParentsList } from '@/lib/api/hooks/use-admin-parents';
import ParentTable from './ParentTable';

export default function ParentList() {
  const t = useTranslations('parents');
  const tCommon = useTranslations('common');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [relationship, setRelationship] = useState('');
  const [sortBy, setSortBy] = useState<'fullName' | 'createdAt' | 'updatedAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const { data, isLoading } = useAdminParentsList({
    page,
    limit,
    search: search || undefined,
    relationship: relationship || undefined,
    sortBy,
    sortOrder,
  });

  const parents = data?.data || [];
  const total = data?.total || 0;
  const fatherCount = parents.filter((item) => (item.relationship || '').toLowerCase() === 'father').length;
  const motherCount = parents.filter((item) => (item.relationship || '').toLowerCase() === 'mother').length;
  const guardianCount = parents.filter((item) => (item.relationship || '').toLowerCase() === 'guardian').length;

  const resetFilters = () => {
    setSearch('');
    setRelationship('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('adminWorkspace.page.title')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('adminWorkspace.page.description')}</p>
      </div>

      <ListKpiBar
        loading={isLoading}
        items={[
          { key: 'total', label: t('adminWorkspace.kpis.total'), value: total, tone: 'default' as const },
          { key: 'father', label: t('adminWorkspace.kpis.father'), value: fatherCount, tone: 'info' as const },
          { key: 'mother', label: t('adminWorkspace.kpis.mother'), value: motherCount, tone: 'success' as const },
          { key: 'guardian', label: t('adminWorkspace.kpis.guardian'), value: guardianCount, tone: 'warning' as const },
        ]}
      />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              placeholder={t('adminWorkspace.filters.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label={t('adminWorkspace.filters.relationship')}
            value={relationship}
            onChange={(value) => {
              setRelationship(value);
              setPage(1);
            }}
            options={[
              { value: '', label: t('adminWorkspace.filters.all') },
              { value: 'Father', label: t('father') },
              { value: 'Mother', label: t('mother') },
              { value: 'Guardian', label: t('guardian') },
            ]}
          />
          <Select
            label={t('adminWorkspace.filters.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'fullName' | 'createdAt' | 'updatedAt');
              setPage(1);
            }}
            options={[
              { value: 'createdAt', label: t('adminWorkspace.filters.createdDate') },
              { value: 'updatedAt', label: t('adminWorkspace.filters.updatedDate') },
              { value: 'fullName', label: t('adminWorkspace.table.name') },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('adminWorkspace.filters.order')}
              value={sortOrder}
              onChange={(value) => {
                setSortOrder(value as 'asc' | 'desc');
                setPage(1);
              }}
              options={[
                { value: 'desc', label: t('adminWorkspace.filters.desc') },
                { value: 'asc', label: t('adminWorkspace.filters.asc') },
              ]}
            />
            <div className="flex items-end">
              <Button type="button" variant="outline" onClick={resetFilters} className="w-full">
                {t('adminWorkspace.filters.reset')}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="rounded-xl border border-border-light bg-surface-elevated shadow-theme-xs">
        <ParentTable
          data={parents}
          isLoading={isLoading}
          total={total}
          page={data?.page || page}
          limit={data?.limit || limit}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
