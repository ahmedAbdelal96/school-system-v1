'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { format } from 'date-fns';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { ColumnDef } from '@/components/ui/data-table/types';
import Badge from '@/components/ui/badge/Badge';
import type { GradeEntity } from '@/types/grades';

interface GradeRecordsTableProps {
  data: GradeEntity[];
  loading: boolean;
  locale: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
}

function resolveStudentName(grade: GradeEntity, locale: string): string {
  const fromFlat = locale === 'ar' ? grade.studentNameAr || grade.studentName : grade.studentName;
  const fromRelation =
    locale === 'ar'
      ? grade.students?.users?.nameAr || grade.students?.users?.fullName
      : grade.students?.users?.fullName;
  return fromFlat || fromRelation || '-';
}

function resolveSubjectName(grade: GradeEntity, locale: string): string {
  const fromFlat = locale === 'ar' ? grade.subjectNameAr || grade.subjectName : grade.subjectName;
  const fromRelation = locale === 'ar' ? grade.subjects?.nameAr || grade.subjects?.name : grade.subjects?.name;
  return fromFlat || fromRelation || '-';
}

function resolveClassName(grade: GradeEntity, locale: string): string {
  const fromFlat = locale === 'ar' ? grade.classNameAr || grade.className : grade.className;
  const fromRelation = locale === 'ar' ? grade.classes?.nameAr || grade.classes?.name : grade.classes?.name;
  return fromFlat || fromRelation || '-';
}

export default function GradeRecordsTable({
  data,
  loading,
  locale,
  pagination,
  onPageChange,
  onPageSizeChange,
}: GradeRecordsTableProps) {
  const t = useTranslations('grades');
  const tPrinting = useTranslations('printing');

  const columns: ColumnDef<GradeEntity>[] = [
    {
      id: 'student',
      header: t('fields.student'),
      accessor: (row) => resolveStudentName(row, locale),
      cell: (row) => (
        <div>
          <span>{resolveStudentName(row, locale)}</span>
          {row.studentCode && <div className="text-xs text-text-muted"><bdi>{row.studentCode}</bdi></div>}
        </div>
      ),
      sortable: true,
    },
    {
      id: 'subject',
      header: t('fields.subject'),
      accessor: (row) => resolveSubjectName(row, locale),
    },
    {
      id: 'class',
      header: t('fields.class'),
      accessor: (row) => resolveClassName(row, locale),
    },
    {
      id: 'gradeType',
      header: t('fields.gradeType'),
      accessor: (row) => (locale === 'ar' ? row.gradeTypeAr || row.gradeType : row.gradeType),
    },
    {
      id: 'score',
      header: t('fields.score'),
      accessor: (row) => `${row.score}/${row.maxScore}`,
      sortable: true,
    },
    {
      id: 'status',
      header: t('fields.status'),
      cell: (row) => {
        const status = row.status || 'draft';
        const variant =
          status === 'published'
            ? 'success'
            : status === 'approved'
              ? 'info'
              : status === 'rejected'
                ? 'destructive'
                : 'warning';
        return <Badge variant={variant}>{t(`workspace.status.${status}`)}</Badge>;
      },
    },
    {
      id: 'locked',
      header: t('workspace.locked'),
      cell: (row) => (
        <Badge variant={row.isLocked ? 'warning' : 'light'}>
          {row.isLocked ? t('workspace.yes') : t('workspace.no')}
        </Badge>
      ),
    },
    {
      id: 'createdAt',
      header: t('workspace.createdAt'),
      accessor: (row) => format(new Date(row.createdAt), 'yyyy-MM-dd'),
      hideOnMobile: true,
    },
  ];

  return (
    <DataTable
      printTitle={tPrinting('docs.gradeRecords')}
      printDocumentType='grade-records'
      data={data}
      columns={columns}
      loading={loading}
      getRowId={(row) => row.id}
      pagination={pagination}
      onPageChange={(page) => onPageChange?.(page)}
      onPageSizeChange={onPageSizeChange}
      emptyState={{
        title: t('messages.noGradesFound'),
        description: t('workspace.emptyDescription'),
      }}
    />
  );
}

