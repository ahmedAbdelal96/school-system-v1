import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import SubjectList from '@/features/subjects/components/SubjectList';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'subjects' });
  return {
    title: `${t('page.title')} | School Dashboard`,
    description: t('page.description'),
  };
}

export default async function SubjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'subjects' });
  
  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.title')} />
      <SubjectList basePath="/admin" />
    </div>
  );
}
