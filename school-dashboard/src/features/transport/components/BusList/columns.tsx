'use client';

import { useTranslations } from 'next-intl';
import { BusEntity } from '@/types/transport';
import Badge from '@/components/ui/badge/Badge';
import { BusActions } from './BusActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

export const useBusColumns = (locale: string): ColumnDef<BusEntity>[] => {
  const t = useTranslations('transport');

  return [
    {
      id: 'busNumber',
      header: t('buses.fields.busNumber'),
      accessor: (row) => row.busNumber,
      cell: (row) => (
        <div className="font-medium">{row.busNumber}</div>
      ),
      sortable: true
    },
    {
      id: 'plateNumber',
      header: t('buses.fields.plateNumber'),
      accessor: (row) => row.plateNumber || '-',
    },
    {
      id: 'capacity',
      header: t('buses.fields.capacity'),
      accessor: (row) => row.capacity ?? '-',
    },
    {
      id: 'driver',
      header: t('buses.fields.driver'),
      accessor: (row) => row.driver?.fullName || '-',
      cell: (row) => (
        <span className="text-sm text-text-secondary">
          {row.driver?.fullName || '-'}
        </span>
      ),
    },
    {
      id: 'totalStudents',
      header: t('workspace.buses.totalStudents'),
      accessor: (row) => row.totalStudents ?? 0,
    },
    {
      id: 'status',
      header: t('buses.fields.status'),
      accessor: (row) => row.status,
      cell: (row) => {
        const status = row.status;
        return (
          <Badge variant={getStatusBadgeVariant(toAppStatus(status))}>
            {t(`buses.status.${(status || 'inactive').toLowerCase()}`)}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <BusActions bus={row} locale={locale} />
    }
  ];
};
