import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ExamForm } from '@/features/exams/components/ExamForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('exams');
  return {
    title: t('form.create.title'),
  };
}

export default function CreateExamPage() {
  return (
    <div className="container mx-auto py-6 max-w-3xl">
      <ExamForm mode="create" />
    </div>
  );
}
