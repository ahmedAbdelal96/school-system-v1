'use client';

import { useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { TeacherSubjectWithRelations } from '@/types/teacher-subjects';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import Badge from '@/components/ui/badge/Badge';
import { Pencil, Trash2, User, RotateCcw } from 'lucide-react';
import { ColumnDef } from '@/components/ui/data-table/types';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

interface TeacherSubjectTableProps {
  data: TeacherSubjectWithRelations[];
  loading: boolean;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
}

export function TeacherSubjectTable({
  data,
  loading,
  total = 0,
  page = 1,
  limit = 10,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  onDelete,
  onRestore,
}: TeacherSubjectTableProps) {
  const t = useTranslations('teacherSubjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const columns = useMemo<ColumnDef<TeacherSubjectWithRelations>[]>(
    () => [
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
        id: 'qualification',
        header: t('table.qualification'),
        accessor: (row) => row.qualificationLevel,
        cell: (row, value) => value || '-',
      },
      {
        id: 'experience',
        header: t('table.experience'),
        accessor: (row) => row.yearsOfExperience,
        cell: (row, value) => value ? `${value} ${t('table.experience')}` : '-',
      },
      {
        id: 'status',
        header: t('table.status'),
        accessor: (row) => row.isActive,
        cell: (row, value) => {
          if (row.isDeleted) {
            return <Badge variant={getStatusBadgeVariant(toAppStatus('archived'))}>{t('status.deleted')}</Badge>;
          }
           return (
            <Badge variant={getStatusBadgeVariant(toAppStatus(value ? 'active' : 'inactive'))}>
              {value ? t('status.active') : t('status.inactive')}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: t('table.actions'),
        align: 'center',
        headerClassName: 'text-center',
        cell: (row) => {
             const isDeleted = row.isDeleted;
             return (
              <div className="flex items-center justify-center gap-2">
                <DataTableActionButton
                  label={t('actions.edit')}
                  icon={<Pencil className="h-4 w-4" />}
                  onClick={() => router.push(`/${locale}/admin/academics/teacher-subjects/${row.id}/edit`)}
                  disabled={isDeleted} 
                />
                
                {isDeleted ? (
                   <DataTableActionButton
                      label={t('actions.restore')}
                      tone="success"
                      icon={<RotateCcw className="h-4 w-4" />}
                      onClick={() => onRestore(row.id)}
                   />
                ) : (
                    <DataTableActionButton
                      label={t('actions.delete')}
                      tone="danger"
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => onDelete(row.id)}
                    />
                )}
              </div>
            );
        },
      },
    ],
    [t, locale, router, onDelete, onRestore]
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
