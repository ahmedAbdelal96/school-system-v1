import { ExamResultsClient } from '@/features/exams/components/ExamResultsClient';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

interface PageProps {
  params: Promise<{
    id: string;
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.results' });
  return {
    title: t('title'),
  };
}

export default async function ExamResultsPage({ params }: PageProps) {
  const { id } = await params;
  return <ExamResultsClient examId={id} />;
}
