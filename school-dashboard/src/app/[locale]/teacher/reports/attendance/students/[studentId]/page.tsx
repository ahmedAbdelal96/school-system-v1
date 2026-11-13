import AttendanceStudentSummaryReportPage from '@/features/attendance-reports/components/AttendanceStudentSummaryReportPage';

interface PageProps {
  params: Promise<{
    studentId: string;
  }>;
}

export default async function Page({ params }: PageProps) {
  const { studentId } = await params;
  return <AttendanceStudentSummaryReportPage studentId={studentId} viewer='teacher' />;
}
