'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import type { WalletTopUpIntentEntity, WalletTopUpPaymentEntity } from '@/types/wallet-funding';
import { TopUpStatusBadge } from './TopUpStatusBadge';

type Props = {
  intent: WalletTopUpIntentEntity;
  payment?: WalletTopUpPaymentEntity | null;
  onRetryPayment?: () => Promise<void> | void;
  retrying?: boolean;
};

export function TopUpPaymentCard({ intent, payment, onRetryPayment, retrying = false }: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const resolvedPayment = payment ?? (intent.checkoutUrl
    ? {
        intentId: intent.id,
        status: intent.status,
        provider: intent.provider || 'Paymob',
        providerOrderId: intent.providerOrderId || null,
        checkoutUrl: intent.checkoutUrl,
        expiresAt: intent.expiresAt || null,
        providerReference: intent.providerReference || null,
      }
    : null);
  const checkoutUrl = resolvedPayment?.checkoutUrl || intent.checkoutUrl || null;
  const canRetry = Boolean(onRetryPayment) && !['Confirmed', 'Paid', 'Cancelled', 'Expired'].includes(intent.status);

  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-lg'>{t('payment.title')}</CardTitle>
        <CardDescription>{t('payment.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='grid gap-3 sm:grid-cols-2'>
          <Detail label={t('payment.intentId')} value={intent.id} />
          <Detail label={t('payment.amount')} value={`${Number(intent.amount).toFixed(2)} ${intent.currency}`} />
          <Detail label={t('payment.provider')} value={resolvedPayment?.provider || intent.provider || '-'} />
          <Detail label={t('payment.status')} value={<TopUpStatusBadge status={intent.status} />} />
        </div>

        {checkoutUrl ? (
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <p className='text-sm font-medium text-text-primary'>{t('payment.checkoutReady')}</p>
            <p className='mt-1 break-all text-sm text-text-secondary'>{checkoutUrl}</p>
            <div className='mt-4 flex flex-wrap gap-3'>
              <a
                href={checkoutUrl}
                target='_blank'
                rel='noreferrer noopener'
                className='inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-white shadow-theme-sm transition-colors hover:bg-primary-hover'
              >
                {t('actions.continuePayment')}
              </a>
              <Link
                href={`/${locale}/parent/wallet/top-up/${intent.id}`}
                className='inline-flex h-11 items-center justify-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary transition-colors hover:bg-surface-tertiary'
              >
                {t('actions.viewStatus')}
              </Link>
            </div>
          </div>
        ) : null}

        {canRetry ? (
          <div className='flex flex-wrap justify-end'>
            <Button type='button' variant='outline' isLoading={retrying} onClick={() => onRetryPayment?.()}>
              {t('actions.retryPayment')}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
      <p className='text-xs text-text-secondary'>{label}</p>
      <div className='mt-1 text-sm font-medium text-text-primary'>{value}</div>
    </div>
  );
}

export default TopUpPaymentCard;
