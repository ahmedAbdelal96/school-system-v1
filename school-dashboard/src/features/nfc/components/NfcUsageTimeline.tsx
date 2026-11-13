'use client';

import { useLocale, useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import type { NfcUsageTimelineResponseEntity, NfcCardUsageLogEntity } from '@/types/nfc';
import Badge from '@/components/ui/badge/Badge';

interface NfcUsageTimelineProps {
  data?: NfcUsageTimelineResponseEntity;
  loading?: boolean;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
}

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function NfcUsageTimeline({
  data,
  loading = false,
  onPageChange,
  onPageSizeChange,
}: NfcUsageTimelineProps) {
  const t = useTranslations('nfc');
  const locale = useLocale();
  const items = data?.items || [];

  const columns: ColumnDef<NfcCardUsageLogEntity>[] = [
    {
      id: 'occurredAt',
      header: t('usage.occurredAt'),
      accessor: (row) => row.occurredAt,
      cell: (row) => formatDateTime(row.occurredAt, locale),
      sortable: true,
    },
    {
      id: 'usageType',
      header: t('usage.usageType'),
      accessor: (row) => row.usageType,
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Badge variant="outline" size="sm">{t(`usageType.${String(row.usageType).toLowerCase()}`)}</Badge>
        </div>
      ),
    },
    {
      id: 'studentId',
      header: t('usage.student'),
      accessor: (row) => row.studentId,
      cell: (row) => <span className="font-mono text-xs">{row.studentId}</span>,
    },
    {
      id: 'tagUid',
      header: t('usage.tag'),
      accessor: (row) => row.tagUid,
      cell: (row) => <span className="font-mono text-xs">{row.tagUid}</span>,
    },
    {
      id: 'location',
      header: t('usage.location'),
      accessor: (row) => row.locationName || row.locationType,
      cell: (row) => (
        <div className="flex flex-col">
          <span>{row.locationName || row.locationType}</span>
          {row.locationId ? <span className="font-mono text-[11px] text-text-muted">{row.locationId}</span> : null}
        </div>
      ),
      hideOnMobile: true,
    },
    {
      id: 'deviceId',
      header: t('usage.device'),
      accessor: (row) => row.deviceId,
      cell: (row) => <span className="font-mono text-xs">{row.deviceId}</span>,
      hideOnMobile: true,
    },
  ];

  return (
    <DataTable
      data={items}
      columns={columns}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={
        data
          ? {
              page: data.page,
              limit: data.limit,
              total: data.total,
              totalPages: data.totalPages,
            }
          : undefined
      }
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('usage.empty'),
        description: t('usage.emptyDescription'),
      }}
    />
  );
}

export default NfcUsageTimeline;
