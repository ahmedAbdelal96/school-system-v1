import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ClassTimetable } from '@/features/timetables/components/ClassTimetable';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('timetables');
  return {
    title: t('page.classTimetables'),
    description: t('page.description'),
  };
}

export default async function ClassTimetablePage() {
  const t = await getTranslations('timetables');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-text-primary">
          {t('page.classTimetables')}
        </h1>
        <p className="text-sm text-text-secondary">
          {t('page.description')}
        </p>
      </div>

      <ClassTimetable />
    </div>
  );
}
