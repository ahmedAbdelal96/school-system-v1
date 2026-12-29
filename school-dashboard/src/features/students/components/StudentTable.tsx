'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import Badge from '@/components/ui/badge/Badge';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { StudentEntity, StudentStatus } from '@/types/students';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface StudentTableProps {
  data: StudentEntity[];
  isLoading: boolean;
  pagination?: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  basePath?: string;
}

export default function StudentTable({
  data,
  isLoading,
  pagination,
  onPageChange,
  onPageSizeChange,
  onDelete,
  basePath = '',
}: StudentTableProps) {
  const t = useTranslations('students');
  const router = useRouter();

  const columns: ColumnDef<StudentEntity>[] = [
    {
      id: 'name',
      header: t('table.name'),
      accessor: (row) => row.user?.fullName,
      cell: (student) => (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 overflow-hidden rounded-full bg-surface-tertiary">
            {student.user?.avatar ? (
              <img
                src={student.user.avatar}
                alt={student.user.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-bold text-text-secondary">
                {student.user?.fullName.charAt(0)}
              </div>
            )}
          </div>
          <div>
            <span className="block text-theme-sm font-medium text-text-primary">
              {student.user?.fullName}
            </span>
            <span className="block text-theme-xs text-text-secondary">
              {t('table.studentCode')}: <bdi>{student.studentCode}</bdi>
            </span>
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'grade',
      header: t('table.grade'),
      cell: (student) => (
        <div className="flex flex-col">
          <span className="font-medium text-text-primary">
            {student.gradeLevel?.name || t('placement.unassigned')}
          </span>
          <span className="text-xs text-text-secondary">
            {student.class?.name ||
              (student.currentPlacementStatus === 'pending'
                ? t('placement.pendingClass')
                : t('placement.unassigned'))}
          </span>
        </div>
      ),
    },
    {
      id: 'school',
      header: 'School',
      accessor: (row) => row.school?.name || '-',
      hideOnMobile: true,
    },
    {
      id: 'contact',
      header: t('table.contact'),
      accessor: (row) => row.user?.phone || '-',
    },
    {
      id: 'status',
      header: t('table.status'),
      cell: (student) => (
        <Badge variant={getStatusBadgeVariant(toAppStatus(student.status))}>
          {t(`status.${student.status.toLowerCase()}`)}
        </Badge>
      ),
    },
  ];

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={isLoading}
      getRowId={(row) => row.id}
      pagination={
        pagination
          ? {
              page: pagination.currentPage,
              limit: pagination.itemsPerPage,
              total: pagination.totalItems,
              totalPages: pagination.totalPages,
            }
          : undefined
      }
      onPageChange={(page) => onPageChange?.(page)}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('table.empty'),
        description: t('table.emptyDescription'),
        action: {
          label: t('actions.addNew'),
          onClick: () => router.push(`${basePath}/students/admission`),
        },
      }}
      rowActions={(student) => (
        <div className="flex items-center gap-2">
          <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye className="h-4 w-4" />}
            onClick={() => router.push(`${basePath}/students/${student.id}`)}
          />
          <DataTableActionButton
            label={t('actions.edit')}
            icon={<Pencil className="h-4 w-4" />}
            onClick={() => router.push(`${basePath}/students/${student.id}/edit`)}
          />
          <DataTableActionButton
            label={t('actions.delete')}
            tone="danger"
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => onDelete(student.id)}
          />
        </div>
      )}
      onRowClick={(student) => router.push(`${basePath}/students/${student.id}`)}
    />
  );
}
