import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TeacherDetails from '@/features/teachers/components/TeacherDetails';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teachers');
  return {
    title: `${t('actions.view')} | ${t('page.title')}`,
    description: t('page.detailsTitle'),
  };
}

export default function TeacherDetailsPage() {
  return <TeacherDetails basePath="/admin" />;
}
