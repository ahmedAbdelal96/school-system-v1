import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FinanceAccountingFoundationPage from '@/features/fees-finance/components/FinanceAccountingFoundationPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeFoundation' });
  return { title: t('title') };
}

export default async function FinanceAccountingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeFoundation' });
  return <div className='space-y-6'><PageBreadCrumb pageTitle={t('title')} items={[{ label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` }, { label: t('title') }]} /><FinanceAccountingFoundationPage /></div>;
}
