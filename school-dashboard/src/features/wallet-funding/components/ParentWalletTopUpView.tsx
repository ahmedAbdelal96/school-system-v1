'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMe } from '@/lib/api/hooks/use-auth';
import Button from '@/components/ui/button/Button';
import { useLocale, useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { Card, CardContent } from '@/components/ui/card';
import { useChildOverview } from '@/lib/api/hooks/use-parents';
import {
  useCreateTopUpIntent,
  useCreateTopUpPayment,
  useStudentWalletStats,
} from '@/lib/api/hooks/use-wallet-funding';
import type {
  CreateTopUpIntentFormValues,
} from '../utils/validation';
import {
  createTopUpIdempotencyKey,
  mapWalletFundingError,
} from '../utils/validation';
import { TopUpIntentForm } from './TopUpIntentForm';
import { WalletBalanceCard } from './WalletBalanceCard';
import { TopUpPaymentCard } from './TopUpPaymentCard';
import type { WalletTopUpIntentEntity, WalletTopUpPaymentEntity } from '@/types/wallet-funding';
import { toast } from 'sonner';

type Props = {
  studentId: string;
};

export function ParentWalletTopUpView({ studentId }: Props) {
  const t = useTranslations('walletFunding');
  const locale = useLocale();
  const childQuery = useChildOverview(studentId);
  const statsQuery = useStudentWalletStats(studentId);
  const createIntent = useCreateTopUpIntent({ suppressSuccessToast: true, suppressErrorToast: true });
  const createPayment = useCreateTopUpPayment({ suppressSuccessToast: true, suppressErrorToast: true });
  const [resetKey, setResetKey] = useState(0);
  const [createdIntent, setCreatedIntent] = useState<WalletTopUpIntentEntity | null>(null);
  const [createdPayment, setCreatedPayment] = useState<WalletTopUpPaymentEntity | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ amount: number; idempotencyKey: string; intentId?: string } | null>(null);
  const [storageError, setStorageError] = useState(false);
  const user = useMe().data?.user;
  const storageKey = user?.id && user.schoolId ? `school:wallet-topup:${user.schoolId}:${user.id}:${studentId}` : null;

  useEffect(() => {
    setPending(null);
    setStorageError(false);
    if (!storageKey) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!Number.isFinite(saved.amount) || saved.amount <= 0 || typeof saved.idempotencyKey !== 'string' || !saved.idempotencyKey || (saved.intentId !== undefined && typeof saved.intentId !== 'string')) throw new Error('Invalid saved request');
      setPending(saved);
    } catch { setStorageError(true); }
  }, [storageKey]);

  const childName = childQuery.data?.studentName || childQuery.data?.studentNameAr || t('balance.childFallback');

  const handleSubmit = async (values: CreateTopUpIntentFormValues) => {
    setPageError(null);
    if (!storageKey || storageError) { setStorageError(true); return; }
    const request = pending ?? { amount: values.amount, idempotencyKey: createTopUpIdempotencyKey() };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(request));
      setPending(request);
      const intent = await createIntent.mutateAsync({
        studentId,
        amount: request.amount,
        idempotencyKey: request.idempotencyKey,
      });

      setCreatedIntent(intent);
      const saved = { ...request, intentId: intent.id };
      sessionStorage.setItem(storageKey, JSON.stringify(saved));
      setPending(saved);

      const payment = await createPayment.mutateAsync(intent.id);
      setCreatedPayment(payment);
      sessionStorage.removeItem(storageKey);
      setPending(null);
      setResetKey((current) => current + 1);
      toast.success(t('messages.checkoutSuccess'));
    } catch (error) {
      const message = mapWalletFundingError(error, t);
      setPageError(message);
      toast.error(message);
    }
  };

  return (
    <div className='space-y-6'>
      <PageBreadCrumb
        pageTitle={t('topUp.title')}
        items={[
          { label: t('breadcrumb.parentDashboard'), href: `/${locale}/parent/dashboard` },
          { label: childName, href: `/${locale}/parent/children/${studentId}` },
          { label: t('overview.title'), href: `/${locale}/parent/children/${studentId}/wallet` },
          { label: t('topUp.title') },
        ]}
      />

      <div>
        <h1 className='text-2xl font-bold text-text-primary'>{t('topUp.title')}</h1>
        <p className='mt-1 text-sm text-text-secondary'>{t('topUp.description')}</p>
      </div>

      {pageError ? (
        <div className='rounded-2xl border border-error-200 bg-error-50 p-4 text-sm text-error-700'>
          {pageError}
        </div>
      ) : null}
      {storageError ? <div role='alert' className='rounded-xl border border-border-light p-4 text-sm text-text-secondary'>{t('errors.retryStorage')}</div> : null}
      {pending ? <div className='rounded-xl border border-border-light p-4 text-sm text-text-secondary' role='status'>
        <p>{t('messages.retryPending', { amount: pending.amount })}</p>
        <Button type='button' isLoading={createIntent.isPending || createPayment.isPending} onClick={() => handleSubmit({ amount: pending.amount })}>{t('actions.resumeRequest')}</Button>
      </div> : null}

      <WalletBalanceCard
        studentId={studentId}
        studentCode={childQuery.data?.studentCode}
        studentName={childName}
        stats={statsQuery.data ?? null}
        loading={childQuery.isLoading || statsQuery.isLoading}
        error={statsQuery.isError ? t('errors.generic') : null}
      />

      {!pending && !childQuery.isError && !statsQuery.isError && statsQuery.data?.currency && <TopUpIntentForm
        onSubmit={handleSubmit}
        isSubmitting={createIntent.isPending || createPayment.isPending}
        resetKey={resetKey}
        currency={statsQuery.data?.currency}
      />}

      {createdIntent ? (
        <Card>
          <CardContent className='pt-6'>
            <TopUpPaymentCard
              intent={createdIntent}
              payment={createdPayment}
              retrying={createPayment.isPending}
              onRetryPayment={pending ? undefined :
                createdIntent.status === 'Confirmed' || createdIntent.status === 'Paid'
                  ? undefined
                  : async () => {
                      const payment = await createPayment.mutateAsync(createdIntent.id);
                      setCreatedPayment(payment);
                      toast.success(t('messages.paymentCreated'));
                    }
              }
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default ParentWalletTopUpView;
