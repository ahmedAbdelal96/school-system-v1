'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Filter, Search, X } from 'lucide-react';
import { DataTable } from '@/components/ui/data-table/DataTable';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import Input from '@/components/ui/input';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  useAuditLogsList,
  useAuditLogsStats,
  useAuditLogDetails,
} from '@/lib/api/hooks/use-audit-logs';
import { AUDIT_ACTION_OPTIONS, AUDIT_ENTITY_OPTIONS, type QueryAuditLogsDto } from '@/types/audit-logs';
import { useAuditLogColumns } from './columns';

interface AuditLogListProps {
  locale: string;
}

export default function AuditLogList({ locale }: AuditLogListProps) {
  const t = useTranslations('auditLogs');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [filters, setFilters] = useState<QueryAuditLogsDto>({
    page: 1,
    limit: 10,
    sortByDate: true,
    includeChanges: false,
  });

  const listQuery = useAuditLogsList(filters);
  const statsQuery = useAuditLogsStats();
  const detailsQuery = useAuditLogDetails(selectedLogId || undefined);
  const columns = useAuditLogColumns(locale);

  const data = listQuery.data?.data ?? [];
  const hasActiveFilters = Boolean(
    filters.search || filters.action || filters.entity || filters.startDate || filters.endDate,
  );

  const kpis = useMemo(
    () => [
      {
        key: 'total',
        label: t('kpis.totalLogs'),
        value: statsQuery.data?.totalLogs ?? 0,
        tone: 'default' as const,
      },
      {
        key: 'last24',
        label: t('kpis.last24Hours'),
        value: statsQuery.data?.logsLast24Hours ?? 0,
        tone: 'info' as const,
      },
      {
        key: 'last7',
        label: t('kpis.last7Days'),
        value: statsQuery.data?.logsLast7Days ?? 0,
        tone: 'success' as const,
      },
      {
        key: 'last30',
        label: t('kpis.last30Days'),
        value: statsQuery.data?.logsLast30Days ?? 0,
        tone: 'warning' as const,
      },
    ],
    [statsQuery.data, t],
  );

  const clearFilters = () =>
    setFilters((prev) => ({
      page: 1,
      limit: prev.limit ?? 10,
      sortByDate: true,
      includeChanges: prev.includeChanges ?? false,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-text-secondary">{t('description')}</p>
        </div>

        <Button variant="outline" onClick={() => setShowFilters((v) => !v)} className="relative">
          <Filter className="me-2 h-4 w-4" />
          {t('filters.toggle')}
          {hasActiveFilters && (
            <span className="absolute -end-1 -top-1 h-2 w-2 rounded-full bg-primary" />
          )}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={statsQuery.isLoading} />

      {showFilters ? (
        <div className="space-y-4 rounded-xl border border-border-light bg-surface-primary p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">{t('filters.title')}</h3>
            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="me-1 h-3.5 w-3.5" />
                {t('filters.clear')}
              </Button>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label className="form-label">{t('filters.search')}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <Input
                  className="ps-9"
                  value={filters.search || ''}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, page: 1, search: event.target.value || undefined }))
                  }
                  placeholder={t('filters.searchPlaceholder')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="form-label">{t('filters.action')}</label>
              <Select
                options={[
                  { value: '__all__', label: t('filters.allActions') },
                  ...AUDIT_ACTION_OPTIONS.map((value) => ({ value, label: value })),
                ]}
                value={filters.action || '__all__'}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    page: 1,
                    action: value === '__all__' ? undefined : (value as any),
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="form-label">{t('filters.entity')}</label>
              <Select
                options={[
                  { value: '__all__', label: t('filters.allEntities') },
                  ...AUDIT_ENTITY_OPTIONS.map((value) => ({ value, label: value })),
                ]}
                value={filters.entity || '__all__'}
                onChange={(value) =>
                  setFilters((prev) => ({
                    ...prev,
                    page: 1,
                    entity: value === '__all__' ? undefined : (value as any),
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="form-label">{t('filters.startDate')}</label>
              <Input
                type="date"
                value={filters.startDate || ''}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, page: 1, startDate: event.target.value || undefined }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="form-label">{t('filters.endDate')}</label>
              <Input
                type="date"
                value={filters.endDate || ''}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, page: 1, endDate: event.target.value || undefined }))
                }
              />
            </div>
          </div>
        </div>
      ) : null}

      <DataTable
        data={data}
        columns={columns}
        loading={listQuery.isLoading}
        error={listQuery.error as Error}
        emptyState={{
          title: t('table.emptyTitle'),
          description: t('table.emptyDescription'),
        }}
        pagination={{
          page: listQuery.data?.page ?? 1,
          limit: listQuery.data?.limit ?? 10,
          total: listQuery.data?.totalItems ?? 0,
          totalPages: listQuery.data?.totalPages ?? 1,
        }}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
        getRowId={(row) => row.id}
        rowActions={(row) => (
          <Button variant="ghost" size="sm" onClick={() => setSelectedLogId(row.id)}>
            {t('actions.viewDetails')}
          </Button>
        )}
      />

      <Dialog open={!!selectedLogId} onOpenChange={(open) => !open && setSelectedLogId(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t('details.title')}</DialogTitle>
            <DialogDescription>{t('details.description')}</DialogDescription>
          </DialogHeader>

          {detailsQuery.isLoading ? (
            <p className="text-sm text-text-secondary">{t('details.loading')}</p>
          ) : detailsQuery.data ? (
            <div className="space-y-3 text-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <p>
                  <span className="font-semibold">{t('table.action')}:</span> {detailsQuery.data.action}
                </p>
                <p>
                  <span className="font-semibold">{t('table.entity')}:</span> {detailsQuery.data.entity}
                </p>
                <p>
                  <span className="font-semibold">{t('table.entityId')}:</span>{' '}
                  {detailsQuery.data.entityId || '-'}
                </p>
                <p>
                  <span className="font-semibold">{t('table.ipAddress')}:</span>{' '}
                  {detailsQuery.data.ipAddress || '-'}
                </p>
              </div>

              {detailsQuery.data.oldValues ? (
                <div>
                  <h4 className="mb-1 font-semibold text-text-primary">{t('details.oldValues')}</h4>
                  <pre className="overflow-x-auto rounded-lg border border-border-light bg-surface-secondary p-3 text-xs">
                    {JSON.stringify(detailsQuery.data.oldValues, null, 2)}
                  </pre>
                </div>
              ) : null}

              {detailsQuery.data.newValues ? (
                <div>
                  <h4 className="mb-1 font-semibold text-text-primary">{t('details.newValues')}</h4>
                  <pre className="overflow-x-auto rounded-lg border border-border-light bg-surface-secondary p-3 text-xs">
                    {JSON.stringify(detailsQuery.data.newValues, null, 2)}
                  </pre>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-text-secondary">{t('details.notFound')}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
