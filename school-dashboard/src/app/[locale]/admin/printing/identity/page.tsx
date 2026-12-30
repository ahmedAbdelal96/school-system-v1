import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import IdentitySettingsPage from '@/features/printing/components/IdentitySettingsPage';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });
  return {
    title: `${t('identity.title')} | School Dashboard`,
    description: t('identity.description'),
  };
}

export default async function AdminPrintIdentityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('identity.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('identity.description')}</p>
      <IdentitySettingsPage />
    </div>
  );
}
