import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CreateSubject from '@/features/subjects/components/CreateSubject';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'subjects' });
  return {
    title: `${t('page.createTitle')} | School Dashboard`,
  };
}

export default async function NewSubjectPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'subjects' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('page.createTitle')} />
      <CreateSubject basePath="/admin" />
    </div>
  );
}
