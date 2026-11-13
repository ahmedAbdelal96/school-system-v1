import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FeesFinancePage from '@/features/fees-finance/components/FeesFinancePage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return { title: t('title') };
}

export default async function AdminFeesFinancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('title')}
        items={[
          { label: t('breadcrumb.dashboard'), href: '/admin/dashboard' },
          { label: t('title') },
        ]}
      />
      <FeesFinancePage initialTab='overview' />
    </div>
  );
}
