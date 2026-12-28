'use client';

import { useTranslations } from 'next-intl';
import { AttendanceEntity, AttendanceStatus, AttendanceEventType } from '@/types/attendance';
import Badge from '@/components/ui/badge/Badge';
import { MapPin, Clock, Smartphone } from 'lucide-react';
import { AttendanceActions } from './AttendanceActions';
import { ColumnDef } from '@/components/ui/data-table/types';
import { format } from 'date-fns';

function getStatusVariant(status: AttendanceStatus) {
  switch (status) {
    case AttendanceStatus.Present:
      return 'success';
    case AttendanceStatus.Absent:
      return 'error';
    case AttendanceStatus.Late:
      return 'warning';
    default:
      return 'default';
  }
}

function getEventTypeVariant(eventType?: AttendanceEventType) {
  if (eventType === AttendanceEventType.CheckIn) return 'info';
  if (eventType === AttendanceEventType.CheckOut) return 'default';
  return 'default';
}

export const useAttendanceColumns = (locale: string): ColumnDef<AttendanceEntity>[] => {
  const t = useTranslations('attendance');

  return [
    {
      id: 'student',
      header: t('fields.student'),
      accessor: (row) => locale === 'ar'
        ? row.studentNameAr || row.studentName || ''
        : row.studentName || row.studentNameAr || '',
      cell: (row) => {
        const name = locale === 'ar'
          ? row.studentNameAr || row.studentName || t('fields.studentUnavailable')
          : row.studentName || row.studentNameAr || t('fields.studentUnavailable');
        const secondaryName = locale === 'ar' ? row.studentName : row.studentNameAr;
        const className = row.studentClass || row.student?.class?.name;
        const grade = row.student?.gradeLevel?.name;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-sm">{name}</span>
            {secondaryName && secondaryName !== name && <span className="text-xs text-muted-foreground">{secondaryName}</span>}
            <span className="text-xs text-text-muted">
              {row.studentCode ? <>{t('fields.studentCode')}: <bdi>{row.studentCode}</bdi></> : t('fields.studentCodeUnavailable')}
            </span>
            {(className || grade) && (
              <span className="text-xs text-muted-foreground">
                {[grade, className].filter(Boolean).join(' — ')}
              </span>
            )}
          </div>
        );
      },
      sortable: true,
    },
    {
      id: 'status',
      header: t('fields.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <Badge variant={getStatusVariant(row.status)}>
          {t(`status.${row.status.toLowerCase()}`)}
        </Badge>
      ),
    },
    {
      id: 'eventType',
      header: t('fields.eventType'),
      accessor: (row) => row.eventType,
      cell: (row) =>
        row.eventType ? (
          <Badge variant={getEventTypeVariant(row.eventType)}>
            {t(`eventType.${row.eventType.toLowerCase()}`)}
          </Badge>
        ) : (
          '-'
        ),
    },
    {
      id: 'location',
      header: t('fields.location'),
      accessor: (row) => row.locationType,
      cell: (row) =>
        row.locationType ? (
          <div className="flex items-center gap-1.5 text-sm">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
            <div className="flex flex-col">
              <span>{t(`locationType.${row.locationType.toLowerCase()}`)}</span>
              {row.locationName && (
                <span className="text-xs text-muted-foreground">{row.locationName}</span>
              )}
            </div>
          </div>
        ) : (
          '-'
        ),
    },
    {
      id: 'method',
      header: t('fields.method'),
      accessor: (row) => row.method,
      cell: (row) =>
        row.method ? (
          <div className="flex items-center gap-1.5 text-sm">
            <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{t(`method.${row.method.toLowerCase()}`)}</span>
          </div>
        ) : (
          '-'
        ),
      hideOnMobile: true,
    },
    {
      id: 'timestamp',
      header: t('fields.timestamp'),
      accessor: (row) => row.timestamp,
      cell: (row) =>
        row.timestamp ? (
          <div className="flex items-center gap-1.5 text-sm">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="flex flex-col">
              <span>{format(new Date(row.timestamp), 'MMM d, yyyy')}</span>
              <span className="text-xs text-muted-foreground">
                {format(new Date(row.timestamp), 'hh:mm a')}
              </span>
            </div>
          </div>
        ) : (
          '-'
        ),
      sortable: true,
    },
    {
      id: 'actions',
      header: t('common.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: (row) => <AttendanceActions record={row} locale={locale} />,
    },
  ];
};
