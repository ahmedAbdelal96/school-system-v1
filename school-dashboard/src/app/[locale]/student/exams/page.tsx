import { StudentExamListClient } from '@/features/exams/components/StudentExamListClient';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.student' });

  return {
    title: t('title'),
    description: t('subtitle'),
  };
}

export default function StudentExamsPage() {
  return <StudentExamListClient />;
}
