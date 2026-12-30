import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import YearClosePage from '@/features/year-close-tax/components/YearClosePage';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'academicYears' });
  return {
    title: `${t('close.title')} | School Dashboard`,
    description: t('close.description'),
  };
}

export default async function AdminYearClosePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'academicYears' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('close.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('close.description')}</p>
      <YearClosePage />
    </div>
  );
}
