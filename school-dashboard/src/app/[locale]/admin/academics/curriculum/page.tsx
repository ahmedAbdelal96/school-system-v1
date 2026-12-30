import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CurriculumEditor from '@/features/curriculum/components/CurriculumEditor';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'curriculum' });
  return {
    title: `${t('editor.title')} | School Dashboard`,
    description: t('editor.description'),
  };
}

export default async function GradeCurriculumPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'curriculum' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('editor.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('editor.description')}</p>
      <CurriculumEditor />
    </div>
  );
}
