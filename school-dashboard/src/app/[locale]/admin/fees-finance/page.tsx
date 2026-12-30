import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FeesFinancePage from '@/features/fees-finance/components/FeesFinancePage';
import DataTransferBar from '@/features/data-transfer/DataTransferBar';
import { Link } from '@/i18n/navigation';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return { title: t('title') };
}

export default async function AdminFeesFinancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  const wallet = await getTranslations({ locale, namespace: 'walletFunding' });

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('title')}
        items={[
          { label: t('breadcrumb.dashboard'), href: '/admin/dashboard' },
          { label: t('title') },
        ]}
      />
      <Link href='/admin/fees-finance/wallet-review' className='inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary hover:bg-surface-tertiary'>
        {wallet('review.title')}
      </Link>
      <Link href='/admin/fees-finance/wallet' className='ms-3 inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary hover:bg-surface-tertiary'>
        {wallet('operations.title')}
      </Link>
      <DataTransferBar importType='opening-balances' exportType='fees' printTitle={t('title')} />
      <FeesFinancePage initialTab='overview' />
    </div>
  );
}
