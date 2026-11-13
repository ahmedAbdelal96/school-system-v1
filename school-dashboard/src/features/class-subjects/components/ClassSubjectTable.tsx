'use client';

import { useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ClassSubjectWithRelations } from '@/types/class-subjects';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, User } from 'lucide-react';
import { ColumnDef } from '@/components/ui/data-table/types';

interface ClassSubjectTableProps {
  data: ClassSubjectWithRelations[];
  loading: boolean;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
}

export function ClassSubjectTable({
  data,
  loading,
  total = 0,
  page = 1,
  limit = 10,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  onDelete,
}: ClassSubjectTableProps) {
  const t = useTranslations('classSubjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const columns = useMemo<ColumnDef<ClassSubjectWithRelations>[]>(
    () => [
      {
        id: 'className',
        header: t('table.className'),
        accessor: (row) => row.classes?.name,
        cell: (row, value) => (
          <Badge variant="outline" className="font-medium bg-surface-primary text-text-primary">
             {value}
          </Badge>
        ),
      },
      {
        id: 'subjectName',
        header: t('table.subjectName'),
        accessor: (row) => row.subjects?.name,
        cell: (row, value) => (
          <div className="flex flex-col">
            <span className="font-medium text-text-primary">{value}</span>
            <span className="text-xs text-text-secondary">{row.subjects?.code}</span>
          </div>
        ),
      },
      {
        id: 'teacherName',
        header: t('table.teacherName'),
        accessor: (row) => row.users?.fullName,
        cell: (row, value) => (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700">
              <User className="w-4 h-4" />
            </div>
            <span className="text-text-primary font-medium">{value || 'Unknown'}</span>
          </div>
        ),
      },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: (row) => (
          <div className="flex items-center justify-center gap-2">
            <DataTableActionButton
              label={t('actions.edit')}
              icon={<Pencil className="h-4 w-4" />}
              onClick={() => router.push(`/${locale}/admin/academics/class-subjects/${row.id}/edit`)}
            />
            
            <DataTableActionButton
              label={t('actions.delete')}
              tone="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => onDelete(row.id)}
            />
          </div>
        ),
      },
    ],
    [t, locale, router, onDelete]
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={{
        page,
        limit,
        total,
        totalPages,
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
