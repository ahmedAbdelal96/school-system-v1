'use client';

import { useTranslations } from 'next-intl';
import { SchoolEntity } from '@/types/schools';
import Badge from '@/components/ui/badge/Badge';
import { Globe, Phone, Mail } from 'lucide-react';
import { SchoolActions } from './SchoolActions';
import { ColumnDef } from '@/components/ui/data-table/types';

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Active': return 'success' as const;
    case 'Inactive': return 'warning' as const;
    case 'Deleted': return 'destructive' as const;
    default: return 'default' as const;
  }
};

const getTypeVariant = (type?: string) => {
  switch (type) {
    case 'Private': return 'secondary' as const;
    case 'International': return 'warning' as const;
    default: return 'default' as const;
  }
};

export const useSchoolColumns = (locale: string): ColumnDef<SchoolEntity>[] => {
  const t = useTranslations('schools');

  return [
    {
      id: 'name',
      header: t('fields.name'),
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            {row.logo && (
              <img src={row.logo} alt={row.name} className="h-7 w-7 rounded object-cover" />
            )}
            <div>
              <span className="font-medium">{row.name}</span>
              {row.nameAr && (
                <p className="text-xs text-muted-foreground" dir="rtl">{row.nameAr}</p>
              )}
            </div>
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'type',
      header: t('fields.type'),
      accessor: (row) => row.type || '-',
      cell: (row) => row.type ? (
        <Badge variant={getTypeVariant(row.type)}>
          {t(`types.${row.type.toLowerCase()}`)}
        </Badge>
      ) : '-',
    },
    {
      id: 'contact',
      header: t('fields.contact'),
      accessor: (row) => row.email || row.phone || '-',
      cell: (row) => (
        <div className="flex flex-col gap-1 text-sm">
          {row.email && (
            <div className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{row.email}</span>
            </div>
          )}
          {row.phone && (
            <div className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{row.phone}</span>
            </div>
          )}
          {row.website && (
            <div className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="truncate max-w-[140px]">{row.website}</span>
            </div>
          )}
          {!row.email && !row.phone && !row.website && '-'}
        </div>
      ),
    },
    {
      id: 'currency',
      header: t('fields.currency'),
      accessor: (row) => row.currency,
      cell: (row) => (
        <span className="font-mono text-sm font-medium">{row.currency}</span>
      ),
    },
    {
      id: 'status',
      header: t('fields.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <Badge variant={getStatusVariant(row.status)}>
          {t(`status.${row.status.toLowerCase()}`)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <SchoolActions school={row} locale={locale} />,
    },
  ];
};
