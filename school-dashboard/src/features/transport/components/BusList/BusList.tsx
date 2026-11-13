'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import { useBusList } from '@/lib/api/hooks/use-transport';
import { useBusColumns } from './columns';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

export function BusList() {
  const t = useTranslations('transport');
  const tCommon = useTranslations('common');
  const params = useParams();
  const router = useRouter();
  const routeLocale = params.locale as string;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [assigned, setAssigned] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [sortBy, setSortBy] = useState<'createdAt' | 'updatedAt' | 'busNumber' | 'capacity' | 'status'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      search: search || undefined,
      status: (status as 'Active' | 'Inactive' | 'Maintenance') || undefined,
      assigned:
        assigned === 'all' ? undefined : assigned === 'assigned',
      sortBy,
      sortOrder,
      includeDriver: true,
    }),
    [page, limit, search, status, assigned, sortBy, sortOrder],
  );

  const { data, isLoading } = useBusList(queryParams);
  const { data: countersSummary } = useModuleCounters('transport-buses');
  const columns = useBusColumns(routeLocale);
  const buses = data?.data || [];
  const counters = countersSummary?.counters;

  const activeFallback = buses.filter((item) => item.status === 'Active').length;
  const inactiveFallback = buses.filter((item) => item.status === 'Inactive').length;
  const maintenanceFallback = buses.filter((item) => item.status === 'Maintenance').length;
  const totalFallback = data?.meta?.total ?? buses.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalBuses'),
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
      key: 'maintenance',
      label: tCommon('kpis.maintenance'),
      value: getCounterValue(counters, 'maintenance', maintenanceFallback),
      tone: 'warning' as const,
    },
    {
      key: 'inactive',
      label: tCommon('kpis.inactive'),
      value: getCounterValue(counters, 'inactive', inactiveFallback),
      tone: 'destructive' as const,
    },
  ];

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setAssigned('all');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight text-text-primary">{t('buses.title')}</h2>
        <Button onClick={() => router.push(`/${routeLocale}/admin/transport/buses/new`)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('buses.add')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              placeholder={t('workspace.buses.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label={t('buses.fields.status')}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: '', label: t('workspace.all') },
              { value: 'Active', label: t('buses.status.active') },
              { value: 'Inactive', label: t('buses.status.inactive') },
              { value: 'Maintenance', label: t('buses.status.maintenance') },
            ]}
          />
          <Select
            label={t('workspace.buses.assignment')}
            value={assigned}
            onChange={(value) => {
              setAssigned(value as 'all' | 'assigned' | 'unassigned');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'assigned', label: t('workspace.buses.assigned') },
              { value: 'unassigned', label: t('workspace.buses.unassigned') },
            ]}
          />
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'createdAt' | 'updatedAt' | 'busNumber' | 'capacity' | 'status');
              setPage(1);
            }}
            options={[
              { value: 'createdAt', label: t('workspace.createdDate') },
              { value: 'updatedAt', label: t('workspace.updatedDate') },
              { value: 'busNumber', label: t('buses.fields.busNumber') },
              { value: 'capacity', label: t('buses.fields.capacity') },
              { value: 'status', label: t('buses.fields.status') },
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
      
      <DataTable
        columns={columns}
        data={buses}
        getRowId={(row) => row.id}
        loading={isLoading}
        pagination={data?.meta}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />
    </div>
  );
}
