import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import FeesFinancePage from '@/features/fees-finance/components/FeesFinancePage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return { title: `${t('title')} - ${t('siblingPolicy.tabTitle')}` };
}

export default async function AdminFeesFinanceSiblingPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('siblingPolicy.tabTitle')}
        items={[
          { label: t('breadcrumb.dashboard'), href: `/${locale}/admin/dashboard` },
          { label: t('title'), href: `/${locale}/admin/fees-finance` },
          { label: t('siblingPolicy.tabTitle') },
        ]}
      />
      <FeesFinancePage initialTab="siblingPolicy" />
    </div>
  );
}
