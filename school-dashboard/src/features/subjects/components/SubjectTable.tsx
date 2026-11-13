'use client';

import { useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { SubjectEntity } from '@/types/subjects';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Badge from '@/components/ui/badge/Badge';
import { 
  Pencil, 
  Trash2, 
  RotateCcw
} from 'lucide-react';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface SubjectTableProps {
  data: SubjectEntity[];
  loading: boolean;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
}

export function SubjectTable({
  data,
  loading,
  pagination,
  onPageChange,
  onPageSizeChange,
  onDelete,
  onRestore,
}: SubjectTableProps) {
  const t = useTranslations('subjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const columns = useMemo<ColumnDef<SubjectEntity>[]>(
    () => [
      {
        id: 'code',
        header: t('table.code'),
        cell: (item: SubjectEntity) => (
          <div className="font-mono bg-surface-secondary px-2 py-1 rounded inline-block text-xs uppercase">
            {item.code}
          </div>
        ),
      },
      {
        id: 'name',
        header: t('table.name'),
        cell: (item: SubjectEntity) => (
          <div className="flex flex-col">
            <span className="font-medium text-text-primary">{item.name}</span>
            {item.nameAr && (
              <span className="text-xs text-text-secondary">{item.nameAr}</span>
            )}
          </div>
        ),
      },
      {
        id: 'description',
        header: t('table.description'),
        cell: (item: SubjectEntity) => (
          <p className="text-sm text-text-secondary truncate max-w-[200px]">
            {item.description || '-'}
          </p>
        ),
      },
      {
        id: 'status',
        header: t('table.status'),
        cell: (item: SubjectEntity) => (
          <Badge variant={getStatusBadgeVariant(toAppStatus(item.isDeleted ? 'inactive' : 'active'))}>
            {item.isDeleted ? t('status.inactive') : t('status.active')}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: (item: SubjectEntity) => (
          <div className="flex items-center justify-center gap-2">
            <DataTableActionButton
              label={t('actions.edit')}
              icon={<Pencil className="h-4 w-4" />}
              onClick={() => router.push(`/${locale}/admin/academics/subjects/${item.id}/edit`)}
            />
            
            {item.isDeleted ? (
              <DataTableActionButton
                label={t('actions.restore')}
                tone="success"
                icon={<RotateCcw className="h-4 w-4" />}
                onClick={() => onRestore(item.id)}
              />
            ) : (
              <DataTableActionButton
                label={t('actions.delete')}
                tone="danger"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={() => onDelete(item.id)}
              />
            )}
          </div>
        ),
      },
    ],
    [t, locale, router, onDelete, onRestore]
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={pagination}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
