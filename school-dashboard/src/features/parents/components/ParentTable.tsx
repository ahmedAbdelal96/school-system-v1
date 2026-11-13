'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import type { ParentAdminEntity } from '@/types/admin-parents';

import { Link } from '@/i18n/navigation';
import { ChevronRight, Users } from 'lucide-react';

interface ParentTableProps {
  data: ParentAdminEntity[];
  isLoading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
}

function formatDate(value?: string) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString();
}

export default function ParentTable({
  data,
  isLoading,
  total,
  page,
  limit,
  onPageChange,
  onPageSizeChange,
}: ParentTableProps) {
  const t = useTranslations('parents');

  const columns: ColumnDef<ParentAdminEntity>[] = [
    {
      id: 'name',
      header: t('adminWorkspace.table.name'),
      accessor: (row) => row.users?.fullName || '-',
      cell: (row) => (
        <Link
          href={`/admin/parents/${row.id}`}
          className="group block hover:underline"
        >
          <div className="font-bold text-text-primary group-hover:text-brand-600 transition-colors">
            {row.users?.fullName || '-'}
          </div>
          <div className="text-xs text-text-secondary">{row.users?.email || '-'}</div>
        </Link>
      ),
    },
    {
      id: 'phone',
      header: t('adminWorkspace.table.phone'),
      accessor: (row) => row.users?.phone || '-',
    },
    {
      id: 'relationship',
      header: t('adminWorkspace.table.relationship'),
      accessor: (row) => row.relationship || '-',
    },
    {
      id: 'createdAt',
      header: t('adminWorkspace.table.createdAt'),
      accessor: (row) => formatDate(row.createdAt),
    },
    {
      id: 'actions',
      header: 'Intelligence',
      align: 'right',
      cell: (row) => (
        <Link
          href={`/admin/parents/${row.id}`}
          className="inline-flex items-center gap-1 py-1 px-2.5 rounded-lg border border-border-light bg-surface-secondary text-xs font-bold text-text-primary hover:border-brand-500 hover:text-brand-600 transition-colors"
        >
          <Users className="h-3.5 w-3.5" />
          <span>Family 360</span>
          <ChevronRight className="h-3 w-3 rtl:rotate-180" />
        </Link>
      ),
    },
  ];


  return (
    <DataTable
      data={data}
      columns={columns}
      getRowId={(row) => row.id}
      loading={isLoading}
      pagination={{
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('adminWorkspace.table.emptyTitle'),
        description: t('adminWorkspace.table.emptyDescription'),
      }}
    />
  );
}
