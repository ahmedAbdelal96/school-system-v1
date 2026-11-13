import { StudentCurrentCardView } from '@/features/nfc/components';

interface PageProps {
  params: Promise<{
    studentId: string;
  }>;
}

export default async function Page({ params }: PageProps) {
  const { studentId } = await params;
  return <StudentCurrentCardView studentId={studentId} />;
}
