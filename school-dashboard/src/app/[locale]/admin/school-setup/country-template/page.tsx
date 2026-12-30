import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CountryTemplateWizard from '@/features/year-close-tax/components/CountryTemplateWizard';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'schoolSetup' });
  return {
    title: `${t('template.title')} | School Dashboard`,
    description: t('template.description'),
  };
}

export default async function AdminCountryTemplatePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'schoolSetup' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('template.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('template.description')}</p>
      <CountryTemplateWizard />
    </div>
  );
}
