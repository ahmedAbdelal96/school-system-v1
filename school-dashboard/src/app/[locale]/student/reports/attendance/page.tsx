'use client';

import Alert from '@/components/ui/alert/Alert';
import AttendanceStudentSummaryReportPage from '@/features/attendance-reports/components/AttendanceStudentSummaryReportPage';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useTranslations } from 'next-intl';

function resolveStudentId(user: Record<string, unknown> | undefined): string | undefined {
  if (!user) return undefined;

  const direct = user.studentId;
  if (typeof direct === 'string' && direct.length > 0) return direct;

  const nestedStudent = user.student;
  if (
    nestedStudent &&
    typeof nestedStudent === 'object' &&
    typeof (nestedStudent as { id?: unknown }).id === 'string'
  ) {
    return (nestedStudent as { id: string }).id;
  }

  const profile = user.profile;
  if (
    profile &&
    typeof profile === 'object' &&
    typeof (profile as { studentId?: unknown }).studentId === 'string'
  ) {
    return (profile as { studentId: string }).studentId;
  }

  return undefined;
}

export default function Page() {
  const t = useTranslations('attendanceReports');
  const meQuery = useMe();

  if (meQuery.isLoading) {
    return (
      <div className='space-y-4'>
        <div className='h-8 w-72 animate-pulse rounded-xl bg-surface-tertiary' />
        <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className='h-28 animate-pulse rounded-2xl bg-surface-tertiary' />
          ))}
        </div>
      </div>
    );
  }

  const studentId = resolveStudentId((meQuery.data?.user as Record<string, unknown> | undefined) || undefined);

  if (meQuery.isError || !studentId) {
    return (
      <Alert
        variant='error'
        title={t('student.self.errorTitle')}
        message={t('student.self.errorMessage')}
      />
    );
  }

  return <AttendanceStudentSummaryReportPage studentId={studentId} viewer='student' />;
}
