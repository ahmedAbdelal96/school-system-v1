import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import DayStructureEditor from '@/features/timetables/editor/DayStructureEditor';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });
  return {
    title: `${t('dayStructure.title')} | School Dashboard`,
    description: t('dayStructure.description'),
  };
}

export default async function DayStructureEditorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('dayStructure.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('dayStructure.description')}</p>
      <DayStructureEditor />
    </div>
  );
}
