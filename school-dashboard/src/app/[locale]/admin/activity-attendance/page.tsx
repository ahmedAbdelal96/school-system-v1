import ActivityAttendanceList from '@/features/activity-attendance/components/ActivityAttendanceList/ActivityAttendanceList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <ActivityAttendanceList locale={locale} />;
}
