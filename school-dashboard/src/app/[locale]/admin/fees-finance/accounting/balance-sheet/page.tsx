import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FinancialStatementPage from '@/features/fees-finance/components/FinancialStatementPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const t = await getTranslations({ locale, namespace: 'financeFoundation' }); return { title: t('reports.balanceSheetTitle') }; }
export default async function BalanceSheetPage({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const t = await getTranslations({ locale, namespace: 'financeFoundation' }); return <div className='space-y-6'><PageBreadCrumb pageTitle={t('reports.balanceSheetTitle')} items={[{ label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` }, { label: t('reports.balanceSheetTitle') }]} /><FinancialStatementPage kind='balanceSheet' /></div>; }
