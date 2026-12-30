'use client';

import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { PackageCheck, Plus, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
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
                      <td className={`${tdClass} text-text-secondary`}>
                        {purchase.items?.length
                          ? purchase.items
                              .map((item) => `${item.name} × ${formatNumber(item.quantity)}`)
                              .join('، ')
                          : purchase.description || '—'}
                      </td>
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

type DraftItem = { name: string; quantity: string; unitPrice: string };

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
  const formatNumber = useNumberFormat();
  const [supplierId, setSupplierId] = useState('');
  const [supplierLabel, setSupplierLabel] = useState('');
  const [quickAdd, setQuickAdd] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');
  const [newSupplierPhone, setNewSupplierPhone] = useState('');
  const [items, setItems] = useState<DraftItem[]>([{ name: '', quantity: '1', unitPrice: '' }]);
  const [date, setDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const loadSuppliers = useCallback(async (search: string) => {
    const response = await financeOperationsApi.listSuppliers(search || undefined);
    return (response.data.items || []).map((supplier) => ({
      value: supplier.id,
      label: supplier.name,
      description: [
        supplier.phone || '',
        supplier.unpaidTotal
          ? t('supplierUnpaid', { amount: formatNumber(supplier.unpaidTotal) })
          : '',
      ]
        .filter(Boolean)
        .join(' · '),
    }));
  }, [formatNumber, t]);

  const lineTotal = (item: DraftItem) =>
    Math.round((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) * 100) / 100;
  const grandTotal = Math.round(items.reduce((sum, item) => sum + lineTotal(item), 0) * 100) / 100;

  const createMutation = useMutation({
    mutationFn: async () => {
      let resolvedSupplierId = supplierId;
      if (quickAdd) {
        const created = await financeOperationsApi.createSupplier({
          name: newSupplierName.trim(),
          phone: newSupplierPhone.trim() || undefined,
        });
        resolvedSupplierId = created.data.id;
      }
      return financeOperationsApi.createPurchase({
        supplierId: resolvedSupplierId || undefined,
        items: items.map((item) => ({
          name: item.name.trim(),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
        date,
        paymentMethod,
        description: description.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success(t('created'));
      setSupplierId('');
      setSupplierLabel('');
      setQuickAdd(false);
      setNewSupplierName('');
      setNewSupplierPhone('');
      setItems([{ name: '', quantity: '1', unitPrice: '' }]);
      setDescription('');
      setDate(todayISO());
      onCreated();
      onClose();
    },
    onError: (error) => setFormError(apiErrorMessage(error) ?? tc('errorTitle')),
  });

  const submit = () => {
    if (quickAdd ? !newSupplierName.trim() : !supplierId) return setFormError(t('supplierRequired'));
    const validItems = items.filter((item) => item.name.trim());
    if (
      validItems.length !== items.length ||
      items.some((item) => !(Number(item.quantity) > 0) || !(Number(item.unitPrice) >= 0))
    ) {
      return setFormError(t('itemsRequired'));
    }
    if (!(grandTotal > 0)) return setFormError(tc('amountPositive'));
    if (!date) return setFormError(tc('date') + ': ' + tc('required'));
    setFormError('');
    createMutation.mutate();
  };

  const updateItem = (index: number, patch: Partial<DraftItem>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('addPurchase')} className="max-w-2xl p-6">
      <div className="space-y-4">
        {quickAdd ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="form-label">{t('supplierNewName')}</span>
              <Input
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder={t('supplierPlaceholder')}
                autoFocus
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="form-label">{t('supplierPhone')}</span>
              <Input
                value={newSupplierPhone}
                onChange={(e) => setNewSupplierPhone(e.target.value)}
                inputMode="tel"
              />
            </label>
          </div>
        ) : (
          <AsyncFilterCombobox
            label={t('supplier')}
            value={supplierId}
            valueLabel={supplierLabel}
            placeholder={t('supplier')}
            searchPlaceholder={t('supplierSearch')}
            onChange={(value, option) => {
              setSupplierId(value);
              setSupplierLabel(option?.label || '');
            }}
            loadOptions={loadSuppliers}
            minChars={0}
            debounceMs={250}
          />
        )}
        <button
          type="button"
          className="text-sm font-medium text-primary hover:underline"
          onClick={() => setQuickAdd((prev) => !prev)}
        >
          {quickAdd ? t('supplierSearch') : t('supplierQuickAdd')}
        </button>

        <div>
          <p className="form-label mb-2">{t('items')}</p>
          <div className="space-y-2">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-[1fr_90px_110px_110px_44px] items-end gap-2">
                <label className="block space-y-1 text-xs">
                  <span className="text-text-secondary">{t('itemName')}</span>
                  <Input
                    value={item.name}
                    onChange={(e) => updateItem(index, { name: e.target.value })}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="text-text-secondary">{t('quantity')}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(e) => updateItem(index, { quantity: e.target.value })}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="text-text-secondary">{t('unitPrice')}</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
                    placeholder="0.00"
                  />
                </label>
                <div className="space-y-1 text-xs">
                  <span className="block text-text-secondary">{t('lineTotal')}</span>
                  <p className="flex h-10 items-center font-semibold">{formatNumber(lineTotal(item))}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 min-w-11"
                  disabled={items.length <= 1}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={t('removeItem')}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 min-h-11"
            onClick={() => setItems((prev) => [...prev, { name: '', quantity: '1', unitPrice: '' }])}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {t('addItem')}
          </Button>
          <p className="mt-3 text-base font-semibold">
            {t('grandTotal')}: {formatNumber(grandTotal)}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{tc('date')}</span>
            <DatePicker value={date} onChange={setDate} />
          </label>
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
        </div>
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
