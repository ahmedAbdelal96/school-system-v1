'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import type { Expense } from '@/types/finance-operations';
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

const QUERY_KEY = 'finance-expenses';

function isPending(expense: Expense) {
  return expense.status?.toUpperCase().includes('PENDING');
}

export default function ExpensesPage() {
  const t = useTranslations('financeOperations.expenses');
  const tc = useTranslations('financeOperations.common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [range, setRange] = useState(monthRange(0));
  const [category, setCategory] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [reverseTarget, setReverseTarget] = useState<Expense | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const categoriesQuery = useQuery({
    queryKey: [QUERY_KEY, 'categories'],
    queryFn: () => financeOperationsApi.listExpenseCategories().then((r) => r.data.items ?? []),
  });
  const expensesQuery = useQuery({
    queryKey: [QUERY_KEY, range.from, range.to, category],
    queryFn: () =>
      financeOperationsApi
        .listExpenses({ from: range.from, to: range.to, category: category || undefined })
        .then((r) => r.data),
  });

  const items = useMemo(() => expensesQuery.data?.items ?? [], [expensesQuery.data]);
  const currency = expensesQuery.data?.currency ?? items.find((i) => i.currency)?.currency;
  const money = useMoney(currency);
  const formatNumber = useNumberFormat();
  const statusLabel = useStatusLabel('expenses');
  const paymentLabel = usePaymentMethodLabel();

  const totals = expensesQuery.data?.totals;
  // Backend aggregate over the whole filtered range: posted only.
  // Pending/reversed never enter the spent total.
  const periodTotal = totals?.postedTotal ?? totals?.total ?? 0;
  const pendingTotal = totals?.pendingTotal ?? 0;
  const reversedTotal = totals?.reversedTotal ?? 0;

  const categoryLabel = (expense: Expense) => {
    if (locale === 'ar' && expense.categoryLabelAr) return expense.categoryLabelAr;
    if (expense.categoryLabel) return expense.categoryLabel;
    const found = (categoriesQuery.data ?? []).find((c) => c.key === expense.category);
    if (found) return locale === 'ar' ? found.labelAr : (found.labelEn ?? found.labelAr);
    return expense.category;
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
  const onError = (error: unknown) => toast.error(apiErrorMessage(error) ?? tc('errorTitle'));

  const approveMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.approveExpense(id),
    onSuccess: () => { toast.success(t('approved')); invalidate(); },
    onError,
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.rejectExpense(id),
    onSuccess: () => { toast.success(t('rejected')); invalidate(); },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => financeOperationsApi.deleteExpense(id),
    onSuccess: () => { toast.success(tc('deleted')); setDeleteTarget(null); invalidate(); },
    onError,
  });
  const reverseMutation = useMutation({
    mutationFn: () => financeOperationsApi.reverseExpense(reverseTarget!.id, reverseReason.trim()),
    onSuccess: () => {
      toast.success(tc('reversed'));
      setReverseTarget(null);
      setReverseReason('');
      invalidate();
    },
    onError,
  });
  const busy =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    deleteMutation.isPending ||
    reverseMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <div className="flex flex-wrap gap-2">
            <PrintButton
              title={t('title')}
              contextLines={[`${range.from} — ${range.to}`]}
              overview={[
                { label: t('periodTotal'), value: money(periodTotal) },
                { label: t('reversedTotal'), value: money(reversedTotal) },
                { label: t('pendingTotal'), value: money(pendingTotal) },
                { label: t('count'), value: formatNumber(totals?.count ?? items.length) },
              ]}
              documentType="expenses-report"
              disabled={items.length === 0}
              content={
                <PrintTable
                  headers={[
                    tc('date'),
                    t('category'),
                    tc('description'),
                    tc('paymentMethod'),
                    tc('amount'),
                    tc('status'),
                  ]}
                  align={['start', 'start', 'start', 'start', 'end', 'center']}
                  rows={items.map((expense) => [
                    formatDate(expense.date),
                    categoryLabel(expense),
                    expense.description || '—',
                    paymentLabel(expense.paymentMethod),
                    money(expense.amount, expense.currency),
                    statusLabel(expense.status),
                  ])}
                  footerRow={['', '', '', '', money(periodTotal), '']}
                />
              }
            />
            <ExcelButton
              filename={`${t('title')}-${range.from}-${range.to}`}
              disabled={items.length === 0}
              sheets={() => [
                {
                  name: t('title'),
                  title: t('title'),
                  contextLines: [`${range.from} — ${range.to}`],
                  headers: [
                    tc('date'),
                    t('category'),
                    tc('description'),
                    tc('paymentMethod'),
                    tc('amount'),
                    tc('status'),
                  ],
                  rows: items.map((expense) => [
                    formatDate(expense.date),
                    categoryLabel(expense),
                    expense.description || '',
                    paymentLabel(expense.paymentMethod),
                    toNumber(expense.amount),
                    statusLabel(expense.status),
                  ]),
                  footerRow: ['', '', '', '', toNumber(periodTotal), ''],
                },
              ]}
            />
            <Button onClick={() => setAddOpen(true)} startIcon={<Plus className="h-4 w-4" />}>
              {t('addExpense')}
            </Button>
          </div>
        }
      />

      <PeriodFilter from={range.from} to={range.to} onChange={setRange}>
        <label className="space-y-1.5 text-sm">
          <span className="form-label">{t('category')}</span>
          <NativeSelect
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-w-44"
            aria-label={t('category')}
          >
            <option value="">{t('allCategories')}</option>
            {(categoriesQuery.data ?? []).map((c) => (
              <option key={c.key} value={c.key}>
                {locale === 'ar' ? c.labelAr : (c.labelEn ?? c.labelAr)}
              </option>
            ))}
          </NativeSelect>
        </label>
      </PeriodFilter>

      {expensesQuery.isLoading ? (
        <LoadingState />
      ) : expensesQuery.error ? (
        <ErrorState error={expensesQuery.error} onRetry={() => expensesQuery.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t('periodTotal')} value={money(periodTotal)} />
            <StatCard label={t('pendingTotal')} value={money(pendingTotal)} tone="warning" />
            <StatCard label={t('reversedTotal')} value={money(reversedTotal)} tone="error" />
            <StatCard label={t('count')} value={formatNumber(totals?.count ?? items.length)} />
          </div>

          {items.length === 0 ? (
            <EmptyState
              title={t('emptyTitle')}
              hint={t('emptyHint')}
              action={
                <Button onClick={() => setAddOpen(true)} startIcon={<Plus className="h-4 w-4" />}>
                  {t('addExpense')}
                </Button>
              }
            />
          ) : (
            <div className={tableWrapClass}>
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr className="border-b border-border-light">
                    <th className={thClass}>{tc('date')}</th>
                    <th className={thClass}>{t('category')}</th>
                    <th className={thClass}>{tc('description')}</th>
                    <th className={thClass}>{tc('paymentMethod')}</th>
                    <th className={thClass}>{tc('amount')}</th>
                    <th className={thClass}>{tc('status')}</th>
                    <th className={thClass}>{tc('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((expense) => (
                    <tr key={expense.id} className="border-b border-border-light last:border-0">
                      <td className={tdClass}>{formatDate(expense.date)}</td>
                      <td className={tdClass}>{categoryLabel(expense)}</td>
                      <td className={`${tdClass} text-text-secondary`}>
                        {expense.description || '—'}
                        {expense.warningAr ? (
                          <span className="mt-1 block text-xs font-medium text-warning-700 dark:text-warning-400">
                            {expense.warningAr}
                          </span>
                        ) : null}
                        {expense.reversalReason ? (
                          <span className="mt-1 block text-xs">
                            {tc('reason')}: {expense.reversalReason}
                          </span>
                        ) : null}
                      </td>
                      <td className={tdClass}>{paymentLabel(expense.paymentMethod)}</td>
                      <td className={`${tdClass} font-semibold`}>{money(expense.amount, expense.currency)}</td>
                      <td className={tdClass}>
                        <StatusBadge status={expense.status} label={statusLabel(expense.status)} />
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-2">
                          {isPending(expense) ? (
                            <>
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => approveMutation.mutate(expense.id)}
                                startIcon={<Check className="h-4 w-4" />}
                              >
                                {t('approve')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => rejectMutation.mutate(expense.id)}
                                startIcon={<X className="h-4 w-4" />}
                              >
                                {t('reject')}
                              </Button>
                            </>
                          ) : null}
                          {expense.status?.toUpperCase() === 'POSTED' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setReverseTarget(expense)}
                              startIcon={<RotateCcw className="h-4 w-4" />}
                            >
                              {tc('reverse')}
                            </Button>
                          ) : null}
                          {isPending(expense) ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => setDeleteTarget(expense)}
                              aria-label={tc('delete')}
                              startIcon={<Trash2 className="h-4 w-4" />}
                            >
                              {tc('delete')}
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

      <AddExpenseModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        categories={categoriesQuery.data ?? []}
        categoriesError={categoriesQuery.error}
        onCreated={invalidate}
      />
      <Modal
        isOpen={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={t('reverseConfirmTitle')}
        className="max-w-lg p-6"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{t('reverseConfirmMessage')}</p>
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{tc('reason')}</span>
            <Input
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              autoFocus
            />
          </label>
          {reverseReason.trim().length > 0 && reverseReason.trim().length < 3 ? (
            <p className="text-sm font-medium text-error-600">{tc('reasonRequired')}</p>
          ) : null}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setReverseTarget(null)} disabled={reverseMutation.isPending}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={() => reverseMutation.mutate()}
              isLoading={reverseMutation.isPending}
              disabled={reverseReason.trim().length < 3}
            >
              {t('reverseExpense')}
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title={t('deleteConfirmTitle')}
        message={t('deleteConfirmMessage')}
        confirmText={tc('delete')}
        cancelText={tc('cancel')}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}

function AddExpenseModal({
  isOpen,
  onClose,
  categories,
  categoriesError,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: { key: string; labelAr: string; labelEn?: string }[];
  categoriesError: unknown;
  onCreated: () => void;
}) {
  const t = useTranslations('financeOperations.expenses');
  const tc = useTranslations('financeOperations.common');
  const locale = useLocale();
  const paymentLabel = usePaymentMethodLabel();
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [description, setDescription] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [formError, setFormError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const createMutation = useMutation({
    mutationFn: () =>
      financeOperationsApi.createExpense({
        category: category || categories[0]?.key || '',
        amount: Number(amount),
        date,
        paymentMethod,
        description: description.trim() || undefined,
        requiresApproval,
        idempotencyKey,
      }),
    onSuccess: (response) => {
      toast.success(t('created'));
      if (response.data?.warningAr) toast.warning(response.data.warningAr);
      setIdempotencyKey(crypto.randomUUID());
      setAmount('');
      setDescription('');
      setRequiresApproval(false);
      setDate(todayISO());
      onCreated();
      onClose();
    },
    onError: (error) => setFormError(apiErrorMessage(error) ?? tc('errorTitle')),
  });

  const submit = () => {
    if (!(category || categories[0]?.key)) return setFormError(t('category') + ': ' + tc('required'));
    if (!amount || Number(amount) <= 0) return setFormError(tc('amountPositive'));
    if (!date) return setFormError(tc('date') + ': ' + tc('required'));
    setFormError('');
    createMutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setIdempotencyKey(crypto.randomUUID());
        onClose();
      }}
      title={t('addExpense')}
      className="max-w-lg p-6"
    >
      <div className="space-y-4">
        {categoriesError ? (
          <p className="rounded-xl border border-error-500 bg-error-50 p-3 text-sm text-text-primary dark:border-error-500/30 dark:bg-error-500/15">
            {apiErrorMessage(categoriesError) ?? tc('errorTitle')}
          </p>
        ) : null}
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{t('category')}</span>
          <NativeSelect
            value={category || categories[0]?.key || ''}
            onChange={(e) => setCategory(e.target.value)}
            autoFocus
          >
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {locale === 'ar' ? c.labelAr : (c.labelEn ?? c.labelAr)}
              </option>
            ))}
          </NativeSelect>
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
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-text-primary">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--color-primary)]"
            checked={requiresApproval}
            onChange={(e) => setRequiresApproval(e.target.checked)}
          />
          {t('requiresApproval')}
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
