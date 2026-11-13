import { StudentCardHistoryView } from '@/features/nfc/components';

interface PageProps {
  params: Promise<{
    studentId: string;
  }>;
}

export default async function Page({ params }: PageProps) {
  const { studentId } = await params;
  return <StudentCardHistoryView studentId={studentId} />;
}
