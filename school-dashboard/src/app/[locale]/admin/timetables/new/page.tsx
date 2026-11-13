import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TimetableForm } from '@/features/timetables/components/TimetableForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('timetables');
  return {
    title: t('page.newTimetable'),
    description: t('page.description'),
  };
}

export default async function NewTimetablePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations('timetables');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-text-primary">
          {t('page.newTimetable')}
        </h1>
        <p className="text-sm text-text-secondary">
          {t('page.description')}
        </p>
      </div>

      <TimetableForm mode="create" basePath={`/${locale}/admin/timetables`} />
    </div>
  );
}
