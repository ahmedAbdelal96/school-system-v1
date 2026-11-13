import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CreateGradeLevel from '@/features/grade-levels/components/CreateGradeLevel';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

type NewGradeLevelPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: NewGradeLevelPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });
  return {
    title: `${t('page.createTitle')} | School Dashboard`,
  };
}

export default async function NewGradeLevelPage({ params }: NewGradeLevelPageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.createTitle')} />
      <CreateGradeLevel basePath="/admin" />
    </div>
  );
}
