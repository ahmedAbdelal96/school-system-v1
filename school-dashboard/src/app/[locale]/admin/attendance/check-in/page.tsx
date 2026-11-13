import { AttendanceBulkMarking } from '@/features/attendance/components/AttendanceBulkMarking/AttendanceBulkMarking';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <AttendanceBulkMarking role="admin" manualEntryHref={`/${locale}/admin/attendance/check-in/manual`} />;
}
