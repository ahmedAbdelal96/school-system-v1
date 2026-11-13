import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import StudentDetails from '@/features/students/components/StudentDetails';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('students');
  return {
    title: `${t('actions.view')} | ${t('page.title')}`,
    description: 'View student profile',
  };
}

export default function StudentDetailsPage() {
  return <StudentDetails basePath="/admin" />;
}
