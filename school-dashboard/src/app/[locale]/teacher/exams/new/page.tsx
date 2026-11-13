import { ExamForm } from '@/features/exams/components/ExamForm';
import { getTranslations } from 'next-intl/server';
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'exams.teacher' });

  return {
    title: t('createTitle'),
  };
}

export default function CreateExamPage() {
  return <ExamForm mode="create" redirectPath="/teacher/exams" scope="teacher" />;
}
