import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTranslations } from 'next-intl';
import { ChildOverview } from '@/types/parents';
import { User, Mail, Phone, GraduationCap, BadgeInfo, BookMarked, ClipboardList, CalendarDays } from 'lucide-react';

interface StudentInfoCardProps {
  student: ChildOverview;
}

export function StudentInfoCard({ student }: StudentInfoCardProps) {
  const t = useTranslations('parents');

  const contactItems = [
    student.studentEmail
      ? {
          icon: <Mail className="h-4 w-4" />,
          label: t('email'),
          value: student.studentEmail,
        }
      : null,
    student.studentPhone
      ? {
          icon: <Phone className="h-4 w-4" />,
          label: t('phone'),
          value: student.studentPhone,
        }
      : null,
  ].filter(Boolean) as Array<{ icon: React.ReactNode; label: string; value: string }>;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <User className="h-5 w-5 text-primary" />
          {t('studentInformation')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <InfoItem
          icon={<BadgeInfo className="h-4 w-4" />}
          label={t('studentId')}
          value={student.studentId}
        />
        <InfoItem
          icon={<GraduationCap className="h-4 w-4" />}
          label={t('class')}
          value={student.className || student.classNameAr || '—'}
        />
        <InfoItem
          icon={<BookMarked className="h-4 w-4" />}
          label={t('gradeLevel')}
          value={student.gradeLevelName || student.gradeLevelNameAr || '—'}
        />
        <InfoItem
          icon={<ClipboardList className="h-4 w-4" />}
          label={t('relationship')}
          value={
            student.relationship
              ? (() => {
                  const key = student.relationship.toLowerCase() as 'father' | 'mother' | 'guardian';
                  try {
                    return t(key);
                  } catch {
                    return student.relationship;
                  }
                })()
              : '—'
          }
        />
        <InfoItem
          icon={<CalendarDays className="h-4 w-4" />}
          label={t('status')}
          value={student.status}
        />

        <div className="rounded-xl border border-border-light bg-surface-secondary/40 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">
            {t('studentContact')}
          </p>

          {contactItems.length > 0 ? (
            <div className="mt-3 space-y-3">
              {contactItems.map((item) => (
                <InfoItem key={item.label} icon={item.icon} label={item.label} value={item.value} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-text-secondary">{t('noContactInfo')}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <StatItem label={t('attendanceRate')} value={`${student.attendanceRate}%`} />
          <StatItem
            label={t('averageGrade')}
            value={student.averageGrade != null ? `${student.averageGrade}%` : '—'}
          />
          <StatItem label={t('pendingHomework')} value={student.pendingHomework.toString()} />
          <StatItem label={t('upcomingExams')} value={student.upcomingExams.toString()} />
        </div>
      </CardContent>
    </Card>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-surface-secondary/60 px-3 py-2">
      <div className="mt-0.5 text-text-muted">{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">{label}</p>
        <p className="truncate text-sm font-medium text-text-primary">{value}</p>
      </div>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border-light bg-surface-secondary/40 px-3 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 text-sm font-semibold text-text-primary">{value}</p>
    </div>
  );
}
