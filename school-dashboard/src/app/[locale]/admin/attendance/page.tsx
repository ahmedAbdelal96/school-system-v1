import AttendanceList from '@/features/attendance/components/AttendanceList/AttendanceList';
import DataTransferBar from '@/features/data-transfer/DataTransferBar';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return (
    <div className='space-y-4'>
      <DataTransferBar exportType='attendance' />
      <AttendanceList locale={locale} />
    </div>
  );
}
