import AttendanceList from '@/features/attendance/components/AttendanceList/AttendanceList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <AttendanceList locale={locale} />;
}
