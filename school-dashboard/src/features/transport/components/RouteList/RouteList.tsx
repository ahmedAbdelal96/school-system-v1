'use client';

import { useCallback, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { useRouteList } from '@/lib/api/hooks/use-transport';
import { useRouteColumns } from './columns';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import { transportApi } from '@/lib/api/transport';

export function RouteList() {
  const t = useTranslations('transport');
  const tCommon = useTranslations('common');
  const params = useParams();
  const router = useRouter();
  const routeLocale = params.locale as string;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [assigned, setAssigned] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [busId, setBusId] = useState('');
  const [busLabel, setBusLabel] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'estimatedTime' | 'isActive' | 'createdAt' | 'updatedAt'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      search: search || undefined,
      isActive: status === 'all' ? undefined : status === 'active',
      assigned: assigned === 'all' ? undefined : assigned === 'assigned',
      busId: busId || undefined,
      includeBus: true,
      includeStudentCount: true,
      sortBy,
      sortOrder,
    }),
    [page, limit, search, status, assigned, busId, sortBy, sortOrder],
  );

  const { data, isLoading } = useRouteList(queryParams);
  const { data: countersSummary } = useModuleCounters('transport-routes');
  const columns = useRouteColumns(routeLocale);
  const routes = data?.data || [];
  const counters = countersSummary?.counters;

  const loadBusOptions = useCallback(async (term: string) => {
    const response = await transportApi.getAllBuses({
      page: 1,
      limit: 30,
      search: term,
      sortBy: 'busNumber',
      sortOrder: 'asc',
    });

    const payload = response?.data ?? response;
    const list = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];

    return list.map((item) => ({
      value: item.id,
      label: item.busNumber,
      description: item.plateNumber || undefined,
    }));
  }, []);

  const activeFallback = routes.filter((item) => item.isActive !== false).length;
  const inactiveFallback = routes.filter((item) => item.isActive === false).length;
  const assignedBusFallback = routes.filter((item) => Boolean(item.busId)).length;
  const totalFallback = data?.meta?.total ?? routes.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalRoutes'),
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
      key: 'assignedBus',
      label: tCommon('kpis.assignedToBus'),
      value: getCounterValue(counters, 'assigned_to_bus', assignedBusFallback, ['assigned_bus']),
      tone: 'info' as const,
    },
  ];

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setAssigned('all');
    setBusId('');
    setBusLabel('');
    setSortBy('name');
    setSortOrder('asc');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight text-text-primary">{t('routes.title')}</h2>
        <Button onClick={() => router.push(`/${routeLocale}/admin/transport/routes/new`)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('routes.add')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              placeholder={t('workspace.routes.searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <AsyncFilterCombobox
            label={t('workspace.routes.bus')}
            value={busId}
            valueLabel={busLabel}
            placeholder={t('workspace.all')}
            searchPlaceholder={t('workspace.buses.searchPlaceholder')}
            minChars={2}
            debounceMs={300}
            loadOptions={loadBusOptions}
            onChange={(value, option) => {
              setBusId(value);
              setBusLabel(option?.label || '');
              setPage(1);
            }}
          />
          <Select
            label={t('buses.fields.status')}
            value={status}
            onChange={(value) => {
              setStatus(value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'active', label: t('buses.status.active') },
              { value: 'inactive', label: t('buses.status.inactive') },
            ]}
          />
          <Select
            label={t('workspace.routes.assignment')}
            value={assigned}
            onChange={(value) => {
              setAssigned(value as 'all' | 'assigned' | 'unassigned');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'assigned', label: t('workspace.routes.assigned') },
              { value: 'unassigned', label: t('workspace.routes.unassigned') },
            ]}
          />
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'name' | 'estimatedTime' | 'isActive' | 'createdAt' | 'updatedAt');
              setPage(1);
            }}
            options={[
              { value: 'name', label: t('routes.fields.name') },
              { value: 'estimatedTime', label: t('routes.fields.estimatedTime') },
              { value: 'isActive', label: t('buses.fields.status') },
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
              { value: 'asc', label: t('workspace.asc') },
              { value: 'desc', label: t('workspace.desc') },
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
        data={routes}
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
