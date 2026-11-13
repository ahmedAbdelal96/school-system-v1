'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import Badge from '@/components/ui/badge/Badge';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { TeacherEntity } from '@/types/teachers';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface TeacherTableProps {
  data: TeacherEntity[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  basePath?: string;
}

export default function TeacherTable({
  data,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onPageSizeChange,
  onDelete,
  basePath = '',
}: TeacherTableProps) {
  const t = useTranslations('teachers');
  const router = useRouter();

  const columns: ColumnDef<TeacherEntity>[] = [
    {
      id: 'name',
      header: t('table.name'),
      accessor: (teacher) => teacher.users?.fullName,
      cell: (teacher) => (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 overflow-hidden rounded-full bg-surface-tertiary">
             {teacher.users?.avatar ? (
                <img src={teacher.users.avatar} alt={teacher.users.fullName} className="h-full w-full object-cover" />
             ) : (
                <div className="flex h-full w-full items-center justify-center text-text-secondary">
                   <span className="text-xs font-semibold">{teacher.users?.fullName?.charAt(0)}</span>
                </div>
             )}
          </div>
          <div>
             <div className="font-medium text-text-primary">{teacher.users?.fullName}</div>
             <div className="text-xs text-text-secondary">{teacher.users?.email}</div>
          </div>
        </div>
      ),
    },
    {
        id: 'phone',
        header: t('table.phone'),
        accessor: (teacher) => teacher.users?.phone,
        cell: (teacher) => (
            <span className="text-text-secondary">
                {teacher.users?.phone || '-'}
            </span>
        )
    },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (teacher) => teacher.isDeleted ? 'Inactive' : 'Active',
      cell: (teacher) => (
        <Badge variant={getStatusBadgeVariant(toAppStatus(teacher.isDeleted ? 'inactive' : 'active'))}>
          {teacher.isDeleted ? t('status.inactive') : t('status.active')}
        </Badge>
      ),
    },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: (teacher) => (
          <div className="flex items-center justify-center gap-2">
          <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye className="h-4 w-4" />}
            onClick={() => router.push(`${basePath}/teachers/${teacher.id}`)}
          />
          <DataTableActionButton
            label={t('actions.edit')}
            icon={<Pencil className="h-4 w-4" />}
            onClick={() => router.push(`${basePath}/teachers/${teacher.id}/edit`)}
          />
          <DataTableActionButton
            label={t('actions.delete')}
            tone="danger"
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => onDelete(teacher.id)}
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      data={data}
      columns={columns}
      getRowId={(teacher) => teacher.id}
      loading={isLoading}
      pagination={{
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={(teacher) => router.push(`${basePath}/teachers/${teacher.id}`)}
      emptyState={{
        title: t('table.emptyTitle'),
        description: t('table.emptyDescription'),
        action: {
          label: t('actions.addNew'),
          onClick: () => router.push(`${basePath}/teachers/new`),
        },
      }}
    />
  );
}
