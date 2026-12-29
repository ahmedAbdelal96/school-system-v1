'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useChildOverview } from '@/lib/api/hooks/use-parents';
import {
  useCreateTopUpPayment,
  useTopUpIntent,
} from '@/lib/api/hooks/use-wallet-funding';
import { mapWalletFundingError } from '../utils/validation';
import { TopUpPaymentCard } from './TopUpPaymentCard';
import { TopUpStatusBadge } from './TopUpStatusBadge';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';

type Props = {
  intentId: string;
};

const PAYABLE_STATUSES = new Set(['Pending', 'Failed']);

export function WalletTopUpStatusView({ intentId }: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const intentQuery = useTopUpIntent(intentId);
  const createPayment = useCreateTopUpPayment({ suppressSuccessToast: true, suppressErrorToast: true });
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const childQuery = useChildOverview(intentQuery.data?.studentId || '');

  const childName = childQuery.data?.studentName || childQuery.data?.studentNameAr || t('balance.childFallback');

  const resolvedPayment = useMemo(() => {
    if (!intentQuery.data) return null;
    return intentQuery.data.checkoutUrl
      ? {
          intentId: intentQuery.data.id,
          status: intentQuery.data.status,
          provider: intentQuery.data.provider || 'Paymob',
          providerOrderId: intentQuery.data.providerOrderId || null,
          checkoutUrl: intentQuery.data.checkoutUrl,
          expiresAt: intentQuery.data.expiresAt || null,
          providerReference: intentQuery.data.providerReference || null,
        }
      : null;
  }, [intentQuery.data]);

  const handleCreatePayment = async () => {
    if (!intentQuery.data) return;
    setPaymentError(null);

    try {
      await createPayment.mutateAsync(intentQuery.data.id);
      intentQuery.refetch();
      toast.success(t('messages.paymentCreated'));
    } catch (error) {
      const message = mapWalletFundingError(error, t);
      setPaymentError(message);
      toast.error(message);
    }
  };

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('paymentStatus.title')}
        items={[
          { label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` },
          { label: t('history.title'), href: `/${locale}/parent/wallet/top-up-history` },
          { label: childName, href: intentQuery.data ? `/${locale}/parent/children/${intentQuery.data.studentId}/wallet` : undefined },
          { label: t('paymentStatus.title') },
        ]}
      />

      <div>
        <h1 className='text-2xl font-bold text-text-primary'>{t('paymentStatus.title')}</h1>
        <p className='mt-1 text-sm text-text-secondary'>{t('paymentStatus.description')}</p>
        <div className='mt-3'>
          <Button type='button' variant='outline' isLoading={intentQuery.isFetching} onClick={() => void intentQuery.refetch()}>{t('actions.refreshStatus')}</Button>
        </div>
      </div>

      {intentQuery.isLoading ? (
        <Card>
          <CardContent className='p-6 text-sm text-text-secondary'>{t('states.loading')}</CardContent>
        </Card>
      ) : intentQuery.error ? (
        <Card>
          <CardContent className='p-6 text-sm text-error-700'>
            {mapWalletFundingError(intentQuery.error, t)}
          </CardContent>
        </Card>
      ) : intentQuery.data ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className='text-lg'>{t('paymentStatus.summaryTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
                <Summary label={t('payment.amount')} value={`${Number(intentQuery.data.amount).toFixed(2)} ${intentQuery.data.currency}`} />
                <Summary label={t('payment.provider')} value={intentQuery.data.provider || '-'} />
                <Summary label={t('payment.status')} value={<TopUpStatusBadge status={intentQuery.data.status} />} />
              </div>
              <div className='mt-4 rounded-xl border border-border-light bg-surface-tertiary p-4 text-sm text-text-secondary'>
                {intentQuery.data.status === 'PaymentPending' && <p role='status'>{t('errors.paymentReview')}</p>}
                <p>{t('paymentStatus.student')}: {childName}</p>
                <p className='mt-1'>{t('paymentStatus.createdAt')}: {formatDate(intentQuery.data.createdAt, locale)}</p>
                <p className='mt-1'>{t('paymentStatus.confirmedAt')}: {formatDate(intentQuery.data.confirmedAt, locale)}</p>
                <p className='mt-1'>{t('paymentStatus.failedAt')}: {formatDate(intentQuery.data.failedAt, locale)}</p>
              </div>
            </CardContent>
          </Card>

          {paymentError ? (
            <div className='rounded-2xl border border-error-200 bg-error-50 p-4 text-sm text-error-700'>
              {paymentError}
            </div>
          ) : null}

          <TopUpPaymentCard
            intent={intentQuery.data}
            payment={resolvedPayment}
            retrying={createPayment.isPending}
            onRetryPayment={
              PAYABLE_STATUSES.has(intentQuery.data.status)
                ? handleCreatePayment
                : undefined
            }
          />
        </>
      ) : null}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
      <p className='text-xs text-text-secondary'>{label}</p>
      <div className='mt-1 text-sm font-medium text-text-primary'>{value}</div>
    </div>
  );
}

function formatDate(value?: string | null, locale = 'en') {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export default WalletTopUpStatusView;
