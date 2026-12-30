import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TimetableViews from '@/features/timetables/editor/TimetableViews';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });
  return {
    title: `${t('views.title')} | School Dashboard`,
    description: t('views.description'),
  };
}

export default async function TimetableViewsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('views.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('views.description')}</p>
      <TimetableViews />
    </div>
  );
}
