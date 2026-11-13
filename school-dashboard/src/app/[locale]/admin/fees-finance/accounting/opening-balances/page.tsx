import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FinanceOpeningBalancePage from '@/features/fees-finance/components/FinanceOpeningBalancePage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeFoundation' });
  return { title: t('opening.title') };
}

export default async function OpeningBalancesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeFoundation' });
  return <div className='space-y-6'><PageBreadCrumb pageTitle={t('opening.title')} items={[{ label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` }, { label: t('opening.title') }]} /><FinanceOpeningBalancePage /></div>;
}
