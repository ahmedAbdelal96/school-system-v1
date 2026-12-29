'use client';

import { useLocale, useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTopUpIntents } from '@/lib/api/hooks/use-wallet-funding';
import { useChildrenOverview } from '@/lib/api/hooks/use-parents';
import { TopUpHistoryTable } from './TopUpHistoryTable';
import { AlertTriangle } from 'lucide-react';

export function WalletTopUpHistoryView() {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const intentsQuery = useTopUpIntents();
  const childrenQuery = useChildrenOverview();

  const studentNamesById = Object.fromEntries(
    (childrenQuery.data?.children || []).map((child) => [child.studentId, locale === 'ar' ? child.studentNameAr || child.studentName : child.studentName]),
  );

  const pageError = intentsQuery.error?.message || null;

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('history.title')}
        items={[
          { label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` },
          { label: t('history.title') },
        ]}
      />

      <div>
        <h1 className='text-2xl font-bold text-text-primary'>{t('history.title')}</h1>
        <p className='mt-1 text-sm text-text-secondary'>{t('history.description')}</p>
      </div>

      {pageError ? (
        <div className='rounded-2xl border border-error-200 bg-error-50 p-4 text-sm text-error-700'>
          <div className='flex items-start gap-3'>
            <AlertTriangle className='mt-0.5 h-5 w-5 shrink-0' />
            <div>{pageError}</div>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className='text-lg'>{t('history.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <TopUpHistoryTable
            intents={intentsQuery.data || []}
            loading={intentsQuery.isLoading || childrenQuery.isLoading}
            error={null}
            studentNamesById={studentNamesById}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default WalletTopUpHistoryView;
