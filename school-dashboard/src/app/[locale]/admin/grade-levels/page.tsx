import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import GradeLevelList from '@/features/grade-levels/components/GradeLevelList';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

type GradeLevelsPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: GradeLevelsPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });
  return {
    title: `${t('page.title')} | School Dashboard`,
    description: t('page.description'),
  };
}

export default async function GradeLevelsPage({ params }: GradeLevelsPageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });
  
  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.title')} />
      <GradeLevelList basePath="/admin" />
    </div>
  );
}
