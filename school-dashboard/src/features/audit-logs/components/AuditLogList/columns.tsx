'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Badge from '@/components/ui/badge';
import type { AuditLogEntity } from '@/types/audit-logs';

const ACTION_COLORS: Record<string, 'success' | 'info' | 'warning' | 'error' | 'light'> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'error',
  READ: 'light',
  LOGIN: 'success',
  LOGOUT: 'warning',
  EXPORT: 'warning',
  IMPORT: 'info',
};

export function useAuditLogColumns(locale: string): ColumnDef<AuditLogEntity>[] {
  const t = useTranslations('auditLogs');

  return useMemo(
    () => [
      {
        id: 'timestamp',
        header: t('table.timestamp'),
        accessor: (row) => row.timestamp,
        cell: (row) => {
          const date = row.timestamp ? new Date(row.timestamp) : null;
          if (!date || Number.isNaN(date.getTime())) return '-';
          return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(date);
        },
      },
      {
        id: 'action',
        header: t('table.action'),
        accessor: (row) => row.action,
        cell: (row) => (
          <Badge
            size="sm"
            color={ACTION_COLORS[row.action] || 'light'}
            className="font-semibold tracking-wide"
          >
            {row.action}
          </Badge>
        ),
      },
      {
        id: 'entity',
        header: t('table.entity'),
        accessor: (row) => row.entity,
      },
      {
        id: 'user',
        header: t('table.user'),
        accessor: (row) => row.user?.fullName || row.user?.email || '-',
        cell: (row) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-text-primary">{row.user?.fullName || '-'}</p>
            {row.user?.email ? (
              <p className="truncate text-xs text-text-secondary">{row.user.email}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'entityId',
        header: t('table.entityId'),
        accessor: (row) => row.entityId || '-',
        cell: (row) => (
          <span className="inline-block max-w-[220px] truncate font-mono text-xs text-text-secondary">
            {row.entityId || '-'}
          </span>
        ),
      },
      {
        id: 'ipAddress',
        header: t('table.ipAddress'),
        accessor: (row) => row.ipAddress || '-',
        cell: (row) => (
          <span className="font-mono text-xs text-text-secondary">{row.ipAddress || '-'}</span>
        ),
      },
    ],
    [locale, t],
  );
}
