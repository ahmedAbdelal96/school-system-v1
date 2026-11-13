import { AttendanceCheckInForm } from '@/features/attendance/components/AttendanceCheckInForm/AttendanceCheckInForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function ManualAttendancePage({ params }: PageProps) {
  const { locale } = await params;
  return <AttendanceCheckInForm locale={locale} />;
}
