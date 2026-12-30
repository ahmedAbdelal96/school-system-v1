import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import GovOutputsPage from '@/features/printing/components/GovOutputsPage';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });
  return {
    title: `${t('gov.title')} | School Dashboard`,
    description: t('gov.description'),
  };
}

export default async function AdminGovOutputsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('gov.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('gov.description')}</p>
      <GovOutputsPage />
    </div>
  );
}
