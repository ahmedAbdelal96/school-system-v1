import { getTranslations } from 'next-intl/server';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { ParentFinanceOverviewView } from '@/features/fees-finance/components/ParentFinanceOverviewView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeSurfaces' });
  return { title: t('parentOverview.title') };
}

export default async function ParentFinancePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'financeSurfaces' });
  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('parentOverview.title')}
        items={[{ label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` }, { label: t('parentOverview.title') }]}
      />
      <ParentFinanceOverviewView locale={locale} />
    </div>
  );
}
