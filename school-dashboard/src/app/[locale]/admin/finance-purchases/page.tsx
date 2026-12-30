import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import PurchasesPage from '@/features/finance-operations/components/PurchasesPage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeOperations.purchases' });
  return { title: t('title') };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeOperations.purchases' });
  const tc = await getTranslations({ locale, namespace: 'financeOperations.common' });
  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('title')}
        items={[{ label: tc('dashboard'), href: `/${locale}/admin/dashboard` }, { label: t('title') }]}
      />
      <PurchasesPage />
    </div>
  );
}
