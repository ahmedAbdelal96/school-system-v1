import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CertificatesPanel from '@/features/assessment/components/CertificatesPanel';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });
  return {
    title: `${t('certificates.title')} | School Dashboard`,
    description: t('certificates.description'),
  };
}

export default async function AssessmentCertificatesPanelPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'assessment' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('certificates.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('certificates.description')}</p>
      <CertificatesPanel />
    </div>
  );
}
