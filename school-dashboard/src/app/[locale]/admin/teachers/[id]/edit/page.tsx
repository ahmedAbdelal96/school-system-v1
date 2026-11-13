import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditTeacher from '@/features/teachers/components/EditTeacher';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teachers');
  return {
    title: `${t('actions.edit')} | ${t('page.title')}`,
    description: 'Edit teacher details',
  };
}

export default function EditTeacherPage() {
  return <EditTeacher basePath="/admin" />;
}
