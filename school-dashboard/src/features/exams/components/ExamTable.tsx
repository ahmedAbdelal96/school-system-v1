'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import Badge from '@/components/ui/badge/Badge';
import { Eye, Pencil, Trash2, Calendar, Clock, BarChart2 } from 'lucide-react';
import { ExamEntity, ExamType } from '@/types/exam';
import { useDeleteExam } from '@/lib/api/hooks/use-exams';

interface ExamTableProps {
  data: ExamEntity[];
  loading?: boolean;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  basePath?: string; // '/admin/exams', '/teacher/exams', etc.
  isAdmin?: boolean;
  allowEdit?: boolean;
  allowDelete?: boolean;
}

export function ExamTable({
  data,
  loading,
  pagination,
  onPageChange,
  onPageSizeChange,
  basePath = '/admin/exams',
  isAdmin = false,
  allowEdit,
  allowDelete,
}: ExamTableProps) {
  const t = useTranslations('exams');
  const router = useRouter();
  const deleteMutation = useDeleteExam();

  const getBadgeColor = (type: ExamType): "primary" | "success" | "error" | "warning" | "info" | "light" | "dark" => {
    switch (type) {
        case ExamType.MID_TERM: return 'warning';
        case ExamType.FINAL: return 'error';
        case ExamType.QUIZ: return 'success';
        case ExamType.CHECK_TEST: return 'info';
        default: return 'light';
    }
  };

  // Define table columns
  const columns = useMemo(
    () => [
       {
        id: 'name',
        header: t('table.name'),
        cell: (row: ExamEntity) => {
          
          return (
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-surface-tertiary p-2 text-text-brand">
                <BarChart2 className="h-4 w-4" />
              </div>
              <div>
                <div className="font-medium text-text-primary">{row.name}</div>
                {row.nameAr && <div className="text-sm text-text-muted">{row.nameAr}</div>}
              </div>
            </div>
          );
        },
      },
      {
        id: 'type',
        header: t('table.type'),
        cell: (row: ExamEntity) => {
           return (
            <Badge variant="light" color={getBadgeColor(row.examType)}>
              {row.examType}
            </Badge>
           )
        }
      },
      {
        id: 'class',
        header: t('table.class'),
        cell: (row: ExamEntity) => (
          <div>
            <div className="font-medium">{row.className || row.classId}</div>
            <div className="text-xs text-muted-foreground">{row.subjectName || row.subjectId}</div>
          </div>
        ),
      },
      {
        id: 'examDate',
        header: t('table.date'),
        cell: (row: ExamEntity) => (
          <div className="flex flex-col gap-1 text-sm">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              <span>{new Date(row.examDate).toLocaleDateString()}</span>
            </div>
             <div className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="w-3.5 h-3.5" />
              <span>{row.startTime.slice(0, 5)} - {row.endTime.slice(0, 5)}</span>
            </div>
          </div>
        ),
      },
      {
        id: 'totalMarks',
        header: t('table.marks'),
        cell: (row: ExamEntity) => (
          <div className="text-sm">
            <span className="font-medium">{row.totalMarks}</span>
            <span className="text-muted-foreground mx-1">/</span>
            <span className="text-success-600">Pass: {row.passingMarks}</span>
          </div>
        ),
      },
    ],
    [t]
  );

  // Define row actions
  const renderRowActions = (row: ExamEntity) => {
    return (
      <div className="flex gap-2">
         <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye className="w-4 h-4" />}
            onClick={() => router.push(`${basePath}/${row.id}`)}
         />
         <DataTableActionButton
            label={t('actions.results')}
            icon={<BarChart2 className="w-4 h-4" />}
            onClick={() => router.push(`${basePath}/${row.id}/results`)}
         />
         
         {(allowEdit ?? isAdmin) && (
            <DataTableActionButton
              label={t('actions.edit')}
              icon={<Pencil className="w-4 h-4" />}
              onClick={() => router.push(`${basePath}/${row.id}/edit`)}
            />
         )}
         {(allowDelete ?? isAdmin) && (
            <>
               <DataTableActionButton
                label={t('actions.delete')}
                tone="danger"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={async () => {
                  if (confirm(t('delete.confirm'))) {
                    await deleteMutation.mutateAsync(row.id);
                  }
                }}
              />
            </>
         )}
      </div>
    );
  };

  return (
    <DataTable
      data={data}
      columns={columns}
      getRowId={(row) => row.id}
      loading={loading}
        emptyState={{
        title: t('table.empty'),
        description: t('table.emptyDescription'),
        action: (allowEdit ?? isAdmin) ? {
          label: t('actions.addNew'),
          onClick: () => router.push(`${basePath}/new`),
        } : undefined,
      }}
      pagination={pagination}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      rowActions={renderRowActions}
    />
  );
}
