'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import Badge from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useCreateRateLimit,
  useDeleteRateLimit,
  useRateLimitsList,
  useRateLimitsStats,
  useRateLimitStatus,
  useUpdateRateLimit,
} from '@/lib/api/hooks/use-rate-limits';
import type {
  CreateRateLimitDto,
  QueryRateLimitsDto,
  RateLimitEntity,
  RateLimitType,
  UpdateRateLimitDto,
} from '@/types/rate-limits';
import { RATE_LIMIT_TYPES } from '@/types/rate-limits';

interface RateLimitsDashboardProps {
  locale: string;
}

interface FormState {
  type: RateLimitType;
  key: string;
  limit: string;
  window: string;
  description: string;
  schoolId: string;
}

const defaultFormState: FormState = {
  type: 'USER',
  key: '',
  limit: '100',
  window: '1h',
  description: '',
  schoolId: '',
};

function formatResetAt(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function RateLimitsDashboard({ locale }: RateLimitsDashboardProps) {
  const t = useTranslations('rateLimits');

  const [filters, setFilters] = useState<QueryRateLimitsDto>({
    page: 1,
    limit: 10,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RateLimitEntity | null>(null);
  const [form, setForm] = useState<FormState>(defaultFormState);

  const [statusOpen, setStatusOpen] = useState(false);
  const [selectedStatusKey, setSelectedStatusKey] = useState<string>('');

  const listQuery = useRateLimitsList(filters);
  const statsQuery = useRateLimitsStats();
  const createMutation = useCreateRateLimit();
  const updateMutation = useUpdateRateLimit();
  const deleteMutation = useDeleteRateLimit();
  const statusQuery = useRateLimitStatus(statusOpen ? selectedStatusKey : undefined);

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const openCreate = () => {
    setEditing(null);
    setForm(defaultFormState);
    setFormOpen(true);
  };

  const openEdit = (rateLimit: RateLimitEntity) => {
    setEditing(rateLimit);
    setForm({
      type: rateLimit.type,
      key: rateLimit.key,
      limit: String(rateLimit.limit),
      window: rateLimit.window,
      description: rateLimit.description || '',
      schoolId: rateLimit.schoolId || '',
    });
    setFormOpen(true);
  };

  const submitForm = async () => {
    const limitNumber = Number(form.limit);

    if (!form.key.trim() || !form.window.trim() || !Number.isFinite(limitNumber) || limitNumber < 1) {
      return;
    }

    if (editing) {
      const payload: UpdateRateLimitDto = {
        type: form.type,
        key: form.key.trim(),
        limit: limitNumber,
        window: form.window.trim(),
        description: form.description.trim() || undefined,
        schoolId: form.schoolId.trim() || undefined,
      };
      await updateMutation.mutateAsync({ id: editing.id, payload });
    } else {
      const payload: CreateRateLimitDto = {
        type: form.type,
        key: form.key.trim(),
        limit: limitNumber,
        window: form.window.trim(),
        description: form.description.trim() || undefined,
        schoolId: form.schoolId.trim() || undefined,
      };
      await createMutation.mutateAsync(payload);
    }

    setFormOpen(false);
  };

  const columns = useMemo<ColumnDef<RateLimitEntity>[]>(
    () => [
      {
        id: 'key',
        header: t('table.key'),
        accessor: (row) => row.key,
        cell: (row) => <span className='font-mono text-xs text-text-secondary'>{row.key}</span>,
      },
      {
        id: 'type',
        header: t('table.type'),
        accessor: (row) => row.type,
        cell: (row) => (
          <Badge size='sm' color='info'>
            {row.type}
          </Badge>
        ),
      },
      {
        id: 'limit',
        header: t('table.limit'),
        accessor: (row) => row.limit,
      },
      {
        id: 'window',
        header: t('table.window'),
        accessor: (row) => row.window,
      },
      {
        id: 'usage',
        header: t('table.usage'),
        accessor: (row) => row.current,
        cell: (row) => `${row.current}/${row.limit}`,
      },
      {
        id: 'resetAt',
        header: t('table.resetAt'),
        accessor: (row) => row.resetAt,
        cell: (row) => formatResetAt(row.resetAt, locale),
      },
      {
        id: 'status',
        header: t('table.status'),
        accessor: (row) => row.isActive,
        cell: (row) => (
          <Badge size='sm' color={row.isActive ? 'success' : 'warning'}>
            {row.isActive ? t('status.active') : t('status.inactive')}
          </Badge>
        ),
      },
    ],
    [locale, t],
  );

  const kpis = [
    {
      key: 'totalActive',
      label: t('kpis.totalActive'),
      value: statsQuery.data?.totalActive ?? 0,
      tone: 'default' as const,
    },
    {
      key: 'exceededLastHour',
      label: t('kpis.exceededLastHour'),
      value: statsQuery.data?.exceededLastHour ?? 0,
      tone: 'warning' as const,
    },
    {
      key: 'userLimits',
      label: t('kpis.userLimits'),
      value: statsQuery.data?.byType?.USER ?? 0,
      tone: 'info' as const,
    },
    {
      key: 'endpointLimits',
      label: t('kpis.endpointLimits'),
      value: statsQuery.data?.byType?.ENDPOINT ?? 0,
      tone: 'success' as const,
    },
  ];

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>{t('title')}</h1>
          <p className='text-text-secondary'>{t('description')}</p>
        </div>

        <Button onClick={openCreate}>{t('actions.create')}</Button>
      </div>

      <ListKpiBar items={kpis} loading={statsQuery.isLoading} />

      <section className='space-y-4 rounded-xl border border-border-light bg-surface-primary p-4'>
        <div className='grid gap-3 md:grid-cols-3'>
          <Input
            value={filters.search || ''}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                search: event.target.value || undefined,
              }))
            }
            placeholder={t('filters.searchPlaceholder')}
          />

          <Select
            label={t('filters.type')}
            options={[
              { value: '__all__', label: t('filters.allTypes') },
              ...RATE_LIMIT_TYPES.map((item) => ({ value: item, label: item })),
            ]}
            value={filters.type || '__all__'}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                type: value === '__all__' ? undefined : (value as RateLimitType),
              }))
            }
          />

          <Select
            label={t('filters.status')}
            options={[
              { value: '__all__', label: t('filters.allStatuses') },
              { value: 'active', label: t('status.active') },
              { value: 'inactive', label: t('status.inactive') },
            ]}
            value={
              filters.isActive === undefined ? '__all__' : filters.isActive ? 'active' : 'inactive'
            }
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                isActive: value === '__all__' ? undefined : value === 'active',
              }))
            }
          />
        </div>

        <DataTable
          data={listQuery.data?.data ?? []}
          columns={columns}
          loading={listQuery.isLoading}
          error={listQuery.error as Error}
          emptyState={{
            title: t('table.emptyTitle'),
            description: t('table.emptyDescription'),
          }}
          pagination={{
            page: listQuery.data?.meta.page || 1,
            limit: listQuery.data?.meta.limit || 10,
            total: listQuery.data?.meta.total || 0,
            totalPages: listQuery.data?.meta.totalPages || 1,
          }}
          onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
          getRowId={(row) => row.id}
          rowActions={(row) => (
            <div className='flex items-center gap-2'>
              <Button
                size='sm'
                variant='outline'
                onClick={() => {
                  setSelectedStatusKey(row.key);
                  setStatusOpen(true);
                }}
              >
                {t('actions.status')}
              </Button>
              <Button size='sm' variant='outline' onClick={() => openEdit(row)}>
                {t('actions.edit')}
              </Button>
              <Button
                size='sm'
                variant='outline'
                className='text-error-600 hover:text-error-700'
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(row.id)}
              >
                {t('actions.delete')}
              </Button>
            </div>
          )}
        />
      </section>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>{editing ? t('form.editTitle') : t('form.createTitle')}</DialogTitle>
            <DialogDescription>{t('form.description')}</DialogDescription>
          </DialogHeader>

          <div className='grid gap-4 md:grid-cols-2'>
            <Select
              label={t('form.type')}
              options={RATE_LIMIT_TYPES.map((item) => ({ value: item, label: item }))}
              value={form.type}
              onChange={(value) => setForm((prev) => ({ ...prev, type: value as RateLimitType }))}
            />

            <div className='space-y-1.5'>
              <label className='form-label'>{t('form.limit')}</label>
              <Input
                type='number'
                min={1}
                value={form.limit}
                onChange={(event) => setForm((prev) => ({ ...prev, limit: event.target.value }))}
                placeholder='100'
              />
            </div>

            <div className='space-y-1.5 md:col-span-2'>
              <label className='form-label'>{t('form.key')}</label>
              <Input
                value={form.key}
                onChange={(event) => setForm((prev) => ({ ...prev, key: event.target.value }))}
                placeholder={t('form.keyPlaceholder')}
              />
            </div>

            <div className='space-y-1.5'>
              <label className='form-label'>{t('form.window')}</label>
              <Input
                value={form.window}
                onChange={(event) => setForm((prev) => ({ ...prev, window: event.target.value }))}
                placeholder='1h'
              />
            </div>

            <div className='space-y-1.5'>
              <label className='form-label'>{t('form.schoolId')}</label>
              <Input
                value={form.schoolId}
                onChange={(event) => setForm((prev) => ({ ...prev, schoolId: event.target.value }))}
                placeholder={t('form.schoolIdPlaceholder')}
              />
            </div>

            <div className='space-y-1.5 md:col-span-2'>
              <label className='form-label'>{t('form.descriptionField')}</label>
              <Input
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                placeholder={t('form.descriptionPlaceholder')}
              />
            </div>
          </div>

          <div className='flex items-center justify-end gap-2'>
            <Button variant='outline' onClick={() => setFormOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button onClick={submitForm} disabled={isSaving}>
              {isSaving ? t('actions.saving') : editing ? t('actions.save') : t('actions.create')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{t('statusDialog.title')}</DialogTitle>
            <DialogDescription>{selectedStatusKey}</DialogDescription>
          </DialogHeader>

          {statusQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('statusDialog.loading')}</p>
          ) : statusQuery.data ? (
            <div className='space-y-2 text-sm'>
              <p>
                <span className='font-semibold'>{t('statusDialog.current')}:</span> {statusQuery.data.current}
              </p>
              <p>
                <span className='font-semibold'>{t('statusDialog.limit')}:</span> {statusQuery.data.limit}
              </p>
              <p>
                <span className='font-semibold'>{t('statusDialog.remaining')}:</span> {statusQuery.data.remaining}
              </p>
              <p>
                <span className='font-semibold'>{t('statusDialog.resetIn')}:</span> {statusQuery.data.resetIn}s
              </p>
              <p>
                <span className='font-semibold'>{t('statusDialog.exceeded')}:</span>{' '}
                {statusQuery.data.isExceeded ? t('statusDialog.yes') : t('statusDialog.no')}
              </p>
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('statusDialog.notFound')}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
