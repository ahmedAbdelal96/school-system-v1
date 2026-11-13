'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AcademicYearEntity } from '@/types/academic-years';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import Badge from '@/components/ui/badge/Badge';
import { Pencil, Trash2 } from 'lucide-react';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface AcademicYearTableProps {
  data: AcademicYearEntity[];
  loading: boolean;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  basePath?: string;
}

export function AcademicYearTable({
  data,
  loading,
  total = 0,
  page = 1,
  limit = 10,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  onDelete,
  basePath = '',
}: AcademicYearTableProps) {
  const t = useTranslations('academicYears');
  const router = useRouter();

  const getStatus = (row: AcademicYearEntity) => {
    if (row.status) return String(row.status).toLowerCase();
    const { startDate: start, endDate: end } = row;
    const now = new Date();
    const startDate = new Date(start);
    const endDate = new Date(end);

    if (now >= startDate && now <= endDate) return 'active';
    if (now < startDate) return 'future';
    return 'past';
  };

  const columns = useMemo<ColumnDef<AcademicYearEntity>[]>(
    () => [
      {
        id: 'name',
        header: t('table.name'),
        accessor: (row) => row.name,
        cell: (row) => (
            <div className="flex flex-col">
                <span className="font-medium text-text-primary">{row.name}</span>
                {row.nameAr && <span className="text-xs text-text-secondary">{row.nameAr}</span>}
            </div>
        )
      },
      {
        id: 'startDate',
        header: t('table.startDate'),
        accessor: (row) => row.startDate,
        cell: (row) => format(new Date(row.startDate), 'MMM dd, yyyy'),
      },
      {
        id: 'endDate',
        header: t('table.endDate'),
        accessor: (row) => row.endDate,
        cell: (row) => format(new Date(row.endDate), 'MMM dd, yyyy'),
      },
      {
        id: 'status',
        header: t('table.status'),
        cell: (row) => {
          const status = getStatus(row);
          const appStatus = status === 'active' ? 'active' : status === 'draft' ? 'pending' : 'archived';
          const label = ['active', 'draft', 'closed', 'archived'].includes(status)
            ? status.charAt(0).toUpperCase() + status.slice(1)
            : status;
          
          return (
            <Badge variant={getStatusBadgeVariant(toAppStatus(appStatus))}>
              {label}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: (row) => (
          <div className="flex items-center justify-center gap-2">
            <DataTableActionButton
              label={t('actions.edit')}
              icon={<Pencil className="h-4 w-4" />}
              onClick={() => router.push(`${basePath}/academic-years/${row.id}/edit`)}
            />
            <DataTableActionButton
              label={t('actions.delete')}
              tone="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => onDelete(row.id)}
            />
          </div>
        ),
      },
    ],
    [t, router, onDelete, basePath]
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      loading={loading}
      getRowId={(row) => row.id}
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
