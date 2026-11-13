'use client';

import { useTranslations } from 'next-intl';
import { RoleEntity } from '@/types/roles';
import Badge from '@/components/ui/badge/Badge';
import { Shield } from 'lucide-react';
import { RoleActions } from './RoleActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';

export const useRoleColumns = (locale: string): ColumnDef<RoleEntity>[] => {
  const t = useTranslations('roles');

  return [
    {
      id: 'name',
      header: t('fields.name'),
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className={`font-medium ${row.isDeleted ? 'line-through text-muted-foreground' : ''}`}>
              {row.name}
            </p>
            {row.description && (
              <p className="text-xs text-muted-foreground">{row.description}</p>
            )}
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'isSystem',
      header: t('fields.isSystem'),
      accessor: (row) => row.isSystem,
      cell: (row) => row.isSystem ? (
        <Badge color="info">{t('labels.system')}</Badge>
      ) : (
        <Badge variant="default">{t('labels.custom')}</Badge>
      ),
    },
    {
      id: 'status',
      header: t('fields.status'),
      accessor: (row) => row.isDeleted,
      cell: (row) => row.isDeleted ? (
        <Badge variant="destructive">{t('status.deleted')}</Badge>
      ) : (
        <Badge variant="success">{t('status.active')}</Badge>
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
      cell: (row) => <RoleActions role={row} locale={locale} />,
    },
  ];
};
