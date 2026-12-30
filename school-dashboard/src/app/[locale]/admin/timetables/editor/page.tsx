import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TimetableEditor from '@/features/timetables/editor/TimetableEditor';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });
  return {
    title: `${t('editor.title')} | School Dashboard`,
    description: t('editor.description'),
  };
}

export default async function TimetableEditorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'timetables' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('editor.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('editor.description')}</p>
      <TimetableEditor />
    </div>
  );
}
