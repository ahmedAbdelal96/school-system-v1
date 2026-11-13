'use client';

import { useTranslations } from 'next-intl';
import { ActivityEntity } from '@/types/activities';
import Badge from '@/components/ui/badge/Badge';
import { Users, MapPin, Calendar } from 'lucide-react';
import { ActivityActions } from './ActivityActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

export const useActivityColumns = (locale: string): ColumnDef<ActivityEntity>[] => {
  const t = useTranslations('activities');

  return [
    {
      id: 'name',
      header: t('fields.name'),
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="flex flex-col">
            <span className="font-medium">{row.name}</span>
            {row.category && <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded w-fit mt-1">{row.category}</span>}
        </div>
      ),
      sortable: true
    },
    {
      id: 'location',
      header: t('fields.location'),
      accessor: (row) => row.location || '-',
      cell: (row) => row.location ? (
        <div className="flex items-center gap-1.5 text-sm">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{row.location}</span>
        </div>
      ) : '-',
    },
    {
      id: 'timing',
      header: t('fields.startDate'),
      accessor: (row) => row.startDate,
       cell: (row) => row.startDate ? (
        <div className="flex flex-col text-sm">
             <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{format(new Date(row.startDate), 'MMM d, yyyy')}</span>
             </div>
             {row.endDate && <span className="text-xs text-muted-foreground ml-5">to {format(new Date(row.endDate), 'MMM d, yyyy')}</span>}
        </div>
      ) : '-',
    },
    {
      id: 'participants',
      header: t('fields.participants'),
      accessor: (row) => row.currentParticipants,
      cell: (row) => (
         <div className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{row.currentParticipants}</span>
            {row.maxParticipants && <span className="text-muted-foreground">/ {row.maxParticipants}</span>}
        </div>
      ),
    },
    {
      id: 'status',
      header: t('fields.status'),
      accessor: (row) => row.status,
      cell: (row) => {
        const status = row.status;
        return (
          <Badge variant={getStatusBadgeVariant(toAppStatus(status))}>
            {t(`status.${status.toLowerCase()}`)}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <ActivityActions activity={row} locale={locale} />
    }
  ];
};
