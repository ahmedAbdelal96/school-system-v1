import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FinanceHealthPage from '@/features/fees-finance/components/FinanceHealthPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const t = await getTranslations({ locale, namespace: 'financeFoundation' }); return { title: t('health.title') }; }
export default async function FinanceHealthRoute({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const t = await getTranslations({ locale, namespace: 'financeFoundation' }); return <div className='space-y-6'><PageBreadCrumb pageTitle={t('health.title')} items={[{ label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` }, { label: t('health.title') }]} /><FinanceHealthPage /></div>; }
