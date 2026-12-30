import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import GradeMatrixEntry from '@/features/assessment/components/GradeMatrixEntry';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });
  return {
    title: `${t('matrix.title')} | School Dashboard`,
    description: t('matrix.description'),
  };
}

export default async function TeacherGradeEntryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });

  return (
    <div>
      <PageBreadcrumb pageTitle={t('matrix.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('matrix.description')}</p>
      <GradeMatrixEntry />
    </div>
  );
}
