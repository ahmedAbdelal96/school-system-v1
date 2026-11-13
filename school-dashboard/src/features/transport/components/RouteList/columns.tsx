'use client';

import { useTranslations } from 'next-intl';
import { RouteEntity } from '@/types/transport';
import Badge from '@/components/ui/badge/Badge';
import { RouteActions } from './RouteActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

export const useRouteColumns = (locale: string): ColumnDef<RouteEntity>[] => {
  const t = useTranslations('transport');

  return [
    {
      id: 'name',
      header: t('routes.fields.name'),
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="font-medium">{row.name}</div>
      ),
      sortable: true,
    },
    {
      id: 'path',
      header: t('routes.fields.stops'),
      accessor: (row) => `${row.startPoint || '-'} -> ${row.endPoint || '-'}`,
      cell: (row) => (
        <span className="text-sm text-text-secondary">
          {row.startPoint || '-'} {'->'} {row.endPoint || '-'}
        </span>
      ),
    },
    {
      id: 'bus',
      header: t('workspace.routes.bus'),
      accessor: (row) => row.bus?.busNumber || '-',
      cell: (row) => (
        <span className="text-sm text-text-secondary">
          {row.bus?.busNumber || '-'}
        </span>
      ),
    },
    {
      id: 'estimatedTime',
      header: t('routes.fields.estimatedTime'),
      accessor: (row) => row.estimatedTime ?? 0,
      cell: (row) => <span>{row.estimatedTime ?? 0} min</span>
    },
    {
      id: 'studentCount',
      header: t('workspace.routes.totalStudents'),
      accessor: (row) => row.studentCount ?? 0,
    },
    {
      id: 'isActive',
      header: t('buses.fields.status'),
      accessor: (row) => row.isActive ?? true,
      cell: (row) => (
        <Badge variant={getStatusBadgeVariant(toAppStatus(row.isActive === false ? 'inactive' : 'active'))}>
          {row.isActive === false ? t('buses.status.inactive') : t('buses.status.active')}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <RouteActions route={row} locale={locale} />
    }
  ];
};
