'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useChildOverview } from '@/lib/api/hooks/use-parents';
import { useStudentWalletStats, useTopUpIntents } from '@/lib/api/hooks/use-wallet-funding';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WalletBalanceCard } from './WalletBalanceCard';
import { TopUpHistoryTable } from './TopUpHistoryTable';
import { AlertTriangle } from 'lucide-react';

type Props = {
  studentId: string;
};

export function ParentWalletOverviewView({ studentId }: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();

  const childQuery = useChildOverview(studentId);
  const statsQuery = useStudentWalletStats(studentId);
  const intentsQuery = useTopUpIntents();

  const recentIntents = useMemo(() => {
    return (intentsQuery.data || [])
      .filter((intent) => intent.studentId === studentId)
      .slice(0, 5);
  }, [intentsQuery.data, studentId]);

  const childName = childQuery.data?.studentName || childQuery.data?.studentNameAr || t('balance.childFallback');

  const errorMessage =
    childQuery.error?.message ||
    statsQuery.error?.message ||
    intentsQuery.error?.message ||
    null;

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('overview.title')}
        items={[
          { label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` },
          { label: childName, href: `/${locale}/parent/children/${studentId}` },
          { label: t('overview.title') },
        ]}
      />

      <div>
        <h1 className='text-2xl font-bold text-text-primary'>{t('overview.title')}</h1>
        <p className='mt-1 text-sm text-text-secondary'>{t('overview.description')}</p>
      </div>

      {errorMessage ? (
        <div className='rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-700'>
          <div className='flex items-start gap-3'>
            <AlertTriangle className='mt-0.5 h-5 w-5 shrink-0' />
            <div>
              <p className='font-semibold'>{t('errors.generic')}</p>
              <p className='mt-1'>{errorMessage}</p>
            </div>
          </div>
        </div>
      ) : null}

      <WalletBalanceCard
        studentId={studentId}
        studentCode={childQuery.data?.studentCode}
        studentName={childName}
        stats={statsQuery.data ?? null}
        loading={childQuery.isLoading || statsQuery.isLoading}
        error={null}
      />

      <Card>
        <CardHeader>
          <CardTitle className='text-lg'>{t('history.recentTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <TopUpHistoryTable
            intents={recentIntents}
            loading={intentsQuery.isLoading}
            error={intentsQuery.error?.message || null}
            studentNamesById={{ [studentId]: childName }}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default ParentWalletOverviewView;
