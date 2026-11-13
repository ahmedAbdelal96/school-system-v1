'use client';

import { useTranslations } from 'next-intl';
import { PermissionEntity } from '@/types/permissions';
import { Lock } from 'lucide-react';
import { PermissionActions } from './PermissionActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';

export const usePermissionColumns = (locale: string): ColumnDef<PermissionEntity>[] => {
  const t = useTranslations('permissions');

  return [
    {
      id: 'name',
      header: t('fields.name'),
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="font-medium">{row.name}</p>
            <p className="text-xs text-muted-foreground" dir="rtl">{row.nameAr}</p>
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'description',
      header: t('fields.description'),
      accessor: (row) => row.description || '-',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">{row.description || '-'}</span>
      ),
    },
    {
      id: 'createdAt',
      header: t('fields.createdAt'),
      accessor: (row) => row.createdAt,
      cell: (row) => (
        <span className="text-sm text-muted-foreground">
          {format(new Date(row.createdAt), 'MMM d, yyyy')}
        </span>
      ),
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <PermissionActions permission={row} locale={locale} />,
    },
  ];
};
