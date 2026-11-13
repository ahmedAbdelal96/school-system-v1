import { AttendanceDetails } from '@/features/attendance/components/AttendanceDetails/AttendanceDetails';

interface PageProps {
  params: Promise<{ locale: string; id: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale, id } = await params;
  return <AttendanceDetails id={id} locale={locale} />;
}
