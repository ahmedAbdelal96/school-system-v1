/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import Input from '@/components/ui/input';
import DatePicker from '@/components/ui/date-picker';
import Button from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DigitalCheckoutModal } from './DigitalCheckoutModal';
import type {
  AudiencePaymentMethod,
  ConfirmAudiencePaymentIntentPayload,
  CreateAudiencePaymentIntentPayload,
  FinanceListQuery,
} from '@/types/finance-surfaces';

type FinanceHooks = {
  summary: any;
  invoices: any;
  invoiceDetails: any;
  installments: any;
  payments: any;
  ledger: any;
};

type PaymentActions = {
  createIntent: (payload: CreateAudiencePaymentIntentPayload) => Promise<any>;
  confirmIntent: (intentId: string, payload: ConfirmAudiencePaymentIntentPayload) => Promise<any>;
};

type Props = {
  hooks: FinanceHooks;
  studentId?: string;
  readOnlyLabel?: string;
  payEnabled?: boolean;
  paymentActions?: PaymentActions;
};

export function AudienceFinanceDetails({
  hooks,
  studentId,
  readOnlyLabel,
  payEnabled = false,
  paymentActions,
}: Props) {
  const t = useTranslations('financeSurfaces');
  const locale = useLocale();
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<FinanceListQuery>({ page: 1, limit: 20 });
  const [paymentMethod, setPaymentMethod] = useState<AudiencePaymentMethod>('Online');
  const [createdIntent, setCreatedIntent] = useState<any>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [digitalCheckoutOpen, setDigitalCheckoutOpen] = useState(false);
  const [createIntentKey, setCreateIntentKey] = useState<string | null>(null);
  const [confirmIntentKey, setConfirmIntentKey] = useState<string | null>(null);
  const [paymentMessage, setPaymentMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  );

  const invoices = hooks.invoices(filters);
  const invoiceDetails = hooks.invoiceDetails(selectedInvoiceId);
  const payments = hooks.payments(filters);
  const ledger = hooks.ledger(filters);
  const summary = hooks.summary();

  const loading =
    summary.isLoading ||
    invoices.isLoading ||
    payments.isLoading ||
    ledger.isLoading ||
    invoiceDetails.isLoading;
  const error =
    summary.error?.message ||
    invoices.error?.message ||
    payments.error?.message ||
    ledger.error?.message ||
    invoiceDetails.error?.message;

  const invoiceOptions = useMemo(
    () => (invoices.data?.data || []).map((option: any) => ({ value: option.id, label: option.invoiceNumber })),
    [invoices.data],
  );

  const selectedInvoice = useMemo(
    () => (invoices.data?.data || []).find((item: any) => item.id === selectedInvoiceId) || null,
    [invoices.data, selectedInvoiceId],
  );
  const selectedInvoiceDetail = invoiceDetails.data || selectedInvoice;

  const selectedInvoicesForPayment = useMemo(
    () =>
      (invoices.data?.data || []).filter((item: any) => selectedInvoiceIds.includes(item.id)),
    [invoices.data, selectedInvoiceIds],
  );

  const selectionTotal = useMemo(
    () =>
      selectedInvoicesForPayment.reduce(
        (sum: number, item: any) => sum + Number(item.balanceAmount || 0),
        0,
      ),
    [selectedInvoicesForPayment],
  );

  const selectedSelectionPayable = useMemo(() => {
    if (!selectedInvoicesForPayment.length) return false;
    return selectedInvoicesForPayment.every((item: any) => {
      const status = String(item.status || '').toLowerCase();
      const lifecycle = item.lifecycle || {};
      if (lifecycle.isVoided || lifecycle.isLocked) return false;
      if (status === 'paid') return false;
      return Number(item.balanceAmount || 0) > 0;
    });
  }, [selectedInvoicesForPayment]);

  const selectionSignature = useMemo(
    () =>
      JSON.stringify({
        selectedInvoiceId,
        selectedInvoiceIds: [...selectedInvoiceIds].sort(),
        paymentMethod,
      }),
    [selectedInvoiceId, selectedInvoiceIds, paymentMethod],
  );

  const filtersSignature = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    setCreateIntentKey(null);
    setConfirmIntentKey(null);
    setCreatedIntent(null);
  }, [selectionSignature]);

  useEffect(() => {
    setSelectedInvoiceIds([]);
    setSelectedInvoiceId('');
    setCreatedIntent(null);
    setCreateIntentKey(null);
    setConfirmIntentKey(null);
  }, [filtersSignature]);

  const createIntentMutation = useMutation({
    mutationFn: async () => {
      if (!paymentActions || !selectedInvoiceIds.length) {
        throw new Error(t('payment.states.missingSelection'));
      }
      if (!selectedSelectionPayable) {
        throw new Error(t('payment.states.nonPayableInvoice'));
      }
      const amount = Number(selectionTotal || 0);
      if (!amount || amount <= 0) {
        throw new Error(t('payment.states.invalidAmount'));
      }
      const idemKey = createIntentKey || buildIdempotencyKey('intent');
      if (!createIntentKey) {
        setCreateIntentKey(idemKey);
      }
      return paymentActions.createIntent({
        invoiceIds: selectedInvoiceIds,
        amount,
        method: paymentMethod,
        idempotencyKey: idemKey,
      });
    },
    onSuccess: (response) => {
      const intent = response?.data || response;
      setCreatedIntent(intent);
      setConfirmIntentKey(null);
      setConfirmOpen(true);
      setPaymentMessage({
        type: 'info',
        text: t('payment.states.intentCreated'),
      });
    },
    onError: (error: any) => {
      setPaymentMessage({
        type: 'error',
        text: extractErrorMessage(error, t('payment.states.intentCreateFailed')),
      });
    },
  });

  const confirmIntentMutation = useMutation({
    mutationFn: async () => {
      if (!paymentActions || !createdIntent?.id) {
        throw new Error(t('payment.states.intentMissing'));
      }
      const idemKey = confirmIntentKey || buildIdempotencyKey('confirm');
      if (!confirmIntentKey) {
        setConfirmIntentKey(idemKey);
      }
      return paymentActions.confirmIntent(createdIntent.id, {
        idempotencyKey: idemKey,
      });
    },
    onSuccess: async () => {
      setConfirmOpen(false);
      setCreatedIntent(null);
      setCreateIntentKey(null);
      setConfirmIntentKey(null);
      setSelectedInvoiceIds([]);
      setPaymentMessage({
        type: 'success',
        text: t('payment.states.confirmSuccess'),
      });
      await Promise.all([
        summary.refetch?.(),
        invoices.refetch?.(),
        invoiceDetails.refetch?.(),
        payments.refetch?.(),
        ledger.refetch?.(),
      ]);
    },
    onError: (error: any) => {
      setPaymentMessage({
        type: 'error',
        text: extractErrorMessage(error, t('payment.states.confirmFailed')),
      });
    },
  });

  const toggleInvoiceSelection = (invoiceId: string) => {
    setSelectedInvoiceIds((current) =>
      current.includes(invoiceId)
        ? current.filter((item) => item !== invoiceId)
        : [...current, invoiceId],
    );
  };

  const isInvoiceRowPayable = (invoice: any) => {
    const status = String(invoice?.status || '').toLowerCase();
    const lifecycle = invoice?.lifecycle || {};
    if (lifecycle.isVoided || lifecycle.isLocked) return false;
    if (status === 'paid') return false;
    return Number(invoice?.balanceAmount || 0) > 0;
  };

  return (
    <div className='space-y-6'>
      <Alert
        variant={payEnabled ? 'info' : 'warning'}
        title={readOnlyLabel || (payEnabled ? t('payment.title') : t('readOnly.title'))}
        message={payEnabled ? t('payment.subtitle') : t('readOnly.message')}
      />

      {loading ? <Alert variant='info' title={t('states.loadingTitle')} message={t('states.loadingMessage')} /> : null}
      {error ? <Alert variant='error' title={t('states.errorTitle')} message={String(error)} /> : null}
      {paymentMessage ? <Alert variant={paymentMessage.type} title={t('payment.statusTitle')} message={paymentMessage.text} /> : null}

      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('summary.title')}</h2>
        <div className='grid gap-3 md:grid-cols-4'>
          <Kpi label={t('summary.totalAmount')} value={summary.data?.totalAmount ?? 0} />
          <Kpi label={t('summary.paidAmount')} value={summary.data?.paidAmount ?? 0} />
          <Kpi label={t('summary.balanceAmount')} value={summary.data?.balanceAmount ?? 0} />
          <Kpi label={t('summary.overdueInvoicesCount')} value={summary.data?.overdueInvoicesCount ?? 0} />
        </div>
      </section>

      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('invoices.title')}</h2>
        <div className='mb-3 grid gap-3 md:grid-cols-4'>
          <DatePicker
            value={filters.dateFrom || ''}
            onChange={(value) => setFilters((prev) => ({ ...prev, dateFrom: value || undefined }))}
          />
          <DatePicker
            value={filters.dateTo || ''}
            onChange={(value) => setFilters((prev) => ({ ...prev, dateTo: value || undefined }))}
          />
          <Input
            placeholder='الحالة'
            value={filters.status || ''}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value || undefined }))}
          />
          <Input
            type='number'
            value={String(filters.limit || 20)}
            onChange={(event) => setFilters((prev) => ({ ...prev, limit: Number(event.target.value || 20) }))}
          />
        </div>
        <div className='overflow-x-auto'>
          <table className='min-w-full text-sm'>
            <thead>
              <tr className='border-b border-border-light text-text-secondary'>
                <th className='px-3 py-2 text-start'>اختيار</th>
                <th className='px-3 py-2 text-start'>{t('invoices.invoiceNumber')}</th>
                <th className='px-3 py-2 text-start'>الترم</th>
                <th className='px-3 py-2 text-start'>{t('invoices.status')}</th>
                <th className='px-3 py-2 text-start'>{t('invoices.total')}</th>
                <th className='px-3 py-2 text-start'>{t('invoices.balance')}</th>
              </tr>
            </thead>
            <tbody>
              {(invoices.data?.data || []).map((row: any) => {
                const rowPayable = isInvoiceRowPayable(row);
                return (
                  <tr
                    key={row.id}
                    className='cursor-pointer border-b border-border-light hover:bg-surface-tertiary'
                    onClick={() => setSelectedInvoiceId(row.id)}
                  >
                    <td className='px-3 py-2'>
                      <input
                        type='checkbox'
                        checked={selectedInvoiceIds.includes(row.id)}
                        disabled={!rowPayable}
                        onChange={() => toggleInvoiceSelection(row.id)}
                      />
                    </td>
                    <td className='px-3 py-2'>{row.invoiceNumber}</td>
                    <td className='px-3 py-2'>
                      {row.termName || row.termNameAr || row.termId || '-'}
                    </td>
                    <td className='px-3 py-2'>{row.status}</td>
                    <td className='px-3 py-2'>{row.totalAmount}</td>
                    <td className='px-3 py-2'>{row.balanceAmount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {payEnabled && paymentActions ? (
          <div className='mt-5 rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <div className='mb-3 flex flex-wrap items-center justify-between gap-3'>
              <div>
                <h3 className='text-sm font-semibold text-text-primary'>{t('payment.payNow')}</h3>
                  <p className='text-xs text-text-secondary'>
                  {selectedInvoiceIds.length > 0
                    ? `${selectedInvoiceIds.length} فاتورة مختارة`
                    : 'اختر فاتورة واحدة أو أكثر للدفع'}
                  </p>
              </div>
              <div className='text-sm font-semibold text-text-primary'>
                الإجمالي: {selectionTotal.toFixed(2)}
              </div>
            </div>
            <div className='mb-3 grid gap-3 md:grid-cols-3'>
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as AudiencePaymentMethod)}
                className='h-11 rounded-md border border-border-light bg-surface-primary px-3 text-sm text-text-primary'
              >
                <option value='Online'>{t('payment.methods.online')}</option>
                <option value='Cash'>{t('payment.methods.cash')}</option>
              </select>
              <Button
                type='button'
                disabled={
                  createIntentMutation.isPending ||
                  confirmIntentMutation.isPending ||
                  createdIntent?.status === 'CONFIRMED' ||
                  !selectedInvoiceIds.length ||
                  !selectedSelectionPayable ||
                  selectionTotal <= 0
                }
                onClick={() => createIntentMutation.mutate()}
              >
                {createIntentMutation.isPending ? t('payment.creatingIntent') : t('payment.createIntent')}
              </Button>
              <Button
                type='button'
                variant='outline'
                className='border-primary text-primary hover:bg-primary/10'
                disabled={!selectedInvoiceIds.length || !selectedSelectionPayable || selectionTotal <= 0}
                onClick={() => setDigitalCheckoutOpen(true)}
              >
                ⚡ {t('digitalCheckout.buttonLabel')}
              </Button>
            </div>
            {selectedInvoicesForPayment.length ? (
              <div className='grid gap-2'>
                {selectedInvoicesForPayment.map((item: any) => (
                  <div key={item.id} className='rounded border border-border-light px-3 py-2 text-xs text-text-primary'>
                    <div className='font-medium'>{item.invoiceNumber}</div>
                    <div className='text-text-secondary'>
                      {item.termName || item.termNameAr || 'الترم'} - {item.balanceAmount}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('invoiceDetails.title')}</h2>
        {selectedInvoiceId ? (
          <>
            <p className='mb-2 text-sm text-text-secondary'>
              {t('invoiceDetails.selected')}:{' '}
              {invoiceOptions.find((item: any) => item.value === selectedInvoiceId)?.label || selectedInvoiceId}
            </p>
            <div className='grid gap-2 text-sm text-text-primary'>
              <div>{selectedInvoiceDetail?.termName || selectedInvoiceDetail?.termNameAr || 'الترم غير محدد'}</div>
              <div>{selectedInvoiceDetail?.status}</div>
              <div>{selectedInvoiceDetail?.totalAmount}</div>
              <div>{selectedInvoiceDetail?.balanceAmount}</div>
            </div>
          </>
        ) : (
          <p className='text-sm text-text-secondary'>{t('invoiceDetails.empty')}</p>
        )}
      </section>

      <section className='grid gap-6 lg:grid-cols-2'>
        <div className='rounded-2xl border border-border-light bg-surface-primary p-5'>
          <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('payments.title')}</h2>
          {(payments.data?.data || []).map((row: any) => (
            <p key={row.id} className='mb-2 text-xs text-text-secondary'>
              {row.receiptNumber} / {row.method} / {row.activeAmount}
            </p>
          ))}
          {!payments.data?.data?.length ? <p className='text-sm text-text-secondary'>{t('states.empty')}</p> : null}
        </div>
        <div className='rounded-2xl border border-border-light bg-surface-primary p-5'>
          <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('ledger.title')}</h2>
          {(ledger.data?.data || []).map((row: any) => (
            <div key={row.id} className='border-b border-border-light py-3 text-sm last:border-0'>
              <div className='flex flex-wrap justify-between gap-2 font-medium text-text-primary'>
                <span>{row.entryType === 'INVOICE' ? t('ledger.invoice') : row.entryType === 'PAYMENT' ? t('ledger.payment') : row.entryType === 'REVERSAL' ? t('ledger.reversal') : t('ledger.adjustment')}</span>
                <span>{new Date(row.date).toLocaleDateString(locale)}</span>
              </div>
              <div className='mt-1 flex flex-wrap justify-between gap-2 text-text-secondary'>
                <span>{t('ledger.amount')}: {new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(row.amount)}</span>
                <span>{t('ledger.balance')}: {new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(row.balanceAfter)}</span>
              </div>
            </div>
          ))}
          {!ledger.data?.data?.length ? <p className='text-sm text-text-secondary'>{t('states.empty')}</p> : null}
        </div>
      </section>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('payment.confirmTitle')}</DialogTitle>
            <DialogDescription>{t('payment.confirmMessage')}</DialogDescription>
          </DialogHeader>
          <div className='rounded border border-border-light bg-surface-tertiary p-3 text-sm text-text-primary'>
            {t('payment.amount')}: {createdIntent?.amount || selectionTotal}
            <div className='mt-2 text-xs text-text-secondary'>
              {selectedInvoicesForPayment.map((item: any) => item.invoiceNumber).join(' ، ')}
            </div>
          </div>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setConfirmOpen(false)}>
              {t('payment.cancel')}
            </Button>
            <Button
              type='button'
              disabled={confirmIntentMutation.isPending || createIntentMutation.isPending || !createdIntent?.id}
              onClick={() => confirmIntentMutation.mutate()}
            >
              {confirmIntentMutation.isPending ? t('payment.confirming') : t('payment.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DigitalCheckoutModal
        open={digitalCheckoutOpen}
        onClose={() => setDigitalCheckoutOpen(false)}
        studentId={studentId || selectedInvoicesForPayment[0]?.studentId || ''}
        invoices={selectedInvoicesForPayment.map((inv: any) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          balanceAmount: Number(inv.balanceAmount || 0),
        }))}
        onSuccess={() => {
          setSelectedInvoiceIds([]);
          summary.refetch?.();
          invoices.refetch?.();
          invoiceDetails.refetch?.();
          payments.refetch?.();
          ledger.refetch?.();
        }}
      />
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className='rounded-lg border border-border-light bg-surface-tertiary p-3'>
      <p className='text-xs text-text-secondary'>{label}</p>
      <p className='text-xl font-semibold text-text-primary'>{value}</p>
    </div>
  );
}

function buildIdempotencyKey(prefix: 'intent' | 'confirm') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function extractErrorMessage(error: any, fallback: string) {
  const responseMessage = error?.response?.data?.message;
  if (Array.isArray(responseMessage)) {
    return responseMessage.filter(Boolean).join(' / ');
  }
  if (typeof responseMessage === 'string' && responseMessage.trim()) {
    return responseMessage;
  }
  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
