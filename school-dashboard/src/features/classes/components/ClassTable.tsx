'use client';

import { useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Badge from '@/components/ui/badge/Badge';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import type { ClassWithRelations } from '@/types/classes';
import { useDeleteClass } from '@/lib/api/hooks/use-classes';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface ClassTableProps {
  data: ClassWithRelations[];
  loading?: boolean;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  basePath?: string;
}

export function ClassTable({
  data,
  loading,
  pagination,
  onPageChange,
  onPageSizeChange,
  basePath = '',
}: ClassTableProps) {
  const t = useTranslations('classes');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const deleteMutation = useDeleteClass();

  // Define table columns
  const columns = useMemo<ColumnDef<ClassWithRelations>[]>(
    () => [
      {
        id: 'name',
        header: t('table.name'),
        cell: (item: ClassWithRelations) => (
          <div>
            <div className="font-medium text-text-primary">{item.name}</div>
            {item.nameAr && (
              <div className="text-sm text-text-secondary" dir="rtl">{item.nameAr}</div>
            )}
          </div>
        ),
        sortable: true,
      },
      {
        id: 'gradeLevel',
        header: t('table.gradeLevel'),
        cell: (item: ClassWithRelations) => (
          <div className="text-text-secondary">
            {item.gradeLevels ? (
              <>
                <div>{item.gradeLevels.name}</div>
                {item.gradeLevels.nameAr && (
                  <div className="text-sm text-text-secondary" dir="rtl">
                    {item.gradeLevels.nameAr}
                  </div>
                )}
              </>
            ) : (
              <span className="text-text-secondary">-</span>
            )}
          </div>
        ),
      },
      {
        id: 'students',
        header: t('table.students'),
        cell: (item: ClassWithRelations) => {
          const current = item.studentCount || 0;
          const max = item.maxStudents || 0;
          const isFull = max > 0 && current >= max;
          
          return (
            <div className="flex items-center gap-2">
              <span className="font-medium text-text-primary">{current}</span>
              {max > 0 && (
                <>
                  <span className="text-text-secondary">/</span>
                  <span className="text-text-secondary">{max}</span>
                  {isFull && (
                    <Badge variant="solid" color="warning" size="sm">
                      {t('status.full')}
                    </Badge>
                  )}
                </>
              )}
            </div>
          );
        },
      },
      {
        id: 'capacity',
        header: t('table.capacity'),
        cell: (item: ClassWithRelations) => {
          const current = item.studentCount || 0;
          const max = item.maxStudents || 0;
          const min = item.minStudents || 0;
          
          if (max === 0) {
            return <span className="text-text-secondary">-</span>;
          }
          
          const percentage = (current / max) * 100;
          const meetsMinimum = current >= min;
          
          return (
            <div className="flex items-center gap-2">
              <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-tertiary">
                <div
                  className={`h-full transition-all ${
                    percentage >= 100
                      ? 'bg-error-500'
                      : percentage >= 80
                      ? 'bg-warning-500'
                      : 'bg-success-500'
                  }`}
                  style={{ width: `${Math.min(percentage, 100)}%` }}
                />
              </div>
              <span className="text-sm text-text-secondary">
                {Math.round(percentage)}%
              </span>
              {!meetsMinimum && min > 0 && (
                <Badge variant="light" color="info" size="sm">
                  Min: {min}
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        id: 'status',
        header: t('table.status'),
        cell: (item: ClassWithRelations) => {
          const isDeleted = item.isDeleted;
          return (
            <Badge variant={getStatusBadgeVariant(toAppStatus(isDeleted ? 'inactive' : 'active'))}>
              {isDeleted ? t('status.inactive') : t('status.active')}
            </Badge>
          );
        },
      },
    ],
    [t]
  );

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={loading}
      getRowId={(row) => row.id}
      emptyState={{
        title: t('table.emptyTitle'),
        description: t('table.emptyDescription'),
        action: {
          label: t('actions.addNew'),
          onClick: () => router.push(`${basePath}/classes/new`),
        },
      }}
      pagination={
        pagination
          ? {
              page: pagination.page,
              totalPages: pagination.totalPages,
              limit: pagination.limit,
              total: pagination.total,
            }
          : undefined
      }
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      rowActions={(item) => (
        <div className="flex items-center gap-1">
          <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye size={18} />}
            onClick={() => router.push(`${basePath}/classes/${item.id}`)}
          />
          <DataTableActionButton
            label={t('actions.edit')}
            icon={<Pencil size={18} />}
            onClick={() => router.push(`${basePath}/classes/${item.id}/edit`)}
          />
          <DataTableActionButton
            label={t('actions.delete')}
            tone="danger"
            icon={<Trash2 size={18} />}
            onClick={async () => {
              if (confirm(t('messages.confirmDelete'))) {
                await deleteMutation.mutateAsync(item.id);
              }
            }}
          />
        </div>
      )}
    />
  );
}
