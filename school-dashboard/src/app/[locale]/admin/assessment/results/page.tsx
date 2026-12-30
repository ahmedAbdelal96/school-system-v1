import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ResultsOverview from '@/features/assessment/components/ResultsOverview';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });
  return {
    title: `${t('results.title')} | School Dashboard`,
    description: t('results.description'),
  };
}

export default async function AssessmentResultsOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('results.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('results.description')}</p>
      <ResultsOverview />
    </div>
  );
}
