'use client';

import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { PackageCheck, Plus, RotateCcw, Trash2, Undo2, Wallet, X } from 'lucide-react';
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

function purchaseStatus(purchase: Purchase) {
  return purchase.status?.toUpperCase() ?? '';
}
type PurchaseAction = 'pay' | 'return' | 'cancel' | 'reverse';

export default function PurchasesPage() {
  const t = useTranslations('financeOperations.purchases');
  const tc = useTranslations('financeOperations.common');
  const queryClient = useQueryClient();
  const [range, setRange] = useState(monthRange(0));
  const [addOpen, setAddOpen] = useState(false);
  const [action, setAction] = useState<{ kind: PurchaseAction; purchase: Purchase } | null>(null);
  const [actionAmount, setActionAmount] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [actionMethod, setActionMethod] = useState<string>('CASH');
  const [actionKey, setActionKey] = useState('');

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
  const periodTotal = totals?.total ?? 0;
  const unpaidTotal = totals?.outstandingTotal ?? totals?.unpaidTotal ?? 0;
  const orderedTotal = totals?.orderedTotal ?? 0;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
  const onError = (error: unknown) => toast.error(apiErrorMessage(error) ?? tc('errorTitle'));
  const receiveMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.receivePurchase(id),
    onSuccess: () => { toast.success(t('received')); invalidate(); },
    onError,
  });
  const openAction = (kind: PurchaseAction, purchase: Purchase) => {
    setAction({ kind, purchase });
    setActionAmount(
      kind === 'pay'
        ? String(toNumber(purchase.outstandingAmount) || '')
        : kind === 'return'
          ? String(toNumber(purchase.netAmount ?? purchase.amount) || '')
          : '',
    );
    setActionReason('');
    setActionMethod(purchase.paymentMethod?.toUpperCase() || 'CASH');
    setActionKey(crypto.randomUUID());
  };
  const actionMutation = useMutation({
    mutationFn: () => {
      const { kind, purchase } = action!;
      if (kind === 'pay') {
        return financeOperationsApi.payPurchase(purchase.id, {
          amount: Number(actionAmount),
          paymentMethod: actionMethod,
          idempotencyKey: actionKey,
        });
      }
      if (kind === 'return') {
        return financeOperationsApi.returnPurchase(purchase.id, {
          amount: Number(actionAmount),
          reason: actionReason.trim(),
          paymentMethod: actionMethod,
          idempotencyKey: actionKey,
        });
      }
      if (kind === 'cancel') return financeOperationsApi.cancelPurchase(purchase.id, actionReason.trim());
      return financeOperationsApi.reversePurchase(purchase.id, actionReason.trim());
    },
    onSuccess: () => {
      toast.success(
        action?.kind === 'pay' ? t('paid') : action?.kind === 'return' ? t('returned') : t('cancelled'),
      );
      setAction(null);
      invalidate();
    },
    onError,
  });
  const busy = receiveMutation.isPending || actionMutation.isPending;
  const actionNeedsAmount = action?.kind === 'pay' || action?.kind === 'return';
  const actionNeedsReason = action !== null && action.kind !== 'pay';
  const actionValid =
    (!actionNeedsAmount || Number(actionAmount) > 0) &&
    (!actionNeedsReason || actionReason.trim().length >= 3);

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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t('periodTotal')} value={money(periodTotal)} />
            <StatCard label={t('unpaidTotal')} value={money(unpaidTotal)} tone="warning" />
            <StatCard label={t('orderedTotal')} value={money(orderedTotal)} />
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
                      <td className={`${tdClass} font-semibold`}>
                        {money(purchase.amount, purchase.currency)}
                        <span className="mt-1 block text-xs font-normal text-text-secondary">
                          {t('paidAmount')}: {money(purchase.paidAmount ?? 0, purchase.currency)}
                          {' · '}
                          {t('outstandingAmount')}: {money(purchase.outstandingAmount ?? 0, purchase.currency)}
                          {toNumber(purchase.returnedAmount) > 0
                            ? ` · ${t('returnedAmount')}: ${money(purchase.returnedAmount, purchase.currency)}`
                            : ''}
                        </span>
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={purchase.status} label={statusLabel(purchase.status)} />
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-2">
                          {purchaseStatus(purchase) === 'ORDERED' ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => receiveMutation.mutate(purchase.id)}
                                startIcon={<PackageCheck className="h-4 w-4" />}
                              >
                                {t('receive')}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() => openAction('cancel', purchase)}
                                startIcon={<X className="h-4 w-4" />}
                              >
                                {t('cancelPurchase')}
                              </Button>
                            </>
                          ) : null}
                          {['RECEIVED', 'PARTIALLY_PAID'].includes(purchaseStatus(purchase)) ? (
                            <>
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => openAction('pay', purchase)}
                                startIcon={<Wallet className="h-4 w-4" />}
                              >
                                {t('pay')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => openAction('return', purchase)}
                                startIcon={<Undo2 className="h-4 w-4" />}
                              >
                                {t('returnPurchase')}
                              </Button>
                              {purchaseStatus(purchase) === 'RECEIVED' &&
                              toNumber(purchase.paidAmount) === 0 ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() => openAction('cancel', purchase)}
                                  startIcon={<X className="h-4 w-4" />}
                                >
                                  {t('cancelPurchase')}
                                </Button>
                              ) : null}
                            </>
                          ) : null}
                          {purchaseStatus(purchase) === 'PAID' ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => openAction('return', purchase)}
                                startIcon={<Undo2 className="h-4 w-4" />}
                              >
                                {t('returnPurchase')}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() => openAction('reverse', purchase)}
                                startIcon={<RotateCcw className="h-4 w-4" />}
                              >
                                {tc('reverse')}
                              </Button>
                            </>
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

      <Modal
        isOpen={Boolean(action)}
        onClose={() => setAction(null)}
        title={
          action?.kind === 'pay'
            ? t('pay')
            : action?.kind === 'return'
              ? t('returnPurchase')
              : action?.kind === 'cancel'
                ? t('cancelPurchase')
                : t('reversePurchase')
        }
        className="max-w-lg p-6"
      >
        <div className="space-y-4">
          {action ? (
            <p className="text-sm text-text-secondary">
              {action.purchase.supplierName} · {money(action.purchase.amount, action.purchase.currency)}
              {' · '}
              {t('outstandingAmount')}: {money(action.purchase.outstandingAmount ?? 0, action.purchase.currency)}
            </p>
          ) : null}
          {actionNeedsAmount ? (
            <label className="block space-y-1.5 text-sm">
              <span className="form-label">
                {action?.kind === 'pay' ? t('payAmount') : t('returnAmount')}
              </span>
              <Input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={actionAmount}
                onChange={(e) => setActionAmount(e.target.value)}
                autoFocus
              />
            </label>
          ) : null}
          {action?.kind === 'pay' || action?.kind === 'return' ? (
            <label className="block space-y-1.5 text-sm">
              <span className="form-label">{tc('paymentMethod')}</span>
              <NativeSelect value={actionMethod} onChange={(e) => setActionMethod(e.target.value)}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {paymentLabel(method)}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : null}
          {actionNeedsReason ? (
            <label className="block space-y-1.5 text-sm">
              <span className="form-label">{tc('reason')}</span>
              <Input value={actionReason} onChange={(e) => setActionReason(e.target.value)} />
            </label>
          ) : null}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setAction(null)} disabled={actionMutation.isPending}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={() => actionMutation.mutate()}
              isLoading={actionMutation.isPending}
              disabled={!actionValid}
            >
              {tc('save')}
            </Button>
          </div>
        </div>
      </Modal>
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
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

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
        idempotencyKey,
      });
    },
    onSuccess: () => {
      toast.success(t('created'));
      setIdempotencyKey(crypto.randomUUID());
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
                    step="0.0001"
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
