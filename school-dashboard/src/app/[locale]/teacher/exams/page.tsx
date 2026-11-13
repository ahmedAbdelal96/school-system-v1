import { TeacherExamListClient } from '@/features/exams/components/TeacherExamListClient';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.teacher' });

  return {
    title: t('title'),
    description: t('subtitle'),
  };
}

export default function TeacherExamsPage() {
  return <TeacherExamListClient />;
}
