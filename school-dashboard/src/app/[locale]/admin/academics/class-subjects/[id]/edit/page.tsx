import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import EditClassSubject from '@/features/class-subjects/components/EditClassSubject';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });
  return {
    title: `${t('page.editTitle')} | School Dashboard`,
  };
}

export default async function EditClassSubjectPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classSubjects' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.editTitle')} />
      <EditClassSubject basePath="/admin" />
    </div>
  );
}
