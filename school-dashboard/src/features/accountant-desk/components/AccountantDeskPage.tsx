'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote, CalendarClock, Landmark, ReceiptText, Search, Truck, UserRound, Wallet,
} from 'lucide-react';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { Modal } from '@/components/ui/modal';
import { feesFinanceApi } from '@/lib/api/fees-finance';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import { useAuthStore } from '@/stores/auth-store';
import { formatMoney, roundMoney } from '@/features/fees-finance/components/finance-lookups';
import { ReceiptCard } from '@/features/fees-finance/components/CashierCollect';
import { accountantDeskApi, type DeskInvoice } from '../desk-api';

const CONTROL_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Manager'];
const idem = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
const errMsg = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

/**
 * مكتب المحاسب — شاشة واحدة.
 * Search a student (autofocus, Enter picks first) and finish everything
 * here: collect full/installment, sibling in one click, receipt print,
 * credit apply, waiver (control roles), wallet top-up, payment link,
 * quick expense, supplier pay and my day close — no module hopping.
 * Every number comes from the backend definitions; nothing is computed
 * into a second definition on the client.
 */
export default function AccountantDeskPage() {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const canWaive = (user?.roles || []).some((role) => CONTROL_ROLES.includes(role));

  const [tab, setTab] = useState<'collect' | 'expense' | 'supplier' | 'close'>('collect');
  const [studentId, setStudentId] = useState('');
  const [studentLabel, setStudentLabel] = useState('');
  const [searchEpoch, setSearchEpoch] = useState(0);
  const [invoiceId, setInvoiceId] = useState('');
  const [amountOverride, setAmountOverride] = useState<string | null>(null);
  const [method, setMethod] = useState('Cash');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [receiptPaymentId, setReceiptPaymentId] = useState('');
  const [modal, setModal] = useState<'credit' | 'waive' | 'wallet' | null>(null);
  const [modalAmount, setModalAmount] = useState('');
  const [modalReason, setModalReason] = useState('');
  const collectRef = useRef<() => void>(() => {});

  const todayQuery = useQuery({
    queryKey: ['accountant-desk', 'today'],
    queryFn: () => accountantDeskApi.today().then((res) => res.data),
  });
  const studentQuery = useQuery({
    queryKey: ['accountant-desk', 'student', studentId],
    enabled: Boolean(studentId),
    queryFn: () => accountantDeskApi.student(studentId).then((res) => res.data),
  });
  const receiptQuery = useQuery({
    queryKey: ['fees-finance', 'receipt', receiptPaymentId],
    enabled: Boolean(receiptPaymentId),
    queryFn: () => feesFinanceApi.getReceipt(receiptPaymentId).then((res) => res.data),
  });

  const desk = studentQuery.data;
  const currency = desk?.currency || todayQuery.data?.currency || undefined;
  const openInvoices = useMemo(
    () => (desk?.invoices || []).filter((invoice) => invoice.collectable),
    [desk],
  );
  const selectedInvoice: DeskInvoice | null =
    openInvoices.find((invoice) => invoice.id === invoiceId) || openInvoices[0] || null;
  const balance = selectedInvoice?.balanceAmount || 0;
  const dueNow = selectedInvoice?.dueNow || 0;
  const prefilled = selectedInvoice ? String(roundMoney(dueNow > 0 ? dueNow : balance)) : '';
  const amount = amountOverride ?? prefilled;
  const amountNumber = Number(amount);

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['accountant-desk'] });
    queryClient.invalidateQueries({ queryKey: ['fees-finance'] });
    queryClient.invalidateQueries({ queryKey: ['finance-expenses'] });
    queryClient.invalidateQueries({ queryKey: ['finance-purchases'] });
  }, [queryClient]);

  const pickStudent = useCallback((id: string, label?: string) => {
    setStudentId(id);
    setStudentLabel(label || '');
    setInvoiceId('');
    setAmountOverride(null);
    setError('');
    setNotice('');
    setTab('collect');
  }, []);

  const nextStudent = useCallback(() => {
    setStudentId('');
    setStudentLabel('');
    setInvoiceId('');
    setAmountOverride(null);
    setReceiptPaymentId('');
    setError('');
    setNotice('');
    setTab('collect');
    setSearchEpoch((epoch) => epoch + 1);
  }, []);

  const collectMutation = useMutation({
    mutationFn: () =>
      feesFinanceApi.postPayment({
        invoiceId: selectedInvoice!.id,
        studentId,
        amount: roundMoney(amountNumber),
        method: method as 'Cash' | 'Card' | 'Online' | 'BankTransfer',
        idempotencyKey: idem('desk_pay'),
      } as never),
    onSuccess: (response: any) => {
      setReceiptPaymentId(response.data?.id || '');
      setAmountOverride(null);
      setNotice(t('desk.successCollect'));
      invalidate();
    },
    onError: (err) => setError(errMsg(err, t('desk.error'))),
  });

  const collect = useCallback(() => {
    setError('');
    if (!selectedInvoice) return setError(t('desk.noDues'));
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) return setError(t('cashier.amount'));
    if (amountNumber > balance) return setError(t('cashier.amountExceeds'));
    collectMutation.mutate();
  }, [selectedInvoice, amountNumber, balance, collectMutation, t]);
  useEffect(() => { collectRef.current = collect; }, [collect]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F2') { event.preventDefault(); nextStudent(); }
      if (event.key === 'F4') { event.preventDefault(); nextStudent(); }
      if (event.ctrlKey && event.key === 'Enter') { event.preventDefault(); collectRef.current(); }
      if (event.ctrlKey && event.key.toLowerCase() === 'p' && receiptPaymentId) {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>('[data-desk-print] button')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextStudent, receiptPaymentId]);

  const modalMutation = useMutation({
    mutationFn: async () => {
      const value = Number(modalAmount);
      if (modal === 'credit') {
        return accountantDeskApi.applyCredit(studentId, {
          invoiceId: selectedInvoice!.id,
          amount: value > 0 ? roundMoney(value) : undefined,
          idempotencyKey: idem('desk_credit'),
        });
      }
      if (modal === 'waive') {
        return feesFinanceApi.waiveInvoiceBalance(selectedInvoice!.id, {
          amount: roundMoney(value),
          reason: modalReason.trim(),
        } as never);
      }
      // wallet
      let walletId = desk?.wallet?.id;
      if (!walletId) {
        const created: any = await accountantDeskApi.createWallet(studentId);
        walletId = created.data?.id;
      }
      return accountantDeskApi.topUpWallet(walletId!, roundMoney(value), idem('desk_wallet'));
    },
    onSuccess: () => {
      setNotice(
        modal === 'credit' ? t('desk.successCredit')
          : modal === 'wallet' ? t('desk.successWallet') : t('desk.successCollect'),
      );
      setModal(null);
      setModalAmount('');
      setModalReason('');
      setAmountOverride(null);
      invalidate();
    },
    onError: (err) => setError(errMsg(err, t('desk.error'))),
  });

  const linkMutation = useMutation({
    mutationFn: () =>
      feesFinanceApi.createCheckoutSession({
        studentId,
        invoiceIds: [selectedInvoice!.id],
        amount: roundMoney(amountNumber > 0 ? amountNumber : dueNow || balance),
        currency,
        idempotencyKey: idem('desk_link'),
      }),
    onSuccess: () => setNotice(t('desk.linkCreated')),
    onError: (err) => setError(errMsg(err, t('desk.linkUnavailable'))),
  });

  const loadStudents = useMemo(
    () => async (search: string) => {
      const rows = (await accountantDeskApi.searchStudents(search)).data || [];
      return rows.map((row) => ({
        value: row.id,
        label: (locale.startsWith('ar') && row.nameAr) || row.name,
        description: [row.studentCode, row.gradeName, row.className].filter(Boolean).join(' · '),
      }));
    },
    [locale],
  );
  const today = todayQuery.data;
  const studentName = desk
    ? (locale.startsWith('ar') && desk.student.nameAr) || desk.student.name
    : '';

  const stat = (label: string, value: string, sub?: string) => (
    <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
      <p className='text-xs text-text-secondary'>{label}</p>
      <p className='text-xl font-semibold text-text-primary'>{value}</p>
      {sub ? <p className='text-xs text-text-secondary'>{sub}</p> : null}
    </div>
  );

  const chip = (label: string, value: number) => (
    <button
      key={label}
      type='button'
      disabled={value <= 0}
      onClick={() => setAmountOverride(String(roundMoney(value)))}
      className='min-h-11 rounded-full border border-border-light bg-surface-tertiary px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-primary hover:text-primary disabled:opacity-40'
    >
      {label}: {formatMoney(locale, value, currency)}
    </button>
  );

  return (
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3'>
        <div className='flex items-start gap-3'>
          <span className='rounded-xl bg-emerald-500/10 p-2 text-emerald-600'>
            <Landmark className='h-5 w-5' />
          </span>
          <div>
            <h2 className='text-lg font-semibold text-text-primary'>{t('desk.title')}</h2>
            <p className='text-sm text-text-secondary'>{t('desk.hint')}</p>
            <p className='mt-1 text-xs text-text-muted'>{t('desk.shortcuts')}</p>
          </div>
        </div>
        <div className='flex flex-wrap gap-2' role='tablist'>
          {(['collect', 'expense', 'supplier', 'close'] as const).map((key) => (
            <button
              key={key}
              type='button'
              role='tab'
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                tab === key
                  ? 'bg-primary text-white'
                  : 'border border-border-light bg-surface-tertiary text-text-primary hover:border-primary'
              }`}
            >
              {t(`desk.tabs.${key}`)}
            </button>
          ))}
        </div>
      </div>

      {todayQuery.isLoading ? (
        <p className='text-sm text-text-secondary'>{t('desk.loading')}</p>
      ) : todayQuery.isError ? (
        <Alert variant='error' title={t('desk.error')} message={errMsg(todayQuery.error, t('desk.error'))} />
      ) : today ? (
        <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'>
          {stat(t('desk.collectedToday'), formatMoney(locale, today.collectedTodayNet, currency))}
          {stat(t('desk.overdue'), formatMoney(locale, today.overdueTotal, currency),
            `${today.overdueStudents} ${t('desk.studentsCount')}`)}
          {stat(t('desk.dueToday'), formatMoney(locale, today.dueTodayTotal, currency))}
          {stat(t('desk.expensesToday'), formatMoney(locale, today.expensesToday, currency))}
          {stat(t('desk.myExpectedCash'),
            today.myExpectedCash == null ? '—' : formatMoney(locale, today.myExpectedCash, currency))}
        </div>
      ) : null}

      {error ? <div className='mt-3'><Alert variant='error' title={t('desk.error')} message={error} /></div> : null}
      {notice ? <div className='mt-3'><Alert variant='success' title={notice} message='' /></div> : null}

      {tab === 'expense' ? (
        <QuickExpense onDone={() => { setNotice(t('desk.successExpense')); invalidate(); }} onError={setError} />
      ) : tab === 'supplier' ? (
        <SupplierPay onDone={() => { setNotice(t('desk.successSupplier')); invalidate(); }} onError={setError} />
      ) : tab === 'close' ? (
        <DayClosePanel today={today} onDone={() => { setNotice(t('desk.successClose')); invalidate(); }} onError={setError} />
      ) : (
        <div className='mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]'>
          <div>
            <div className='flex flex-wrap items-end gap-3'>
              <div className='min-w-72 flex-1'>
                <AsyncFilterCombobox
                  key={searchEpoch}
                  label={t('desk.searchStudent')}
                  value={studentId}
                  valueLabel={studentLabel}
                  placeholder={t('desk.searchHint')}
                  searchPlaceholder={t('desk.searchStudent')}
                  onChange={(value, option) => pickStudent(value, option?.label)}
                  loadOptions={loadStudents}
                  minChars={0}
                  debounceMs={200}
                  autoFocus={!studentId}
                  enterPicksFirst
                />
              </div>
              {studentId ? (
                <Button variant='outline' onClick={nextStudent} className='min-h-11'>
                  {t('desk.nextStudent')} (F4)
                </Button>
              ) : null}
            </div>

            {!studentId ? (
              <p className='mt-4 flex items-center gap-2 text-sm text-text-secondary'>
                <Search className='h-4 w-4' /> {t('desk.pickStudent')}
              </p>
            ) : studentQuery.isLoading ? (
              <p className='mt-4 text-sm text-text-secondary'>{t('desk.loading')}</p>
            ) : studentQuery.isError ? (
              <div className='mt-4'>
                <Alert variant='error' title={t('desk.error')} message={errMsg(studentQuery.error, t('desk.error'))} />
                <Button variant='outline' className='mt-2 min-h-11' onClick={() => studentQuery.refetch()}>
                  {t('desk.retry')}
                </Button>
              </div>
            ) : desk ? (
              <>
                <div className='mt-4 flex flex-wrap items-center gap-2'>
                  <UserRound className='h-5 w-5 text-emerald-600' />
                  <span className='text-base font-semibold text-text-primary'>{studentName}</span>
                  <span className='text-sm text-text-secondary'>
                    {desk.student.studentCode}
                    {desk.student.gradeName ? ` · ${desk.student.gradeName}` : ''}
                    {desk.student.className ? ` · ${desk.student.className}` : ''}
                  </span>
                </div>
                <div className='mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
                  {stat(t('desk.outstanding'), formatMoney(locale, desk.student.outstanding, currency))}
                  {stat(t('desk.overdue'), formatMoney(locale, desk.student.overdue, currency))}
                  {stat(t('desk.dueToday'), formatMoney(locale, desk.student.dueToday, currency))}
                  {stat(t('desk.creditBalance'), formatMoney(locale, desk.student.creditBalance, currency),
                    desk.wallet
                      ? `${t('desk.wallet')}: ${formatMoney(locale, desk.wallet.balance, currency)}${desk.wallet.isFrozen ? ` (${t('desk.frozen')})` : ''}`
                      : undefined)}
                </div>

                {desk.siblings.length ? (
                  <div className='mt-4'>
                    <p className='mb-2 text-sm font-medium text-text-primary'>{t('desk.siblings')}</p>
                    <div className='flex flex-wrap gap-2'>
                      {desk.siblings.map((sibling) => (
                        <button
                          key={sibling.studentId}
                          type='button'
                          onClick={() => pickStudent(sibling.studentId,
                            (locale.startsWith('ar') && sibling.nameAr) || sibling.name)}
                          className='min-h-11 rounded-xl border border-border-light bg-surface-tertiary px-4 py-2 text-start text-sm transition-colors hover:border-primary'
                        >
                          <span className='font-medium text-text-primary'>
                            {(locale.startsWith('ar') && sibling.nameAr) || sibling.name}
                          </span>
                          <span className='ms-2 text-text-secondary'>
                            {formatMoney(locale, sibling.outstanding, currency)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {openInvoices.length === 0 ? (
                  <p className='mt-4 text-sm font-medium text-emerald-700'>{t('desk.noDues')}</p>
                ) : (
                  <>
                    <div className='mt-4 space-y-2'>
                      {openInvoices.map((invoice) => {
                        const active = selectedInvoice?.id === invoice.id;
                        return (
                          <button
                            key={invoice.id}
                            type='button'
                            onClick={() => { setInvoiceId(invoice.id); setAmountOverride(null); }}
                            className={`block w-full rounded-xl border p-3 text-start transition-colors ${
                              active ? 'border-primary bg-primary/5' : 'border-border-light hover:bg-surface-tertiary'
                            }`}
                          >
                            <span className='flex flex-wrap items-center justify-between gap-2'>
                              <span className='font-semibold text-text-primary'>
                                {invoice.title || invoice.invoiceNumber}
                                {invoice.isActivity ? (
                                  <span className='ms-2 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-700'>
                                    {t('desk.activityFee')}
                                  </span>
                                ) : null}
                                <span className='ms-2 text-xs font-normal text-text-secondary'>{invoice.invoiceNumber}</span>
                              </span>
                              <span className='font-semibold'>
                                {t('desk.balance')}: {formatMoney(locale, invoice.balanceAmount, invoice.currency)}
                              </span>
                            </span>
                            {invoice.installments.some((row) => row.balance > 0) ? (
                              <span className='mt-2 flex flex-wrap gap-1.5'>
                                {invoice.installments.filter((row) => row.balance > 0).map((row) => (
                                  <span
                                    key={row.id}
                                    className={`rounded-full px-2 py-1 text-xs ${
                                      row.isOverdue
                                        ? 'bg-red-500/10 font-semibold text-red-700'
                                        : row.isDueToday
                                          ? 'bg-amber-500/10 font-semibold text-amber-700'
                                          : 'bg-surface-tertiary text-text-secondary'
                                    }`}
                                  >
                                    {t('cashier.installmentN', { n: row.sequenceNo })}:{' '}
                                    {formatMoney(locale, row.balance, invoice.currency)} ·{' '}
                                    {new Date(row.dueDate).toLocaleDateString(locale)}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    <div className='mt-4 flex flex-wrap gap-2'>
                      {chip(t('desk.full'), balance)}
                      {chip(t('desk.installment'), dueNow)}
                      {chip(t('desk.half'), roundMoney(balance / 2))}
                    </div>
                    <div className='mt-4 grid gap-3 sm:grid-cols-2'>
                      <div>
                        <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.amount')}</p>
                        <Input
                          type='number' min='0' step='0.01' inputMode='decimal'
                          value={amount}
                          onChange={(event) => setAmountOverride(event.target.value)}
                          onKeyDown={(event) => { if (event.key === 'Enter') collect(); }}
                        />
                      </div>
                      <Select
                        label={t('desk.method')}
                        value={method}
                        onChange={setMethod}
                        options={[
                          { value: 'Cash', label: t('payments.methods.cash') },
                          { value: 'Card', label: t('payments.methods.card') },
                          { value: 'Online', label: t('payments.methods.online') },
                          { value: 'BankTransfer', label: t('payments.methods.bankTransfer') },
                        ]}
                      />
                    </div>
                    <div className='mt-4 flex flex-wrap gap-2'>
                      <Button
                        disabled={collectMutation.isPending || !selectedInvoice || !(amountNumber > 0)}
                        onClick={collect}
                        className='min-h-11 px-8 text-base'
                      >
                        <Banknote className='me-2 h-5 w-5' />
                        {t('desk.collect')}
                        {amountNumber > 0 ? ` · ${formatMoney(locale, amountNumber, currency)}` : ''}
                      </Button>
                      {desk.student.creditBalance > 0 ? (
                        <Button variant='outline' className='min-h-11' onClick={() => {
                          setModalAmount(String(roundMoney(Math.min(desk.student.creditBalance, balance))));
                          setModal('credit');
                        }}>
                          {t('desk.applyCredit')}
                        </Button>
                      ) : null}
                      {canWaive ? (
                        <Button variant='outline' className='min-h-11' onClick={() => { setModalAmount(''); setModal('waive'); }}>
                          {t('desk.waive')}
                        </Button>
                      ) : null}
                      <Button variant='outline' className='min-h-11' onClick={() => { setModalAmount(''); setModal('wallet'); }}>
                        <Wallet className='me-2 h-4 w-4' /> {t('desk.topUpWallet')}
                      </Button>
                      <Button
                        variant='outline' className='min-h-11'
                        disabled={linkMutation.isPending}
                        onClick={() => linkMutation.mutate()}
                      >
                        {t('desk.paymentLink')}
                      </Button>
                    </div>
                    <p className='mt-2 text-xs text-text-muted'>{t('desk.reminderNote')}</p>
                  </>
                )}

                <div className='mt-5'>
                  <p className='mb-2 flex items-center gap-2 text-sm font-medium text-text-primary'>
                    <ReceiptText className='h-4 w-4' /> {t('desk.recentPayments')}
                  </p>
                  {desk.recentPayments.length === 0 ? (
                    <p className='text-sm text-text-secondary'>{t('desk.noPayments')}</p>
                  ) : (
                    <ul className='space-y-1 text-sm text-text-secondary'>
                      {desk.recentPayments.map((payment) => (
                        <li key={payment.id} className='flex flex-wrap justify-between gap-2 rounded-lg bg-surface-tertiary px-3 py-2'>
                          <span>{new Date(payment.paymentDate).toLocaleDateString(locale)}
                            {payment.receiptNumber ? ` · ${payment.receiptNumber}` : ''}</span>
                          <span className='font-medium text-text-primary'>
                            {formatMoney(locale, payment.netAmount, currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : null}

            {receiptQuery.data ? (
              <div data-desk-print>
                <ReceiptCard receipt={receiptQuery.data} />
              </div>
            ) : null}
          </div>

          <aside className='rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <p className='mb-3 flex items-center gap-2 font-semibold text-text-primary'>
              <CalendarClock className='h-5 w-5 text-amber-600' /> {t('desk.queueTitle')}
            </p>
            {!today || today.queue.length === 0 ? (
              <p className='text-sm text-text-secondary'>{t('desk.queueEmpty')}</p>
            ) : (
              <ul className='space-y-2'>
                {today.queue.map((row) => (
                  <li key={row.studentId}>
                    <button
                      type='button'
                      onClick={() => pickStudent(row.studentId,
                        (locale.startsWith('ar') && row.nameAr) || row.name)}
                      className='block w-full rounded-xl border border-border-light bg-surface-primary p-3 text-start transition-colors hover:border-primary'
                    >
                      <span className='block truncate text-sm font-medium text-text-primary'>
                        {(locale.startsWith('ar') && row.nameAr) || row.name}
                      </span>
                      <span className='mt-1 flex flex-wrap gap-2 text-xs'>
                        {row.overdue > 0 ? (
                          <span className='rounded-full bg-red-500/10 px-2 py-0.5 font-semibold text-red-700'>
                            {t('desk.overdue')}: {formatMoney(locale, row.overdue, currency)}
                          </span>
                        ) : null}
                        {row.dueToday > 0 ? (
                          <span className='rounded-full bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700'>
                            {t('desk.dueToday')}: {formatMoney(locale, row.dueToday, currency)}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      <Modal
        isOpen={modal !== null}
        onClose={() => setModal(null)}
        title={modal === 'credit' ? t('desk.applyCredit') : modal === 'waive' ? t('desk.waive') : t('desk.topUpWallet')}
      >
        <div className='space-y-3 p-1'>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>
              {modal === 'waive' ? t('desk.waiveAmount') : t('desk.amount')}
            </p>
            <Input
              type='number' min='0' step='0.01' inputMode='decimal' autoFocus
              value={modalAmount}
              onChange={(event) => setModalAmount(event.target.value)}
            />
          </div>
          {modal === 'waive' ? (
            <div>
              <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.reason')}</p>
              <Input value={modalReason} onChange={(event) => setModalReason(event.target.value)} />
            </div>
          ) : null}
          <div className='flex gap-2'>
            <Button
              className='min-h-11 px-6'
              disabled={modalMutation.isPending || !(Number(modalAmount) > 0) || (modal === 'waive' && !modalReason.trim())}
              onClick={() => modalMutation.mutate()}
            >
              {t('desk.save')}
            </Button>
            <Button variant='outline' className='min-h-11' onClick={() => setModal(null)}>
              {t('desk.cancel')}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function QuickExpense({ onDone, onError }: { onDone: () => void; onError: (m: string) => void }) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const categoriesQuery = useQuery({
    queryKey: ['finance-expense-categories'],
    queryFn: () => financeOperationsApi.listExpenseCategories().then((res) => res.data.items || []),
  });
  const categories = categoriesQuery.data || [];
  const effectiveCategory = category || categories[0]?.key || '';
  const mutation = useMutation({
    mutationFn: () =>
      financeOperationsApi.createExpense({
        category: effectiveCategory,
        amount: roundMoney(Number(amount)),
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: 'CASH',
        description: description.trim() || undefined,
        idempotencyKey: idem('desk_expense'),
      }),
    onSuccess: () => { setAmount(''); setDescription(''); onDone(); },
    onError: (err) => onError(errMsg(err, t('desk.error'))),
  });
  return (
    <div className='mt-5 max-w-2xl'>
      <div className='grid gap-3 sm:grid-cols-3'>
        <Select
          label={t('desk.expenseCategory')}
          value={effectiveCategory}
          onChange={setCategory}
          options={categories.map((row) => ({
            value: row.key,
            label: locale.startsWith('ar') ? row.labelAr : row.labelEn || row.labelAr,
          }))}
        />
        <div>
          <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.amount')}</p>
          <Input type='number' min='0' step='0.01' inputMode='decimal' autoFocus value={amount}
            onChange={(event) => setAmount(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && Number(amount) > 0) mutation.mutate(); }} />
        </div>
        <div>
          <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.reason')}</p>
          <Input value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
      </div>
      <Button className='mt-4 min-h-11 px-8' disabled={mutation.isPending || !(Number(amount) > 0) || !effectiveCategory}
        onClick={() => mutation.mutate()}>
        {t('desk.expenseSave')}
      </Button>
    </div>
  );
}

function SupplierPay({ onDone, onError }: { onDone: () => void; onError: (m: string) => void }) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const [supplierId, setSupplierId] = useState('');
  const [supplierLabel, setSupplierLabel] = useState('');
  const [amountOverride, setAmountOverride] = useState<string | null>(null);
  const suppliersQuery = useQuery({
    queryKey: ['finance-suppliers'],
    queryFn: () => financeOperationsApi.listSuppliers().then((res) => res.data.items || []),
  });
  const purchasesQuery = useQuery({
    queryKey: ['finance-purchases', 'desk'],
    queryFn: () => financeOperationsApi.listPurchases({}).then((res) => (res.data as any).items || res.data || []),
  });
  const suppliers = (suppliersQuery.data || []).filter((row: any) => Number(row.unpaidTotal || 0) > 0);
  const supplier = suppliers.find((row: any) => row.id === supplierId) || suppliers[0] || null;
  const outstanding = Number(supplier?.unpaidTotal || 0);
  const amount = amountOverride ?? (outstanding > 0 ? String(roundMoney(outstanding)) : '');
  const mutation = useMutation({
    mutationFn: async () => {
      // Pay oldest received purchases first until the amount is covered.
      let remaining = roundMoney(Number(amount));
      const open = (purchasesQuery.data || [])
        .filter((row: any) => row.supplierId === supplier.id && Number(row.outstandingAmount || 0) > 0)
        .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
      if (!open.length) throw new Error(t('desk.error'));
      for (const purchase of open) {
        if (remaining <= 0) break;
        const pay = Math.min(remaining, Number(purchase.outstandingAmount));
        await financeOperationsApi.payPurchase(purchase.id, {
          amount: roundMoney(pay), paymentMethod: 'CASH', idempotencyKey: idem('desk_supplier'),
        });
        remaining = roundMoney(remaining - pay);
      }
    },
    onSuccess: () => { setAmountOverride(null); onDone(); },
    onError: (err) => onError(errMsg(err, t('desk.error'))),
  });
  const loadSuppliers = useMemo(
    () => async (search: string) => {
      const rows = (await financeOperationsApi.listSuppliers(search)).data.items || [];
      return rows
        .filter((row: any) => Number(row.unpaidTotal || 0) > 0)
        .map((row: any) => ({
          value: row.id,
          label: row.name,
          description: `${t('desk.supplierOutstanding')}: ${formatMoney(locale, Number(row.unpaidTotal || 0))}`,
        }));
    },
    [locale, t],
  );
  return (
    <div className='mt-5 max-w-2xl'>
      <p className='mb-3 flex items-center gap-2 font-semibold text-text-primary'>
        <Truck className='h-5 w-5 text-amber-600' /> {t('desk.supplierPay')}
      </p>
      {suppliersQuery.isLoading ? (
        <p className='text-sm text-text-secondary'>{t('desk.loading')}</p>
      ) : suppliers.length === 0 ? (
        <p className='text-sm text-text-secondary'>{t('desk.queueEmpty')}</p>
      ) : (
        <>
          <AsyncFilterCombobox
            label={t('desk.supplierPay')}
            value={supplier?.id || ''}
            valueLabel={supplierLabel || supplier?.name || ''}
            placeholder={t('desk.supplierPay')}
            searchPlaceholder={t('desk.supplierPay')}
            onChange={(value, option) => { setSupplierId(value); setSupplierLabel(option?.label || ''); setAmountOverride(null); }}
            loadOptions={loadSuppliers}
            minChars={0}
            debounceMs={200}
          />
          <p className='mt-3 text-sm text-text-secondary'>
            {t('desk.supplierOutstanding')}:{' '}
            <span className='font-semibold text-text-primary'>{formatMoney(locale, outstanding)}</span>
          </p>
          <div className='mt-3 max-w-xs'>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.amount')}</p>
            <Input type='number' min='0' step='0.01' inputMode='decimal' value={amount}
              onChange={(event) => setAmountOverride(event.target.value)} />
          </div>
          <Button className='mt-4 min-h-11 px-8'
            disabled={mutation.isPending || !supplier || !(Number(amount) > 0) || Number(amount) > outstanding}
            onClick={() => mutation.mutate()}>
            {t('desk.pay')} · {formatMoney(locale, Number(amount) || 0)}
          </Button>
        </>
      )}
    </div>
  );
}

function DayClosePanel({ today, onDone, onError }: {
  today: any; onDone: () => void; onError: (m: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const [counted, setCounted] = useState('');
  const close = today?.myDayClose;
  const expected = close?.expectedCashTotal ?? today?.myExpectedCash ?? 0;
  const difference = counted === '' ? null : roundMoney(Number(counted) - expected);
  const mutation = useMutation({
    mutationFn: () =>
      feesFinanceApi.closeDay({ date: today.date } as never),
    onSuccess: onDone,
    onError: (err) => onError(errMsg(err, t('desk.error'))),
  });
  if (!today) return <p className='mt-5 text-sm text-text-secondary'>{t('desk.loading')}</p>;
  return (
    <div className='mt-5 max-w-2xl'>
      <p className='mb-3 font-semibold text-text-primary'>{t('desk.dayClose')} · {today.date}</p>
      <div className='grid gap-3 sm:grid-cols-3'>
        <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
          <p className='text-xs text-text-secondary'>{t('desk.collectedToday')}</p>
          <p className='text-xl font-semibold'>{formatMoney(locale, today.collectedTodayNet, today.currency || undefined)}</p>
        </div>
        <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
          <p className='text-xs text-text-secondary'>{t('desk.expensesToday')}</p>
          <p className='text-xl font-semibold'>{formatMoney(locale, today.expensesToday, today.currency || undefined)}</p>
        </div>
        <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
          <p className='text-xs text-text-secondary'>{t('desk.myExpectedCash')}</p>
          <p className='text-xl font-semibold'>{formatMoney(locale, expected, today.currency || undefined)}</p>
        </div>
      </div>
      {close?.alreadyClosed ? (
        <p className='mt-4 text-sm font-medium text-emerald-700'>{t('desk.closed')}</p>
      ) : (
        <>
          <div className='mt-4 max-w-xs'>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('desk.countedCash')}</p>
            <Input type='number' step='0.01' inputMode='decimal' value={counted}
              onChange={(event) => setCounted(event.target.value)} />
          </div>
          {difference != null ? (
            <p className={`mt-2 text-sm font-medium ${difference === 0 ? 'text-emerald-700' : 'text-red-700'}`}>
              {t('desk.difference')}: {formatMoney(locale, difference, today.currency || undefined)}
            </p>
          ) : null}
          <Button className='mt-4 min-h-11 px-8' disabled={mutation.isPending}
            onClick={() => { if (window.confirm(t('desk.confirmClose'))) mutation.mutate(); }}>
            {t('desk.closeDay')}
          </Button>
        </>
      )}
    </div>
  );
}
