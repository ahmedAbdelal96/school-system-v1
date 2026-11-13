import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditStudent from '@/features/students/components/EditStudent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('students');
  return {
    title: `${t('actions.edit')} | ${t('page.title')}`,
    description: 'Edit student details',
  };
}

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditStudent id={id} basePath="/admin" />;
}
