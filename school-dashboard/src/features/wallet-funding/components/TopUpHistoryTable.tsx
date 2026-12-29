'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { DataTable, DataTableActionButton, type ColumnDef, type EmptyState, type PaginationConfig } from '@/components/ui/data-table';
import { FileText } from 'lucide-react';
import type { WalletTopUpIntentEntity } from '@/types/wallet-funding';
import { TopUpStatusBadge } from './TopUpStatusBadge';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

type Props = {
  intents: WalletTopUpIntentEntity[];
  loading?: boolean;
  error?: string | null;
  studentNamesById?: Record<string, string>;
  pagination?: PaginationConfig;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  title?: string;
};

export function TopUpHistoryTable({
  intents,
  loading = false,
  error = null,
  studentNamesById = {},
  pagination,
  onPageChange,
  onPageSizeChange,
  title,
}: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const router = useRouter();

  const columns = useMemo<ColumnDef<WalletTopUpIntentEntity>[]>(
    () => [
      {
        id: 'child',
        header: t('history.child'),
        accessor: (row) => studentNamesById[row.studentId] || t('balance.childFallback'),
        cell: (row) => <StudentNameWithCode name={studentNamesById[row.studentId] || t('balance.childFallback')} code={row.studentCode} />,
      },
      {
        id: 'amount',
        header: t('history.amount'),
        accessor: (row) => `${Number(row.amount).toFixed(2)} ${row.currency}`,
      },
      {
        id: 'status',
        header: t('history.status'),
        cell: (row) => <TopUpStatusBadge status={row.status} />,
      },
      {
        id: 'provider',
        header: t('history.provider'),
        accessor: (row) => row.provider || '-',
      },
      {
        id: 'createdAt',
        header: t('history.createdAt'),
        accessor: (row) => formatDate(row.createdAt, locale),
      },
      {
        id: 'confirmedAt',
        header: t('history.confirmedAt'),
        accessor: (row) => formatDate(row.confirmedAt, locale),
      },
      {
        id: 'failedAt',
        header: t('history.failedAt'),
        accessor: (row) => formatDate(row.failedAt, locale),
      },
    ],
    [locale, studentNamesById, t],
  );

  const emptyState: EmptyState = {
    icon: <FileText className='h-6 w-6' />,
    title: t('history.emptyTitle'),
    description: t('history.emptyDescription'),
  };

  return (
    <div className='space-y-3'>
      {title ? <h2 className='text-lg font-semibold text-text-primary'>{title}</h2> : null}
      <DataTable
        data={intents}
        columns={columns}
        loading={loading}
        error={error}
        emptyState={emptyState}
        getRowId={(row) => row.id}
        pagination={pagination}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        rowActions={(row) => (
          <DataTableActionButton
            icon={<FileText />}
            label={t('actions.viewStatus')}
            onClick={() => router.push(`/parent/wallet/top-up/${row.id}`)}
          />
        )}
        ariaLabel={t('history.title')}
      />
    </div>
  );
}

function formatDate(value?: string | null, locale = 'en') {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export default TopUpHistoryTable;

