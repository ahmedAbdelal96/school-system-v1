import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FeesFinancePage from '@/features/fees-finance/components/FeesFinancePage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return { title: `${t('title')} - ${t('workspace.tabs.adjustments')}` };
}

export default async function AdminFeesFinanceAdjustmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('workspace.tabs.adjustments')}
        items={[
          { label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` },
          { label: t('title'), href: `/${locale}/admin/fees-finance` },
          { label: t('workspace.tabs.adjustments') },
        ]}
      />
      <FeesFinancePage initialTab='adjustments' />
    </div>
  );
}

