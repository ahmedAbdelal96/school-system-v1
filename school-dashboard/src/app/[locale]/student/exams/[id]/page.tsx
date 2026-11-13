import { StudentExamDetailsClient } from '@/features/exams/components/StudentExamDetailsClient';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.student' });

  return {
    title: t('detailsTitle'),
  };
}

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function StudentExamDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <StudentExamDetailsClient id={id} />;
}
