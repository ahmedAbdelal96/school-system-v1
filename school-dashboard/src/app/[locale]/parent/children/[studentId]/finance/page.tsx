'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { AudienceFinanceDetails } from '@/features/fees-finance/components/AudienceFinanceDetails';
import {
  useChildFinanceInvoiceDetails,
  useChildFinanceInvoices,
  useChildFinanceInstallments,
  useChildFinanceLedger,
  useChildFinancePayments,
  useChildFinanceSummary,
} from '@/lib/api/hooks/use-parents';
import { parentsApi } from '@/lib/api/parents';

function useChildSummary(studentId: string) {
  return useChildFinanceSummary(studentId);
}

function useChildInvoices(studentId: string, query: any) {
  return useChildFinanceInvoices(studentId, query);
}

function useChildInvoiceDetails(studentId: string, invoiceId?: string) {
  return useChildFinanceInvoiceDetails(studentId, invoiceId);
}

function useChildInstallments(studentId: string, query: any) {
  return useChildFinanceInstallments(studentId, query);
}

function useChildPayments(studentId: string, query: any) {
  return useChildFinancePayments(studentId, query);
}

function useChildLedger(studentId: string, query: any) {
  return useChildFinanceLedger(studentId, query);
}

export default function ParentChildFinancePage() {
  const t = useTranslations('financeSurfaces');
  const params = useParams<{ locale: string; studentId: string }>();
  const locale = params?.locale || 'en';
  const studentId = params?.studentId || '';

  const hooks = useMemo(
    () => ({
      summary: useChildSummary.bind(null, studentId),
      invoices: useChildInvoices.bind(null, studentId),
      invoiceDetails: useChildInvoiceDetails.bind(null, studentId),
      installments: useChildInstallments.bind(null, studentId),
      payments: useChildPayments.bind(null, studentId),
      ledger: useChildLedger.bind(null, studentId),
    }),
    [studentId],
  );

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('childFinance.title')}
        items={[
          { label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` },
          { label: t('parentOverview.title'), href: `/${locale}/parent/finance` },
          { label: t('childFinance.title') },
        ]}
      />
      <AudienceFinanceDetails
        hooks={hooks}
        studentId={studentId}
        payEnabled
        paymentActions={{
          createIntent: (payload) => parentsApi.createChildPaymentIntent(studentId, payload),
          confirmIntent: (intentId, payload) =>
            parentsApi.confirmChildPaymentIntent(intentId, payload),
        }}
      />
    </div>
  );
}
