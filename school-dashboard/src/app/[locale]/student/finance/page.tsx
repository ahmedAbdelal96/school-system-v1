'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { AudienceFinanceDetails } from '@/features/fees-finance/components/AudienceFinanceDetails';
import {
  useStudentFinanceInvoiceDetails,
  useStudentFinanceInvoices,
  useStudentFinanceInstallments,
  useStudentFinanceLedger,
  useStudentFinancePayments,
  useStudentFinanceSummary,
} from '@/lib/api/hooks/use-student-finance';
import { studentsApi } from '@/lib/api/students';

function useMySummary() {
  return useStudentFinanceSummary();
}

function useMyInvoices(query: any) {
  return useStudentFinanceInvoices(query);
}

function useMyInvoiceDetails(invoiceId?: string) {
  return useStudentFinanceInvoiceDetails(invoiceId);
}

function useMyInstallments(query: any) {
  return useStudentFinanceInstallments(query);
}

function useMyPayments(query: any) {
  return useStudentFinancePayments(query);
}

function useMyLedger(query: any) {
  return useStudentFinanceLedger(query);
}

export default function StudentFinancePage() {
  const t = useTranslations('financeSurfaces');
  const params = useParams<{ locale: string }>();
  const locale = params?.locale || 'en';

  const hooks = useMemo(
    () => ({
      summary: useMySummary,
      invoices: useMyInvoices,
      invoiceDetails: useMyInvoiceDetails,
      installments: useMyInstallments,
      payments: useMyPayments,
      ledger: useMyLedger,
    }),
    [],
  );

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('studentFinance.title')}
        items={[
          { label: t('breadcrumb.studentDashboard'), href: `/${locale}/student/dashboard` },
          { label: t('studentFinance.title') },
        ]}
      />
      <AudienceFinanceDetails
        hooks={hooks}
        payEnabled
        paymentActions={{
          createIntent: async (payload) => {
            const response = await studentsApi.createMyPaymentIntent(payload);
            return response.data.data;
          },
          confirmIntent: async (intentId, payload) => {
            const response = await studentsApi.confirmMyPaymentIntent(intentId, payload);
            return response.data.data;
          },
        }}
      />
    </div>
  );
}
