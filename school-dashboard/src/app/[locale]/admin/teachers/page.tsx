import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TeacherList from '@/features/teachers/components/TeacherList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teachers');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default function TeacherListPage() {
  return <TeacherList basePath="/admin" />;
}
