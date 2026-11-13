'use client';

import { useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { GradeLevelEntity } from '@/types/grade-levels';
import DataTable from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Badge } from '@/components/ui/badge';
import { 
  Pencil, 
  Trash2, 
  RotateCcw
} from 'lucide-react';
import type { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface GradeLevelTableProps {
  data: GradeLevelEntity[];
  loading: boolean;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
}

export function GradeLevelTable({
  data,
  loading,
  total = 0,
  page = 1,
  limit = 10,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  onDelete,
  onRestore,
}: GradeLevelTableProps) {
  const t = useTranslations('gradeLevels');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const columns = useMemo<ColumnDef<GradeLevelEntity>[]>(
    () => [
      {
        accessorKey: 'displayOrder',
        header: t('table.displayOrder'),
        cell: ({ getValue }) => <div className="font-medium text-center">{getValue() as number}</div>,
      },
      {
        accessorKey: 'code',
        header: t('table.code'),
        cell: ({ getValue }) => <code className="bg-surface-secondary px-1.5 py-0.5 rounded text-xs">{getValue() as string}</code>,
      },
      {
        accessorKey: 'name',
        header: t('table.name'),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium text-text-primary">{row.original.name}</span>
            {row.original.nameAr && (
              <span className="text-xs text-text-secondary">{row.original.nameAr}</span>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'stage',
        header: t('table.stage'),
        cell: ({ getValue }) => {
          const stage = getValue() as string;
          return stage ? t(`stages.${stage}`) : '-';
        },
      },
      {
        accessorKey: 'isDeleted',
        header: t('table.status'),
        cell: ({ getValue }) => {
          const isDeleted = getValue() as boolean;
          return (
            <Badge variant={getStatusBadgeVariant(toAppStatus(isDeleted ? 'inactive' : 'active'))}>
              {isDeleted ? t('status.inactive') : t('status.active')}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: ({ row }) => {
          const isDeleted = row.original.isDeleted;
          return (
            <div className="flex items-center justify-center gap-2">
              <DataTableActionButton
                label={t('actions.edit')}
                icon={<Pencil className="h-4 w-4" />}
                onClick={() => router.push(`/${locale}/grade-levels/${row.original.id}/edit`)}
              />
              
              {isDeleted ? (
                <DataTableActionButton
                  label={t('actions.restore')}
                  tone="success"
                  icon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => onRestore(row.original.id)}
                />
              ) : (
                <DataTableActionButton
                  label={t('actions.delete')}
                  tone="danger"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => onDelete(row.original.id)}
                />
              )}
            </div>
          );
        },
      },
    ],
    [t, locale, router, onDelete, onRestore]
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      loading={loading}
      pagination={{
        page,
        limit,
        total,
        totalPages,
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
