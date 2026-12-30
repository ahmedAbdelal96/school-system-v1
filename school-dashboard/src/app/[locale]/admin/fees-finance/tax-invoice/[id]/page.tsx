import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TaxInvoiceView } from '@/features/year-close-tax/components/TaxInvoicePanel';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });
  return {
    title: `${t('taxInvoice.title')} | School Dashboard`,
    description: t('taxInvoice.subtitle'),
  };
}

export default async function AdminTaxInvoicePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: 'feesFinance' });

  return (
    <div className="p-6">
      <PageBreadcrumb pageTitle={t('taxInvoice.title')} />
      <p className="mb-5 text-sm text-text-muted">{t('taxInvoice.subtitle')}</p>
      <TaxInvoiceView invoiceId={id} />
    </div>
  );
}
