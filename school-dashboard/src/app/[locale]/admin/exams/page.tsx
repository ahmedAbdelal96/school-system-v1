import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ExamListClient } from '@/features/exams/components/ExamListClient';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('exams');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default async function ExamsPage() {
  const t = await getTranslations('exams');

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {t('page.heading')}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {t('page.description')}
          </p>
        </div>
      </div>

      <ExamListClient />
    </div>
  );
}
