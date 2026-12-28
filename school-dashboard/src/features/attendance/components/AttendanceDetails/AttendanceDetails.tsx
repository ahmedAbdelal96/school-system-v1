'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useAttendance } from '@/lib/api/hooks/use-attendance';
import { AttendanceStatus, AttendanceEventType } from '@/types/attendance';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import { ArrowLeft, Clock, MapPin, Smartphone, User, Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface AttendanceDetailsProps {
  id: string;
  locale: string;
}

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

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <div className="text-muted-foreground mt-0.5 flex-shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
        <div className="mt-1 text-sm font-medium">{value}</div>
      </div>
    </div>
  );
}

export function AttendanceDetails({ id, locale }: AttendanceDetailsProps) {
  const t = useTranslations('attendance');
  const router = useRouter();
  const { data: record, isLoading, error } = useAttendance(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <p className="text-muted-foreground">{t('messages.notFound')}</p>
        <Button variant="outline" onClick={() => router.push(`/${locale}/admin/attendance`)}>
          {t('actions.backToList')}
        </Button>
      </div>
    );
  }

  const studentName = locale === 'ar'
    ? record.studentNameAr || record.studentName || t('fields.studentUnavailable')
    : record.studentName || record.studentNameAr || t('fields.studentUnavailable');
  const secondaryName = locale === 'ar' ? record.studentName : record.studentNameAr;
  const className = record.studentClass || record.student?.class?.name;
  const grade = record.student?.gradeLevel?.name;

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Back Button + Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/${locale}/admin/attendance`)}
          className="gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('actions.backToList')}
        </Button>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('details.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('details.id')}: <span className="font-mono text-xs">{record.id}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Badge variant={getStatusVariant(record.status)}>
            {t(`status.${record.status.toLowerCase()}`)}
          </Badge>
          {record.eventType && (
            <Badge variant={record.eventType === AttendanceEventType.CheckIn ? 'info' : 'default'}>
              {t(`eventType.${record.eventType.toLowerCase()}`)}
            </Badge>
          )}
        </div>
      </div>

      {/* Details Card */}
      <div className="rounded-lg border bg-card p-6 space-y-1">
        {/* Student */}
        <DetailRow
          icon={<User className="h-4 w-4" />}
          label={t('fields.student')}
          value={
            <div>
              <span>{studentName}</span>
              {secondaryName && secondaryName !== studentName && (
                <span className="text-muted-foreground text-xs ms-2">({secondaryName})</span>
              )}
              <p className="text-xs text-text-muted mt-0.5">
                {record.studentCode ? <>{t('fields.studentCode')}: <bdi>{record.studentCode}</bdi></> : t('fields.studentCodeUnavailable')}
              </p>
              {(grade || className) && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {[grade, className].filter(Boolean).join(' — ')}
                </p>
              )}
            </div>
          }
        />

        {/* Timestamp */}
        <DetailRow
          icon={<Clock className="h-4 w-4" />}
          label={t('fields.timestamp')}
          value={
            record.timestamp
              ? format(new Date(record.timestamp), 'EEEE, MMMM d yyyy — hh:mm a')
              : '-'
          }
        />

        {/* Location */}
        {(record.locationType || record.locationName) && (
          <DetailRow
            icon={<MapPin className="h-4 w-4" />}
            label={t('fields.location')}
            value={
              <div>
                {record.locationType && (
                  <span>{t(`locationType.${record.locationType.toLowerCase()}`)}</span>
                )}
                {record.locationName && (
                  <span className="text-muted-foreground text-sm ml-2">
                    — {record.locationName}
                  </span>
                )}
              </div>
            }
          />
        )}

        {/* Method */}
        {record.method && (
          <DetailRow
            icon={<Smartphone className="h-4 w-4" />}
            label={t('fields.method')}
            value={t(`method.${record.method.toLowerCase()}`)}
          />
        )}

        {/* Session ID */}
        {record.sessionId && (
          <DetailRow
            icon={<Calendar className="h-4 w-4" />}
            label={t('details.sessionId')}
            value={<span className="font-mono text-xs">{record.sessionId}</span>}
          />
        )}

        {/* Created At */}
        {record.createdAt && (
          <DetailRow
            icon={<Calendar className="h-4 w-4" />}
            label={t('details.createdAt')}
            value={format(new Date(record.createdAt), 'MMM d, yyyy — hh:mm a')}
          />
        )}
      </div>
    </div>
  );
}
