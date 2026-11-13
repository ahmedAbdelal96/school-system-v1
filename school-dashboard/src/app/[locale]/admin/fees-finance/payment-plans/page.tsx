import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import PaymentPlansPage from '@/features/fees-finance/components/PaymentPlansPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'paymentPlans' });
  return { title: t('title') };
}

export default async function AdminPaymentPlansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'paymentPlans' });
  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('title')}
        items={[
          { label: t('breadcrumb.dashboard'), href: '/admin/dashboard' },
          { label: t('title') },
        ]}
      />
      <PaymentPlansPage />
    </div>
  );
}
