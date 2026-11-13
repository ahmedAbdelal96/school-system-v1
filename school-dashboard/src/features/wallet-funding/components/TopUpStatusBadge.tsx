'use client';

import { useTranslations } from 'next-intl';
import Badge from '@/components/ui/badge/Badge';
import type { WalletTopUpIntentStatus } from '@/types/wallet-funding';

type Props = {
  status: string;
  className?: string;
};

const STATUS_KEY_MAP: Record<string, string> = {
  pending: 'pending',
  awaitingpayment: 'awaitingPayment',
  paymentpending: 'paymentPending',
  paid: 'paid',
  confirmed: 'confirmed',
  failed: 'failed',
  cancelled: 'cancelled',
  expired: 'expired',
};

export function TopUpStatusBadge({ status, className = '' }: Props) {
  const t = useTranslations('walletFunding');
  const normalized = String(status || '').replace(/\s+/g, '').toLowerCase();
  const key = STATUS_KEY_MAP[normalized] || 'pending';
  const resolvedStatus = String(status || 'Pending') as WalletTopUpIntentStatus;

  const color =
    key === 'confirmed' || key === 'paid'
      ? 'success'
      : key === 'awaitingPayment' || key === 'paymentPending' || key === 'pending'
        ? 'warning'
        : key === 'cancelled'
          ? 'info'
          : 'error';

  return (
    <Badge variant='light' color={color} className={className}>
      {t(`status.${key}`)}
      <span className='sr-only'>{resolvedStatus}</span>
    </Badge>
  );
}

export default TopUpStatusBadge;

