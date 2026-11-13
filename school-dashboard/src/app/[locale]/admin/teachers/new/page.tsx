import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CreateTeacher from '@/features/teachers/components/CreateTeacher';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teachers');
  return {
    title: `${t('actions.addNew')} | ${t('page.title')}`,
    description: t('form.createDescription'),
  };
}

export default function CreateTeacherPage() {
  return <CreateTeacher basePath="/admin" />;
}
