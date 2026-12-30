import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import GradeReviewQueue from '@/features/grades/components/GradeReviewQueue';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'grades' });
  return {
    title: `${t('review.title')} | School Dashboard`,
    description: t('review.description'),
  };
}

export default async function GradeReviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'grades' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('review.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('review.description')}</p>
      <GradeReviewQueue />
    </div>
  );
}
