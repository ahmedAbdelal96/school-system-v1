'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEventList, useEventMutations } from '@/lib/api/hooks/use-events';
import { EventEntity, EventType, EventStatus } from '@/types/events';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Button from '@/components/ui/button/Button';
import { Plus, Eye, Edit, Trash2, CalendarCheck, Clock, MapPin } from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import ConfirmModal from '@/components/common/ConfirmModal';
import { Input } from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

interface EventListProps {
  locale: string;
  basePath?: string;
}

export const EventList: React.FC<EventListProps> = ({ locale, basePath = '/admin' }) => {
  const t = useTranslations('events');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useEventList({
    page,
    limit,
    search,
    eventType: typeFilter !== 'all' ? (typeFilter as EventType) : undefined,
    eventStatus: statusFilter !== 'all' ? (statusFilter as EventStatus) : undefined,
  });

  const { deleteEvent } = useEventMutations();
  const { data: countersSummary } = useModuleCounters('events');
  const events = Array.isArray(data?.data) ? data.data : [];
  const counters = countersSummary?.counters;

  function resolveEventType(event: EventEntity): EventType {
    const rawType = (event as any).type ?? (event as any).eventType;
    return Object.values(EventType).includes(rawType as EventType)
      ? (rawType as EventType)
      : EventType.SchoolEvent;
  }

  function resolveEventStatus(event: EventEntity): EventStatus {
    const rawStatus = (event as any).status ?? (event as any).eventStatus;
    return Object.values(EventStatus).includes(rawStatus as EventStatus)
      ? (rawStatus as EventStatus)
      : EventStatus.Planned;
  }

  const plannedFallback = events.filter((event) => resolveEventStatus(event) === EventStatus.Planned).length;
  const confirmedFallback = events.filter((event) => resolveEventStatus(event) === EventStatus.Confirmed).length;
  const completedFallback = events.filter((event) => resolveEventStatus(event) === EventStatus.Completed).length;
  const totalFallback = data?.meta?.total || events.length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalEvents'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'planned',
      label: tCommon('kpis.planned'),
      value: getCounterValue(counters, 'planned', plannedFallback),
      tone: 'warning' as const,
    },
    {
      key: 'confirmed',
      label: tCommon('kpis.confirmed'),
      value: getCounterValue(counters, 'confirmed', confirmedFallback),
      tone: 'success' as const,
    },
    {
      key: 'completed',
      label: tCommon('kpis.completed'),
      value: getCounterValue(counters, 'completed', completedFallback),
      tone: 'info' as const,
    },
  ];

  const handleDelete = async () => {
    if (deleteId) {
      await deleteEvent.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  const columns: ColumnDef<EventEntity>[] = [
    {
      accessorKey: 'title',
      header: t('fields.title'),
      cell: ({ row }) => {
        const event = row.original;
        const title = locale === 'ar' ? (event.titleAr || event.title) : event.title;
        return (
          <div className="flex flex-col">
            <span className="font-medium text-text-primary">{title}</span>
            {event.summary && (
              <span className="text-xs text-text-secondary truncate max-w-[200px]">{event.summary}</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'type',
      header: t('fields.type'),
      cell: ({ row }) => {
        const type = resolveEventType(row.original);
        return <Badge variant="outline">{t(`enums.type.${type}`)}</Badge>;
      },
    },
    {
      accessorKey: 'schedule',
      header: t('sections.schedule'),
      cell: ({ row }) => {
        const start = new Date(row.original.startTime);
        const end = new Date(row.original.endTime);
        const dateLocale = locale === 'ar' ? ar : enUS;

        return (
          <div className="flex flex-col gap-1 text-sm text-text-secondary">
            <div className="flex items-center gap-1">
              <CalendarCheck className="w-3 h-3" />
              <span>{format(start, 'PPP', { locale: dateLocale })}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-text-secondary">
              <Clock className="w-3 h-3" />
               <span>
                {format(start, 'p', { locale: dateLocale })} - {format(end, 'p', { locale: dateLocale })}
              </span>
            </div>
             {row.original.venue && (
                 <div className="flex items-center gap-1 text-xs text-text-secondary">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate max-w-[150px]">{row.original.venue}</span>
                 </div>
             )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: t('fields.status'),
      cell: ({ row }) => {
        const status = resolveEventStatus(row.original);

        return (
          <Badge variant={getStatusBadgeVariant(toAppStatus(status))}>
            {t(`enums.status.${status}`)}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'attendees',
      header: t('fields.maxAttendees'),
       cell: ({ row }) => (
         <div className="flex items-center gap-1">
            <span className="font-medium">{row.original.currentAttendees || 0}</span>
            {row.original.maxAttendees && (
                <span className="text-text-secondary">/ {row.original.maxAttendees}</span>
            )}
         </div>
       )
    },
    {
      id: 'actions',
      header: t('actions.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: ({ row }) => (
        <div className="flex items-center justify-center gap-2">
          <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye className="w-4 h-4" />}
            onClick={() => router.push(`/${locale}${basePath}/events/${row.original.id}`)}
          />
          <DataTableActionButton
            label={t('actions.edit')}
            icon={<Edit className="w-4 h-4" />}
            onClick={() => router.push(`/${locale}${basePath}/events/${row.original.id}/edit`)}
          />
          <DataTableActionButton
            label={t('actions.delete')}
            tone="danger"
            icon={<Trash2 className="w-4 h-4" />}
            onClick={() => setDeleteId(row.original.id)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold tracking-tight">{t('title')}</h2>
        <Button onClick={() => router.push(`/${locale}${basePath}/events/new`)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('actions.create')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

       <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs md:grid-cols-4">
         {/* Search */}
        <div className="col-span-1 md:col-span-2">
            <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('filters.search')}
            />
        </div>

        {/* Type Filter */}
        <div>
            <NativeSelect
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
            >
                <option value="all">{t('filters.type')}</option>
                {Object.values(EventType).map((type) => (
                    <option key={type} value={type}>{t(`enums.type.${type}`)}</option>
                ))}
            </NativeSelect>
        </div>
         {/* Status Filter */}
        <div>
            <NativeSelect
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
            >
                 <option value="all">{t('filters.status')}</option>
                {Object.values(EventStatus).map((status) => (
                    <option key={status} value={status}>{t(`enums.status.${status}`)}</option>
                ))}
            </NativeSelect>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={events}
        loading={isLoading}
        pagination={{
            page: page,
            limit: limit,
            total: data?.meta?.total || 0,
            totalPages: data?.meta?.totalPages || 0,
        }}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        getRowId={(row) => row.id}
      />

      <ConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title={t('actions.delete')}
        message={t('messages.confirmDelete')}
        variant="danger"
      />
    </div>
  );
};
