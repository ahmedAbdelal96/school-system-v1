'use client';

import { useState, useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { feesFinanceApi } from '@/lib/api/fees-finance';
import { useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button';
import Alert from '@/components/ui/alert/Alert';
import {
  useCreateDigitalCheckoutSession,
  useDigitalCheckoutSession,
} from '@/lib/api/hooks/use-parents';

export interface DigitalCheckoutInvoiceItem {
  id: string;
  invoiceNumber: string;
  balanceAmount: number;
}

interface DigitalCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  invoices: DigitalCheckoutInvoiceItem[];
  currency?: string;
  onSuccess?: () => void;
}

export function DigitalCheckoutModal({
  open,
  onClose,
  studentId,
  invoices,
  currency = '',
  onSuccess,
}: DigitalCheckoutModalProps) {
  const t = useTranslations('financeSurfaces');
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const channelsQuery = useQuery({
    queryKey: ['fees-finance', 'payment-channels'],
    queryFn: () => feesFinanceApi.getPaymentChannels().then((r) => r.data),
    enabled: open,
  });
  const channels = channelsQuery.data?.channels ?? [];
  const anyAvailable = channels.some((c) => c.available);
  const effectiveChannel =
    selectedChannel && channels.some((c) => c.id === selectedChannel && c.available)
      ? selectedChannel
      : (channels.find((c) => c.available)?.id ?? null);
  const [activeIntentId, setActiveIntentId] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const formElementId = useId();

  const totalAmount = invoices.reduce((sum, item) => sum + Number(item.balanceAmount || 0), 0);

  const createSessionMutation = useCreateDigitalCheckoutSession();

  const sessionStatusQuery = useDigitalCheckoutSession(activeIntentId || undefined, {
    enabled: Boolean(activeIntentId),
    refetchInterval: 2500,
  });

  const isConfirmed = sessionStatusQuery.data?.status === 'CONFIRMED';
  const receipt = sessionStatusQuery.data?.receipt;

  const handleStartCheckout = async () => {
    setErrorMsg(null);
    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const result = await createSessionMutation.mutateAsync({
        studentId,
        invoiceIds: invoices.map((inv) => inv.id),
        amount: totalAmount,
        currency,
        channel: effectiveChannel ?? undefined,
        idempotencyKey,
      });

      setActiveIntentId(result.intentId);
      setCheckoutUrl(result.checkoutUrl);
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : err?.message || t('digitalCheckout.errorTitle'));
      setErrorMsg(message);
    }
  };

  const handleClose = () => {
    if (isConfirmed && onSuccess) {
      onSuccess();
    }
    setActiveIntentId(null);
    setCheckoutUrl(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <Modal isOpen={open} onClose={handleClose} showCloseButton={false} className="max-w-xl p-6">
      <div className="flex items-center justify-between border-b border-border-light pb-3">
        <div>
          <h3 className="text-xl font-bold text-text-primary">
            {t('digitalCheckout.modalTitle')}
          </h3>
          <p className="text-xs text-text-secondary">
            {t('digitalCheckout.modalSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-md px-2 py-1 text-lg font-bold text-error-dark hover:bg-error-dark/10"
        >
          &times;
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {errorMsg ? (
          <Alert variant="error" title={t('digitalCheckout.errorTitle')} message={errorMsg} />
        ) : null}

        {isConfirmed ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-light text-success-dark">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h4 className="text-lg font-bold text-text-primary">
                {t('digitalCheckout.receiptTitle')}
              </h4>
              <p className="text-sm text-text-secondary">
                {t('digitalCheckout.receiptSubtitle')}
              </p>
            </div>

            {receipt ? (
              <div className="rounded-xl border border-border-light bg-surface-tertiary p-4 text-start text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-text-secondary">{t('digitalCheckout.receiptNumber')}:</span>
                  <span className="font-semibold text-text-primary">{receipt.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">{t('digitalCheckout.paymentDate')}:</span>
                  <span className="font-semibold text-text-primary">
                    {new Date(receipt.paymentDate).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border-light pt-2 text-sm">
                  <span className="font-bold text-text-primary">{t('digitalCheckout.totalPayable')}:</span>
                  <span className="font-bold text-primary">
                    {receipt.amount} {receipt.currency}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <Button onClick={handleClose}>
                {t('digitalCheckout.close')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Selected Invoices summary */}
            <div className="rounded-xl border border-border-light bg-surface-tertiary p-3">
              <p className="mb-2 text-xs font-semibold text-text-secondary">
                {t('digitalCheckout.selectedInvoices')} ({invoices.length})
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex justify-between text-xs text-text-primary">
                    <span>{t('digitalCheckout.singleInvoice', { number: inv.invoiceNumber })}</span>
                    <span className="font-medium">{inv.balanceAmount} {currency}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-border-light pt-2 text-sm font-bold text-text-primary">
                <span>{t('digitalCheckout.totalPayable')}</span>
                <span className="text-primary">{totalAmount} {currency}</span>
              </div>
            </div>

            {/* Country payment channels: only configured ones are payable */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-text-secondary">
                {t('digitalCheckout.paymentMethod')}
              </p>
              {channelsQuery.isPending ? (
                <div aria-busy="true" className="h-24 animate-pulse rounded-xl bg-surface-tertiary" />
              ) : channelsQuery.isError ? (
                <div role="alert" className="space-y-2 text-xs">
                  <p>تعذّر تحميل قنوات الدفع.</p>
                  <Button variant="outline" onClick={() => void channelsQuery.refetch()}>
                    إعادة المحاولة
                  </Button>
                </div>
              ) : !anyAvailable ? (
                <p className="rounded-xl border border-border-light bg-surface-tertiary p-3 text-xs text-text-secondary">
                  الدفع الإلكتروني غير مفعّل حاليًا في المدرسة. يمكنك سداد الرسوم لدى إدارة
                  المدرسة أو الكاشير، وسيظهر السداد في حسابك فور تسجيله.
                </p>
              ) : (
                <div className="grid gap-2">
                  {channels.map((channel) => (
                    <label
                      key={channel.id}
                      className={`flex min-h-11 items-center justify-between rounded-xl border p-3 text-xs transition-colors ${
                        !channel.available
                          ? 'cursor-not-allowed border-border-light bg-surface-tertiary opacity-60'
                          : effectiveChannel === channel.id
                            ? 'cursor-pointer border-primary bg-primary/5 text-text-primary'
                            : 'cursor-pointer border-border-light bg-surface-primary hover:bg-surface-tertiary'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`pm-${formElementId}`}
                          disabled={!channel.available}
                          checked={effectiveChannel === channel.id}
                          onChange={() => setSelectedChannel(channel.id)}
                          className="text-primary focus:ring-primary"
                        />
                        <span>
                          <span className="block font-medium">{channel.labelAr}</span>
                          <span className="block text-text-secondary">{channel.hintAr}</span>
                        </span>
                      </span>
                      {!channel.available ? (
                        <span className="rounded bg-surface-tertiary px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary">
                          غير مفعّلة
                        </span>
                      ) : null}
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg bg-surface-tertiary p-2 text-center text-[11px] text-text-secondary">
              🔒 {t('digitalCheckout.secure3dsHint')}
            </div>

            {checkoutUrl ? (
              <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-center">
                <p className="text-xs text-text-primary font-medium">
                  {t('digitalCheckout.processing')}
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <a
                    href={checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white shadow hover:bg-primary-dark"
                  >
                    {t('digitalCheckout.openGateway')} &rarr;
                  </a>
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose}>
                {t('payment.cancel')}
              </Button>
              <Button
                disabled={totalAmount <= 0 || !anyAvailable || !effectiveChannel || createSessionMutation.isPending}
                onClick={handleStartCheckout}
              >
                {createSessionMutation.isPending
                  ? t('digitalCheckout.processing')
                  : t('digitalCheckout.initiateButton', {
                      amount: totalAmount,
                      currency,
                    })}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
