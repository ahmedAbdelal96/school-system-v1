import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CreateClassSubject from '@/features/class-subjects/components/CreateClassSubject';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });
  return {
    title: `${t('page.createTitle')} | School Dashboard`,
  };
}

export default async function NewClassSubjectPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.createTitle')} />
      <CreateClassSubject basePath="/admin" />
    </div>
  );
}
