import { ExamResultsClient } from '@/features/exams/components/ExamResultsClient';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.teacher' });

  return {
    title: t('resultsTitle'),
  };
}

interface PageProps {
  params: Promise<{
    id: string;
    locale: string;
  }>;
}

export default async function TeacherExamResultsPage({ params }: PageProps) {
  const { id } = await params;
  return <ExamResultsClient examId={id} scope="teacher" />;
}
