'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { StudentWalletStatsEntity } from '@/types/wallet-funding';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

type Props = {
  studentId: string;
  studentCode?: string | null;
  studentName?: string;
  stats?: StudentWalletStatsEntity | null;
  loading?: boolean;
  error?: string | null;
};

export function WalletBalanceCard({ studentId, studentCode, studentName, stats, loading = false, error = null }: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const currency = stats?.currency ?? '';
  const balance = stats?.balance ?? '0.00';
  const totalTransactions = stats?.totalTransactions ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-lg'>{t('balance.title')}</CardTitle>
        <CardDescription>
          <StudentNameWithCode name={studentName || t('balance.childFallback')} code={studentCode || stats?.studentCode} />
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        {loading ? (
          <div className='space-y-3'>
            <Skeleton className='h-14 w-40' />
            <Skeleton className='h-5 w-64' />
            <Skeleton className='h-5 w-52' />
          </div>
        ) : error ? (
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-4 text-sm text-text-secondary'>
            {error}
          </div>
        ) : (
          <>
            <div className='flex items-end justify-between gap-4'>
              <div>
                <p className='text-sm text-text-secondary'>{t('balance.current')}</p>
                <p className='mt-1 text-3xl font-bold text-text-primary'>
                  {currency ? `${currency} ` : ''}{balance}
                </p>
              </div>
              <div className='text-end text-xs text-text-secondary'>
                <div>{t('balance.transactions')}: {totalTransactions}</div>
                <div>{studentId}</div>
              </div>
            </div>

            <div className='flex flex-wrap gap-3'>
              <Link
                href={`/${locale}/parent/children/${studentId}/wallet/top-up`}
                className='inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-white shadow-theme-sm transition-colors hover:bg-primary-hover'
              >
                {t('actions.topUp')}
              </Link>
              <Link
                href={`/${locale}/parent/wallet/top-up-history`}
                className='inline-flex h-11 items-center justify-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary transition-colors hover:bg-surface-tertiary'
              >
                {t('actions.viewHistory')}
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default WalletBalanceCard;
