'use client';

import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, ReceiptText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import { Badge } from '@/components/ui/badge/Badge';
import type { CafeteriaOrderEntity, CafeteriaOrderStatus } from '@/types/cafeteria';
import { formatMoney } from '../utils/cart';

interface CafeteriaCheckoutResultProps {
  order: CafeteriaOrderEntity;
  onStartNewOrder: () => void;
}

function getStatusVariant(status?: CafeteriaOrderStatus | null): 'light' | 'success' | 'warning' | 'error' {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Canceled':
    case 'Refunded':
    case 'Failed':
      return 'error';
    default:
      return 'light';
  }
}

function normalizeStatusKey(status?: string | null): string {
  if (typeof status !== 'string') {
    return 'completed';
  }

  return status.trim().toLowerCase() || 'completed';
}

export function CafeteriaCheckoutResult({ order, onStartNewOrder }: CafeteriaCheckoutResultProps) {
  const t = useTranslations('cafeteria');
  const locale = useLocale();
  const statusKey = normalizeStatusKey(order.status);

  return (
    <Card className="border-success-200 bg-success-50/30">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-success-700">
              <CheckCircle2 className="h-5 w-5" />
              {t('result.title')}
            </CardTitle>
            <CardDescription>{t('result.description')}</CardDescription>
          </div>
          <Badge variant={getStatusVariant(order.status)}>{t(`orderStatus.${statusKey}`)}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 rounded-2xl border border-success-100 bg-white p-4 text-sm md:grid-cols-2">
          <div>
            <p className="text-text-muted">{t('result.orderId')}</p>
            <p className="font-mono text-text-primary">{order.id}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('result.total')}</p>
            <p className="font-semibold text-text-primary">
              {formatMoney(order.totalPrice || 0, order.items?.[0]?.item?.currency || 'EGP', locale)}
            </p>
          </div>
          <div>
            <p className="text-text-muted">{t('result.studentId')}</p>
            <p className="font-mono text-text-primary">{order.studentId || '-'}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('result.walletTransactionId')}</p>
            <p className="font-mono text-text-primary">{order.walletTransactionId || '-'}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('result.sourceEventId')}</p>
            <p className="font-mono text-text-primary">{order.sourceDeviceEventId || '-'}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('result.paidAt')}</p>
            <p className="text-text-primary">
              {order.paidAt
                ? new Intl.DateTimeFormat(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(order.paidAt))
                : '-'}
            </p>
          </div>
        </div>

        {order.items?.length ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <ReceiptText className="h-4 w-4" />
              {t('result.items')}
            </h4>
            <div className="space-y-2">
              {order.items.map((line) => (
                <div key={line.id} className="flex items-center justify-between rounded-xl border border-border-light bg-surface-primary px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-text-primary">
                    {locale.startsWith('ar') && line.item?.nameAr?.trim()
                      ? line.item.nameAr.trim()
                      : line.item?.name || line.itemId || '-'}
                  </p>
                    <p className="text-xs text-text-secondary">
                      {t('result.quantity')}: {line.quantity ?? 0}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-text-primary">
                      {formatMoney((line.price || 0) * (line.quantity || 0), line.item?.currency || 'EGP', locale)}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {formatMoney(line.price || 0, line.item?.currency || 'EGP', locale)} / {t('result.unit')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {order.failedReason ? (
          <div className="rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
            {order.failedReason}
          </div>
        ) : null}

        <Button className="w-full" variant="outline" onClick={onStartNewOrder}>
          {t('actions.startNewOrder')}
        </Button>
      </CardContent>
    </Card>
  );
}

export default CafeteriaCheckoutResult;
