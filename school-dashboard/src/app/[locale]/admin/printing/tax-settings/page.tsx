import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import TaxSettingsPage from '@/features/year-close-tax/components/TaxSettingsPage';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });
  return {
    title: `${t('tax.title')} | School Dashboard`,
    description: t('tax.description'),
  };
}

export default async function AdminTaxSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'printing' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('tax.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('tax.description')}</p>
      <TaxSettingsPage />
    </div>
  );
}
