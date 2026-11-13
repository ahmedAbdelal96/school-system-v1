'use client';

import { useTranslations } from 'next-intl';
import { UserEntity } from '@/types/users';
import Badge from '@/components/ui/badge/Badge';
import { Mail, Phone, UserCircle } from 'lucide-react';
import { UserActions } from './UserActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Active': return 'success' as const;
    case 'Inactive': return 'warning' as const;
    case 'Suspended': return 'warning' as const;
    case 'Deleted': return 'destructive' as const;
    case 'Locked': return 'destructive' as const;
    case 'Pending': return 'secondary' as const;
    default: return 'default' as const;
  }
};

export const useUserColumns = (locale: string): ColumnDef<UserEntity>[] => {
  const t = useTranslations('users');

  return [
    {
      id: 'user',
      header: t('fields.fullName'),
      accessor: (row) => row.fullName,
      cell: (row) => (
        <div className="flex items-center gap-3">
          {row.avatar ? (
            <img src={row.avatar} alt={row.fullName} className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <UserCircle className="h-8 w-8 text-muted-foreground" />
          )}
          <div>
            <p className="font-medium">{row.fullName}</p>
            {row.nameAr && <p className="text-xs text-muted-foreground" dir="rtl">{row.nameAr}</p>}
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'contact',
      header: t('fields.email'),
      accessor: (row) => row.email || '-',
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
          {!row.email && !row.phone && '-'}
        </div>
      ),
    },
    {
      id: 'role',
      header: t('fields.role'),
      accessor: (row) => row.role?.name || '-',
      cell: (row) => row.role ? (
        <Badge color="info">{row.role.name}</Badge>
      ) : '-',
    },
    {
      id: 'lastLogin',
      header: t('fields.lastLogin'),
      accessor: (row) => row.lastLogin || '',
      cell: (row) => row.lastLogin ? (
        <span className="text-sm text-muted-foreground">
          {format(new Date(row.lastLogin), 'MMM d, yyyy')}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">-</span>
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
      cell: (row) => <UserActions user={row} locale={locale} />,
    },
  ];
};
