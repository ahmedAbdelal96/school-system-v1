import AttendanceClassSummaryReportPage from '@/features/attendance-reports/components/AttendanceClassSummaryReportPage';

export default async function Page({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;

  return <AttendanceClassSummaryReportPage classId={classId} />;
}
