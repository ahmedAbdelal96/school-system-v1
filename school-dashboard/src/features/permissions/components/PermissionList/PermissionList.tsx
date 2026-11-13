'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { usePermissionList } from '@/lib/api/hooks/use-permissions';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { usePermissionColumns } from './columns';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import type { QueryPermissionsDto } from '@/types/permissions';

interface PermissionListProps {
  locale: string;
}

export default function PermissionList({ locale }: PermissionListProps) {
  const t = useTranslations('permissions');
  const [filters, setFilters] = useState<QueryPermissionsDto>({ page: 1, limit: 10 });

  const { data, isLoading } = usePermissionList(filters);
  const permissions = data?.data ?? [];
  const meta = data?.meta;
  const columns = usePermissionColumns(locale);

  const total = meta?.total ?? permissions.length;

  const kpis = [
    { key: 'total', label: t('kpis.total'), value: total, tone: 'default' as const },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('navigation.allPermissions')}</h1>
          <p className="text-muted-foreground">{t('navigation.permissions')}</p>
        </div>
        <Link href={`/${locale}/super-admin/permissions/new`}>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            {t('navigation.createPermission')}
          </Button>
        </Link>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <DataTable
        data={permissions}
        columns={columns}
        loading={isLoading}
        pagination={{
          page: meta?.page || 1,
          limit: meta?.limit || 10,
          total: meta?.total || 0,
          totalPages: meta?.totalPages || 1,
        }}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
        getRowId={(row) => row.id}
      />
    </div>
  );
}
