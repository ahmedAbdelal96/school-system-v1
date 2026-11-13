'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useRoleList } from '@/lib/api/hooks/use-roles';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { useRoleColumns } from './columns';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import type { QueryRolesDto } from '@/types/roles';

interface RoleListProps {
  locale: string;
}

export default function RoleList({ locale }: RoleListProps) {
  const t = useTranslations('roles');
  const [filters, setFilters] = useState<QueryRolesDto>({ page: 1, limit: 10 });

  const { data, isLoading } = useRoleList(filters);
  const roles = data?.data ?? [];
  const meta = data?.meta;
  const columns = useRoleColumns(locale);

  const total = meta?.total ?? roles.length;
  const systemCount = roles.filter((r) => r.isSystem).length;
  const customCount = roles.filter((r) => !r.isSystem).length;
  const deletedCount = roles.filter((r) => r.isDeleted).length;

  const kpis = [
    { key: 'total', label: t('kpis.total'), value: total, tone: 'default' as const },
    { key: 'system', label: t('kpis.system'), value: systemCount, tone: 'info' as const },
    { key: 'custom', label: t('kpis.custom'), value: customCount, tone: 'success' as const },
    { key: 'deleted', label: t('kpis.deleted'), value: deletedCount, tone: 'error' as const },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('navigation.allRoles')}</h1>
          <p className="text-muted-foreground">{t('navigation.roles')}</p>
        </div>
        <Link href={`/${locale}/super-admin/roles/new`}>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            {t('navigation.createRole')}
          </Button>
        </Link>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <DataTable
        data={roles}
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
