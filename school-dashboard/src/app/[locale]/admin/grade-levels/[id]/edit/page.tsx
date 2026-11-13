import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditGradeLevel from '@/features/grade-levels/components/EditGradeLevel';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

type EditGradeLevelPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata({ params }: EditGradeLevelPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });
  return {
    title: `${t('page.editTitle')} | School Dashboard`,
  };
}

export default async function EditGradeLevelPage({ params }: EditGradeLevelPageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gradeLevels' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.editTitle')} />
      <EditGradeLevel basePath="/admin" />
    </div>
  );
}
