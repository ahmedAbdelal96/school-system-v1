'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import Badge from '@/components/ui/badge/Badge';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { ColumnDef } from '@/components/ui/data-table/types';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import type { HomeworkEntity } from '@/types/homework';

type WorkspaceRole = 'admin' | 'teacher';

interface HomeworkTableProps {
  data: HomeworkEntity[];
  isLoading: boolean;
  locale: string;
  role: WorkspaceRole;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  onDelete?: (id: string) => void;
}

type HomeworkLifecycleStatus = 'active' | 'overdue' | 'completed';

function resolveStatus(homework: HomeworkEntity): HomeworkLifecycleStatus {
  const submissionCount = Number((homework as any).submissionCount || homework._count?.submissions || 0);
  if (submissionCount > 0) return 'completed';
  if (new Date(homework.dueDate) < new Date()) return 'overdue';
  return 'active';
}

function resolveStatusVariant(status: HomeworkLifecycleStatus): 'success' | 'warning' | 'destructive' {
  if (status === 'completed') return 'success';
  if (status === 'overdue') return 'destructive';
  return 'warning';
}

export default function HomeworkTable({
  data,
  isLoading,
  locale,
  role,
  pagination,
  onPageChange,
  onPageSizeChange,
  onDelete,
}: HomeworkTableProps) {
  const t = useTranslations('homework');
  const router = useRouter();
  const dateLocale = locale === 'ar' ? ar : enUS;

  const columns: ColumnDef<HomeworkEntity>[] = [
    {
      id: 'title',
      header: t('fields.title'),
      cell: (row) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-text-primary">
            {locale === 'ar' && row.titleAr ? row.titleAr : row.title}
          </div>
          <div className="truncate text-xs text-text-secondary">{row.description}</div>
        </div>
      ),
    },
    {
      id: 'subject',
      header: t('fields.subject'),
      accessor: (row) => (locale === 'ar' ? (row as any).subjectNameAr || (row as any).subjectName || '-' : (row as any).subjectName || '-'),
    },
    {
      id: 'class',
      header: t('fields.class'),
      accessor: (row) => (locale === 'ar' ? (row as any).classNameAr || (row as any).className || '-' : (row as any).className || '-'),
    },
    {
      id: 'teacher',
      header: t('fields.teacher'),
      accessor: (row) => (locale === 'ar' ? (row as any).teacherNameAr || (row as any).teacherName || '-' : (row as any).teacherName || '-'),
      hideOnMobile: role !== 'admin',
    },
    {
      id: 'dueDate',
      header: t('fields.dueDate'),
      accessor: (row) => format(new Date(row.dueDate), 'PPP', { locale: dateLocale }),
      sortable: true,
    },
    {
      id: 'submissionCount',
      header: t('titles.submissions'),
      accessor: (row) => String(Number((row as any).submissionCount || row._count?.submissions || 0)),
    },
    {
      id: 'status',
      header: t('fields.status'),
      cell: (row) => {
        const status = resolveStatus(row);
        return (
          <Badge variant={resolveStatusVariant(status)}>
            {t(`workspace.status.${status}`)}
          </Badge>
        );
      },
    },
  ];

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={isLoading}
      getRowId={(row) => row.id}
      pagination={pagination}
      onPageChange={(page) => onPageChange?.(page)}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('messages.noHomework'),
        description: t('workspace.emptyDescription'),
      }}
      rowActions={
        role === 'teacher'
          ? (homework) => (
              <div className="flex items-center gap-2">
                <DataTableActionButton
                  label={t('actions.viewSubmissions')}
                  icon={<Eye className="h-4 w-4" />}
                  onClick={() => router.push(`/${locale}/teacher/homework/${homework.id}/submissions`)}
                />
                <DataTableActionButton
                  label={t('actions.edit')}
                  icon={<Pencil className="h-4 w-4" />}
                  onClick={() => router.push(`/${locale}/teacher/homework/${homework.id}/edit`)}
                />
                <DataTableActionButton
                  label={t('actions.delete')}
                  tone="danger"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => onDelete?.(homework.id)}
                />
              </div>
            )
          : undefined
      }
      onRowClick={
        role === 'teacher'
          ? (homework) => router.push(`/${locale}/teacher/homework/${homework.id}/submissions`)
          : undefined
      }
    />
  );
}

