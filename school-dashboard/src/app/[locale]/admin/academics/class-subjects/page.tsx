import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ClassSubjectList from '@/features/class-subjects/components/ClassSubjectList';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });
  return {
    title: `${t('page.title')} | School Dashboard`,
    description: t('page.description'),
  };
}

export default async function ClassSubjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });
  
  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.title')} />
      <ClassSubjectList />
    </div>
  );
}
