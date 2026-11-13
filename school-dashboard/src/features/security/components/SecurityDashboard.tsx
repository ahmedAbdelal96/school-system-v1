'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Button from '@/components/ui/button/Button';
import Badge from '@/components/ui/badge';
import { useLockedUsers, useSecurityFailedLogins, useSecurityOverview, useUnlockUser } from '@/lib/api/hooks/use-security';
import type { LockedUserEntity, QueryLockedUsersDto, QuerySecurityFailedLoginsDto, SecurityFailedLoginEntity } from '@/types/security';

interface SecurityDashboardProps {
  locale: string;
}

export default function SecurityDashboard({ locale }: SecurityDashboardProps) {
  const t = useTranslations('security');
  const [failedFilters, setFailedFilters] = useState<QuerySecurityFailedLoginsDto>({ page: 1, limit: 10 });
  const [lockedFilters, setLockedFilters] = useState<QueryLockedUsersDto>({ page: 1, limit: 10 });

  const overviewQuery = useSecurityOverview();
  const failedLoginsQuery = useSecurityFailedLogins(failedFilters);
  const lockedUsersQuery = useLockedUsers(lockedFilters);
  const unlockUserMutation = useUnlockUser();

  const failedColumns = useMemo<ColumnDef<SecurityFailedLoginEntity>[]>(
    () => [
      {
        id: 'attemptedAt',
        header: t('failedLogins.table.attemptedAt'),
        accessor: (row) => row.attemptedAt,
        cell: (row) => {
          if (!row.attemptedAt) return '-';
          return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(row.attemptedAt));
        },
      },
      {
        id: 'email',
        header: t('failedLogins.table.email'),
        accessor: (row) => row.email || '-',
      },
      {
        id: 'ipAddress',
        header: t('failedLogins.table.ipAddress'),
        accessor: (row) => row.ipAddress || '-',
        cell: (row) => <span className="font-mono text-xs text-text-secondary">{row.ipAddress || '-'}</span>,
      },
      {
        id: 'failureReason',
        header: t('failedLogins.table.reason'),
        accessor: (row) => row.failureReason || '-',
      },
    ],
    [locale, t],
  );

  const lockedColumns = useMemo<ColumnDef<LockedUserEntity>[]>(
    () => [
      {
        id: 'fullName',
        header: t('lockedUsers.table.user'),
        accessor: (row) => row.fullName,
        cell: (row) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-text-primary">{row.fullName}</p>
            <p className="truncate text-xs text-text-secondary">{row.email || '-'}</p>
          </div>
        ),
      },
      {
        id: 'failedAttempts',
        header: t('lockedUsers.table.failedAttempts'),
        accessor: (row) => row.failedAttempts,
      },
      {
        id: 'lastLogin',
        header: t('lockedUsers.table.lastLogin'),
        accessor: (row) => row.lastLogin || '-',
        cell: (row) => {
          if (!row.lastLogin) return '-';
          return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(row.lastLogin));
        },
      },
      {
        id: 'status',
        header: t('lockedUsers.table.status'),
        accessor: () => 'Locked',
        cell: () => (
          <Badge color="error" size="sm">
            {t('lockedUsers.locked')}
          </Badge>
        ),
      },
    ],
    [locale, t],
  );

  const kpis = [
    {
      key: 'failed24',
      label: t('kpis.failedLogins24h'),
      value: overviewQuery.data?.failedLoginsLast24Hours ?? 0,
      tone: 'error' as const,
    },
    {
      key: 'failedHour',
      label: t('kpis.failedLogins1h'),
      value: overviewQuery.data?.failedLoginsLastHour ?? 0,
      tone: 'warning' as const,
    },
    {
      key: 'locked',
      label: t('kpis.lockedUsers'),
      value: overviewQuery.data?.lockedUsersCount ?? 0,
      tone: 'default' as const,
    },
    {
      key: 'twoFactor',
      label: t('kpis.twoFactorUsers'),
      value: overviewQuery.data?.twoFactorEnabledUsersCount ?? 0,
      tone: 'success' as const,
    },
    {
      key: 'sessions',
      label: t('kpis.activeSessions'),
      value: overviewQuery.data?.activeSessionsCount ?? 0,
      tone: 'info' as const,
    },
    {
      key: 'ips',
      label: t('kpis.uniqueIps24h'),
      value: overviewQuery.data?.uniqueFailedIpsLast24Hours ?? 0,
      tone: 'info' as const,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-text-secondary">{t('description')}</p>
      </div>

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      <section className="space-y-4 rounded-xl border border-border-light bg-surface-primary p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-text-primary">{t('failedLogins.title')}</h2>
          <div className="w-full sm:w-80">
            <Input
              value={failedFilters.search || ''}
              onChange={(event) =>
                setFailedFilters((prev) => ({
                  ...prev,
                  page: 1,
                  search: event.target.value || undefined,
                }))
              }
              placeholder={t('failedLogins.searchPlaceholder')}
            />
          </div>
        </div>

        <DataTable
          data={failedLoginsQuery.data?.data ?? []}
          columns={failedColumns}
          loading={failedLoginsQuery.isLoading}
          error={failedLoginsQuery.error as Error}
          emptyState={{
            title: t('failedLogins.emptyTitle'),
            description: t('failedLogins.emptyDescription'),
          }}
          pagination={{
            page: failedLoginsQuery.data?.page || 1,
            limit: failedLoginsQuery.data?.limit || 10,
            total: failedLoginsQuery.data?.totalItems || 0,
            totalPages: failedLoginsQuery.data?.totalPages || 1,
          }}
          onPageChange={(page) => setFailedFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(limit) => setFailedFilters((prev) => ({ ...prev, limit, page: 1 }))}
          getRowId={(row) => String(row.id)}
        />
      </section>

      <section className="space-y-4 rounded-xl border border-border-light bg-surface-primary p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-text-primary">{t('lockedUsers.title')}</h2>
          <div className="w-full sm:w-80">
            <Input
              value={lockedFilters.search || ''}
              onChange={(event) =>
                setLockedFilters((prev) => ({
                  ...prev,
                  page: 1,
                  search: event.target.value || undefined,
                }))
              }
              placeholder={t('lockedUsers.searchPlaceholder')}
            />
          </div>
        </div>

        <DataTable
          data={lockedUsersQuery.data?.data ?? []}
          columns={lockedColumns}
          loading={lockedUsersQuery.isLoading}
          error={lockedUsersQuery.error as Error}
          emptyState={{
            title: t('lockedUsers.emptyTitle'),
            description: t('lockedUsers.emptyDescription'),
          }}
          pagination={{
            page: lockedUsersQuery.data?.page || 1,
            limit: lockedUsersQuery.data?.limit || 10,
            total: lockedUsersQuery.data?.totalItems || 0,
            totalPages: lockedUsersQuery.data?.totalPages || 1,
          }}
          onPageChange={(page) => setLockedFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(limit) => setLockedFilters((prev) => ({ ...prev, limit, page: 1 }))}
          getRowId={(row) => row.id}
          rowActions={(row) => (
            <Button
              size="sm"
              variant="outline"
              disabled={unlockUserMutation.isPending}
              onClick={() => unlockUserMutation.mutate(row.id)}
            >
              {t('lockedUsers.actions.unlock')}
            </Button>
          )}
        />
      </section>
    </div>
  );
}
