'use client';

import { useTranslations } from 'next-intl';
import { ActivityAttendanceEntity, AttendanceStatus } from '@/types/activities';
import Badge from '@/components/ui/badge/Badge';
import { Calendar, BookOpen } from 'lucide-react';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { Eye } from 'lucide-react';

function getStatusVariant(status: AttendanceStatus) {
  switch (status) {
    case AttendanceStatus.Present:
      return 'success';
    case AttendanceStatus.Absent:
      return 'destructive';
    case AttendanceStatus.Late:
      return 'warning';
    default:
      return 'default';
  }
}

function RowActions({ row, locale }: { row: ActivityAttendanceEntity; locale: string }) {
  const router = useRouter();
  const t = useTranslations('activities');
  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('actions.viewDetails')}
        icon={<Eye className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/activities/${row.activityId}`)}
      />
    </div>
  );
}

export const useActivityAttendanceColumns = (locale: string): ColumnDef<ActivityAttendanceEntity>[] => {
  const t = useTranslations('activities');

  return [
    {
      id: 'student',
      header: t('attendanceList.student'),
      accessor: (row) => row.studentName || row.student?.user?.fullName || '-',
      cell: (row) => {
        const fullName = row.studentName || row.student?.user?.fullName;
        const nameAr = row.studentNameAr || row.student?.user?.nameAr;
        const name = locale === 'ar' ? nameAr || fullName || '—' : fullName || nameAr || '—';
        const className = row.studentClass || row.student?.class?.name;
        const grade = row.student?.gradeLevel?.name;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-sm">{name}</span>
            {row.studentCode && <span className="text-xs text-muted-foreground"><bdi>{row.studentCode}</bdi></span>}
            {(className || grade) && (
              <span className="text-xs text-muted-foreground">
                {[grade, className].filter(Boolean).join(' - ')}
              </span>
            )}
          </div>
        );
      },
      sortable: true,
    },
    {
      id: 'activity',
      header: t('attendanceList.activity'),
      accessor: (row) => row.activityName || row.activityId,
      cell: (row) => (
        <div className="flex items-center gap-1.5 text-sm">
          <BookOpen className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
          <div className="flex flex-col">
            <span className="font-medium">{row.activityName || '-'}</span>
            {row.activityCategory && (
              <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded w-fit mt-0.5">
                {row.activityCategory}
              </span>
            )}
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      id: 'date',
      header: t('attendanceList.date'),
      accessor: (row) => row.date,
      cell: (row) =>
        row.date ? (
          <div className="flex items-center gap-1.5 text-sm">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{format(new Date(row.date), 'MMM d, yyyy')}</span>
          </div>
        ) : (
          '-'
        ),
      sortable: true,
    },
    {
      id: 'status',
      header: t('attendanceList.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <Badge variant={getStatusVariant(row.status)}>
          {t(`attendance.${row.status.toLowerCase()}`)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <RowActions row={row} locale={locale} />,
    },
  ];
};

