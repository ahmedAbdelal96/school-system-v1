import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import AccountantDeskPage from '@/features/accountant-desk/components/AccountantDeskPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return { title: `${t('title')} - ${t('desk.title')}` };
}

export default async function AdminAccountantDeskPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('desk.title')}
        items={[
          { label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` },
          { label: t('title'), href: `/${locale}/admin/fees-finance` },
          { label: t('desk.title') },
        ]}
      />
      <AccountantDeskPage />
    </div>
  );
}
