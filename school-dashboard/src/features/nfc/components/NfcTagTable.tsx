'use client';

import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Eye } from 'lucide-react';
import type { ColumnDef } from '@/components/ui/data-table/types';
import type { NfcTagEntity } from '@/types/nfc';
import { NfcTagStatusBadge } from './NfcTagStatusBadge';

interface NfcTagTableProps {
  data: NfcTagEntity[];
  loading: boolean;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
}

export function NfcTagTable({
  data,
  loading,
  pagination,
  onPageChange,
  onPageSizeChange,
}: NfcTagTableProps) {
  const t = useTranslations('nfc');
  const router = useRouter();

  const columns: ColumnDef<NfcTagEntity>[] = [
    {
      id: 'tagUid',
      header: t('tags.uid'),
      accessor: (row) => row.tagUid,
      cell: (row) => <span className="font-mono text-sm">{row.tagUid}</span>,
      sortable: true,
    },
    {
      id: 'status',
      header: t('tags.status'),
      accessor: (row) => row.status,
      cell: (row) => <NfcTagStatusBadge status={row.status} />,
    },
    {
      id: 'studentId',
      header: t('tags.studentId'),
      accessor: (row) => row.studentId || '-',
      cell: (row) => <span className="font-mono text-xs">{row.studentId || '-'}</span>,
    },
    {
      id: 'issuedAt',
      header: t('tags.issuedAt'),
      accessor: (row) => row.issuedAt || '',
      cell: (row) => (row.issuedAt ? new Date(row.issuedAt).toLocaleString() : '-'),
    },
    {
      id: 'updatedAt',
      header: t('tags.updatedAt'),
      accessor: (row) => row.updatedAt || '',
      cell: (row) => (row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '-'),
      hideOnMobile: true,
    },
  ];

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={pagination}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('table.empty'),
        description: t('table.emptyDescription'),
      }}
      rowActions={(tag) => (
        <DataTableActionButton
          label={t('actions.view')}
          icon={<Eye className="h-4 w-4" />}
          onClick={() => router.push(`/admin/nfc/tags/${tag.id}`)}
        />
      )}
    />
  );
}

export default NfcTagTable;
