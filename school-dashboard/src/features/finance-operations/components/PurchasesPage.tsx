'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { PackageCheck, Plus, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import type { Purchase } from '@/types/finance-operations';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PAYMENT_METHODS,
  PageHeader,
  PeriodFilter,
  StatCard,
  StatusBadge,
  apiErrorMessage,
  formatDate,
  monthRange,
  tableWrapClass,
  tdClass,
  thClass,
  toNumber,
  todayISO,
  useMoney,
  useNumberFormat,
  usePaymentMethodLabel,
  useStatusLabel,
} from './shared';

const QUERY_KEY = 'finance-purchases';

function isPaid(purchase: Purchase) {
  const status = purchase.status?.toUpperCase() ?? '';
  return status.includes('PAID') || status.includes('COMPLETED') || Boolean(purchase.paidAt);
}
function isReceived(purchase: Purchase) {
  const status = purchase.status?.toUpperCase() ?? '';
  return status.includes('RECEIVED') || isPaid(purchase) || Boolean(purchase.receivedAt);
}

export default function PurchasesPage() {
  const t = useTranslations('financeOperations.purchases');
  const tc = useTranslations('financeOperations.common');
  const queryClient = useQueryClient();
  const [range, setRange] = useState(monthRange(0));
  const [addOpen, setAddOpen] = useState(false);

  const purchasesQuery = useQuery({
    queryKey: [QUERY_KEY, range.from, range.to],
    queryFn: () =>
      financeOperationsApi.listPurchases({ from: range.from, to: range.to }).then((r) => r.data),
  });

  const items = useMemo(() => purchasesQuery.data?.items ?? [], [purchasesQuery.data]);
  const currency = purchasesQuery.data?.currency ?? items.find((i) => i.currency)?.currency;
  const money = useMoney(currency);
  const formatNumber = useNumberFormat();
  const statusLabel = useStatusLabel('purchases');
  const paymentLabel = usePaymentMethodLabel();

  const totals = purchasesQuery.data?.totals;
  const periodTotal = totals?.total ?? items.reduce((s, i) => s + toNumber(i.amount), 0);
  const unpaidTotal =
    totals?.unpaidTotal ?? items.filter((i) => !isPaid(i)).reduce((s, i) => s + toNumber(i.amount), 0);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
  const onError = (error: unknown) => toast.error(apiErrorMessage(error) ?? tc('errorTitle'));
  const receiveMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.receivePurchase(id),
    onSuccess: () => { toast.success(t('received')); invalidate(); },
    onError,
  });
  const payMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.payPurchase(id),
    onSuccess: () => { toast.success(t('paid')); invalidate(); },
    onError,
  });
  const busy = receiveMutation.isPending || payMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <Button onClick={() => setAddOpen(true)} startIcon={<Plus className="h-4 w-4" />}>
            {t('addPurchase')}
          </Button>
        }
      />
      <PeriodFilter from={range.from} to={range.to} onChange={setRange} />

      {purchasesQuery.isLoading ? (
        <LoadingState />
      ) : purchasesQuery.error ? (
        <ErrorState error={purchasesQuery.error} onRetry={() => purchasesQuery.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={t('periodTotal')} value={money(periodTotal)} />
            <StatCard label={t('unpaidTotal')} value={money(unpaidTotal)} tone="warning" />
            <StatCard label={tc('total')} value={formatNumber(totals?.count ?? items.length)} />
          </div>

          {items.length === 0 ? (
            <EmptyState
              title={t('emptyTitle')}
              hint={t('emptyHint')}
              action={
                <Button onClick={() => setAddOpen(true)} startIcon={<Plus className="h-4 w-4" />}>
                  {t('addPurchase')}
                </Button>
              }
            />
          ) : (
            <div className={tableWrapClass}>
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr className="border-b border-border-light">
                    <th className={thClass}>{tc('date')}</th>
                    <th className={thClass}>{t('supplier')}</th>
                    <th className={thClass}>{tc('description')}</th>
                    <th className={thClass}>{tc('paymentMethod')}</th>
                    <th className={thClass}>{tc('amount')}</th>
                    <th className={thClass}>{tc('status')}</th>
                    <th className={thClass}>{tc('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((purchase) => (
                    <tr key={purchase.id} className="border-b border-border-light last:border-0">
                      <td className={tdClass}>{formatDate(purchase.date)}</td>
                      <td className={`${tdClass} font-medium`}>{purchase.supplierName}</td>
                      <td className={`${tdClass} text-text-secondary`}>{purchase.description || '—'}</td>
                      <td className={tdClass}>{paymentLabel(purchase.paymentMethod)}</td>
                      <td className={`${tdClass} font-semibold`}>{money(purchase.amount, purchase.currency)}</td>
                      <td className={tdClass}>
                        <StatusBadge status={purchase.status} label={statusLabel(purchase.status)} />
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-2">
                          {!isReceived(purchase) ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => receiveMutation.mutate(purchase.id)}
                              startIcon={<PackageCheck className="h-4 w-4" />}
                            >
                              {t('receive')}
                            </Button>
                          ) : null}
                          {!isPaid(purchase) ? (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => payMutation.mutate(purchase.id)}
                              startIcon={<Wallet className="h-4 w-4" />}
                            >
                              {t('pay')}
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <AddPurchaseModal isOpen={addOpen} onClose={() => setAddOpen(false)} onCreated={invalidate} />
    </div>
  );
}

function AddPurchaseModal({
  isOpen,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const t = useTranslations('financeOperations.purchases');
  const tc = useTranslations('financeOperations.common');
  const paymentLabel = usePaymentMethodLabel();
  const [supplierName, setSupplierName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const createMutation = useMutation({
    mutationFn: () =>
      financeOperationsApi.createPurchase({
        supplierName: supplierName.trim(),
        amount: Number(amount),
        date,
        paymentMethod,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(t('created'));
      setSupplierName('');
      setAmount('');
      setDescription('');
      setDate(todayISO());
      onCreated();
      onClose();
    },
    onError: (error) => setFormError(apiErrorMessage(error) ?? tc('errorTitle')),
  });

  const submit = () => {
    if (!supplierName.trim()) return setFormError(t('supplier') + ': ' + tc('required'));
    if (!amount || Number(amount) <= 0) return setFormError(tc('amountPositive'));
    if (!date) return setFormError(tc('date') + ': ' + tc('required'));
    setFormError('');
    createMutation.mutate();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('addPurchase')} className="max-w-lg p-6">
      <div className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{t('supplier')}</span>
          <Input
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder={t('supplierPlaceholder')}
            autoFocus
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{tc('amount')}</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              placeholder="0.00"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{tc('date')}</span>
            <DatePicker value={date} onChange={setDate} />
          </label>
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{tc('paymentMethod')}</span>
          <NativeSelect value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {paymentLabel(method)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{tc('description')}</span>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {formError ? <p className="text-sm font-medium text-error-600">{formError}</p> : null}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            {tc('cancel')}
          </Button>
          <Button onClick={submit} isLoading={createMutation.isPending}>
            {tc('save')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
