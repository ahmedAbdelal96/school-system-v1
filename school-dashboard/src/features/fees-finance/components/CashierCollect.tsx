'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { feesFinanceApi } from '@/lib/api/fees-finance';
import { feesFinanceKeys, usePostPayment } from '@/lib/api/hooks/use-fees-finance';
import type { FeeInvoice, FeeReceipt } from '@/types/fees-finance';
import { formatMoney, loadStudentOptions, roundMoney } from './finance-lookups';
import { PrintButton, PrintTable } from '@/features/printing';

function idempotencyKey() {
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function openInstallments(invoice?: FeeInvoice | null) {
  return [...(invoice?.installments || [])]
    .filter((row) => row.balance > 0)
    .sort((a, b) => a.sequenceNo - b.sequenceNo);
}

/** Installments whose due date already arrived; what the parent owes today. */
function dueNowAmount(invoice?: FeeInvoice | null) {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return roundMoney(
    openInstallments(invoice)
      .filter((row) => new Date(row.dueDate) <= today)
      .reduce((sum, row) => sum + row.balance, 0),
  );
}

function nextInstallmentAmount(invoice?: FeeInvoice | null) {
  const due = dueNowAmount(invoice);
  if (due > 0) return due;
  return openInstallments(invoice)[0]?.balance || 0;
}

function isCollectable(invoice: FeeInvoice) {
  return (
    invoice.balanceAmount > 0 &&
    invoice.status !== 'Paid' &&
    !invoice.lifecycle?.isLocked &&
    !invoice.lifecycle?.isVoided
  );
}

/**
 * Cashier: student combobox (server search) -> open dues shown with
 * installments -> amount prefilled with the due installment (or the
 * full remaining balance) -> collect -> printable receipt.
 * Full collection is: pick student, press collect, press print.
 */
export default function CashierCollect({ onCollected }: { onCollected?: (paymentId: string) => void }) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const [studentId, setStudentId] = useState('');
  const [studentLabel, setStudentLabel] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [amountOverride, setAmountOverride] = useState<string | null>(null);
  const [method, setMethod] = useState('Cash');
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [receiptPaymentId, setReceiptPaymentId] = useState('');

  const loadStudents = useMemo(() => loadStudentOptions(locale), [locale]);
  const invoicesQuery = useQuery({
    queryKey: [...feesFinanceKeys.all, 'cashier-dues', studentId],
    enabled: Boolean(studentId),
    queryFn: async () => {
      const rows: FeeInvoice[] = [];
      let page = 1;
      for (;;) {
        const response = await feesFinanceApi.listInvoices({ page, limit: 50, studentId });
        rows.push(...(response.data.data || []));
        if (page >= (response.data.totalPages || 1)) break;
        page += 1;
      }
      return rows;
    },
  });
  const postPayment = usePostPayment();
  const receiptQuery = useQuery({
    queryKey: ['fees-finance', 'receipt', receiptPaymentId],
    queryFn: () => feesFinanceApi.getReceipt(receiptPaymentId).then((res) => res.data),
    enabled: Boolean(receiptPaymentId),
  });

  const openInvoices = useMemo(
    () => (studentId ? (invoicesQuery.data || []).filter(isCollectable) : []),
    [invoicesQuery.data, studentId],
  );
  const selectedInvoice = openInvoices.find((row) => row.id === invoiceId) || openInvoices[0] || null;
  const currency = selectedInvoice?.currency || openInvoices[0]?.currency;
  const totalDue = roundMoney(openInvoices.reduce((sum, row) => sum + row.balanceAmount, 0));
  const totalDueNow = roundMoney(openInvoices.reduce((sum, row) => sum + dueNowAmount(row), 0));
  const balance = selectedInvoice?.balanceAmount || 0;
  const installmentAmount = nextInstallmentAmount(selectedInvoice);
  // Prefilled with the due installment (or full balance) until edited.
  const prefilledAmount = selectedInvoice
    ? String(roundMoney(installmentAmount > 0 ? installmentAmount : selectedInvoice.balanceAmount))
    : '';
  const amount = amountOverride ?? prefilledAmount;
  const setAmount = (value: string) => setAmountOverride(value);
  const amountNumber = Number(amount);

  const pickStudent = (value: string, option?: { label: string }) => {
    setStudentId(value);
    setStudentLabel(option?.label || '');
    setInvoiceId('');
    setAmountOverride(null);
    setError('');
    setReceiptPaymentId('');
  };

  const pickInvoice = (invoice: FeeInvoice) => {
    setInvoiceId(invoice.id);
    setError('');
  };

  const collect = () => {
    setError('');
    if (!selectedInvoice) return setError(t('cashier.selectInvoice'));
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) return setError(t('cashier.amount'));
    if (amountNumber > balance) return setError(t('cashier.amountExceeds'));
    postPayment.mutate(
      {
        invoiceId: selectedInvoice.id,
        studentId: selectedInvoice.studentId,
        amount: roundMoney(amountNumber),
        method: method as 'Cash' | 'Card' | 'Online' | 'BankTransfer',
        idempotencyKey: idempotencyKey(),
        referenceNo: referenceNo.trim() || undefined,
        note: note.trim() || undefined,
      },
      {
        onSuccess: (response) => {
          const paymentId = (response.data as { id?: string })?.id || '';
          setReceiptPaymentId(paymentId);
          setReferenceNo('');
          setNote('');
                if (paymentId) onCollected?.(paymentId);
        },
        onError: (err: any) =>
          setError(err?.response?.data?.message || err?.message || t('states.errorTitle')),
      },
    );
  };

  const chip = (label: string, value: number) => (
    <button
      key={label}
      type='button'
      disabled={value <= 0}
      onClick={() => setAmount(String(roundMoney(value)))}
      className='min-h-11 rounded-full border border-border-light bg-surface-tertiary px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-primary hover:text-primary disabled:opacity-40'
    >
      {label}: {formatMoney(locale, value, currency)}
    </button>
  );

  return (
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
      <div className='mb-4 flex items-start gap-3'>
        <span className='rounded-xl bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400'>
          <Wallet className='h-5 w-5' />
        </span>
        <div>
          <h2 className='text-lg font-semibold text-text-primary'>{t('cashier.title')}</h2>
          <p className='text-sm text-text-secondary'>{t('cashier.hint')}</p>
        </div>
      </div>

      <div className='max-w-xl'>
        <AsyncFilterCombobox
          label={t('cashier.student')}
          value={studentId}
          valueLabel={studentLabel}
          placeholder={t('common.select')}
          searchPlaceholder={t('cashier.studentSearch')}
          onChange={pickStudent}
          loadOptions={loadStudents}
          minChars={0}
          debounceMs={250}
        />
      </div>

      {error ? (
        <div className='mt-3'>
          <Alert variant='error' title={t('states.errorTitle')} message={error} />
        </div>
      ) : null}

      {!studentId ? (
        <p className='mt-4 text-sm text-text-secondary'>{t('cashier.chooseStudent')}</p>
      ) : invoicesQuery.isLoading ? (
        <p className='mt-4 text-sm text-text-secondary'>{t('states.loadingMessage')}</p>
      ) : openInvoices.length === 0 ? (
        <p className='mt-4 text-sm font-medium text-success-dark'>{t('cashier.noDues')}</p>
      ) : (
        <>
          <div className='mt-4 grid gap-3 sm:grid-cols-2'>
            <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
              <p className='text-xs text-text-secondary'>{t('cashier.totalDue')}</p>
              <p className='text-xl font-semibold'>{formatMoney(locale, totalDue, currency)}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
              <p className='text-xs text-text-secondary'>{t('cashier.dueNow')}</p>
              <p className='text-xl font-semibold'>{formatMoney(locale, totalDueNow, currency)}</p>
            </div>
          </div>

          <div className='mt-4 space-y-2'>
            {openInvoices.map((invoice) => {
              const active = selectedInvoice?.id === invoice.id;
              const due = dueNowAmount(invoice);
              return (
                <button
                  key={invoice.id}
                  type='button'
                  onClick={() => pickInvoice(invoice)}
                  className={`block w-full rounded-xl border p-3 text-start transition-colors ${
                    active
                      ? 'border-primary bg-primary/5'
                      : 'border-border-light bg-surface-primary hover:bg-surface-tertiary'
                  }`}
                >
                  <span className='flex flex-wrap items-center justify-between gap-2'>
                    <span className='font-semibold text-text-primary'>
                      {invoice.title || invoice.invoiceNumber}
                      <span className='ms-2 text-xs font-normal text-text-secondary'>{invoice.invoiceNumber}</span>
                      {invoice.status === 'Overdue' ? (
                        <span className='ms-2 rounded-full bg-error-dark/10 px-2 py-0.5 text-xs font-semibold text-error-dark'>
                          {t('cashier.overdue')}
                        </span>
                      ) : null}
                    </span>
                    <span className='font-semibold'>
                      {t('cashier.balance')}: {formatMoney(locale, invoice.balanceAmount, invoice.currency)}
                    </span>
                  </span>
                  {openInstallments(invoice).length ? (
                    <span className='mt-2 flex flex-wrap gap-1.5'>
                      {openInstallments(invoice).map((row) => (
                        <span
                          key={row.id}
                          className='rounded-full bg-surface-tertiary px-2 py-1 text-xs text-text-secondary'
                        >
                          {t('cashier.installmentN', { n: row.sequenceNo })}:{' '}
                          {formatMoney(locale, row.balance, invoice.currency)} ·{' '}
                          {new Date(row.dueDate).toLocaleDateString(locale)}
                        </span>
                      ))}
                      {due > 0 ? (
                        <span className='rounded-full bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400'>
                          {t('cashier.dueNow')}: {formatMoney(locale, due, invoice.currency)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className='mt-4 flex flex-wrap gap-2'>
            {chip(t('cashier.full'), balance)}
            {chip(t('cashier.nextInstallment'), installmentAmount)}
            {chip(t('cashier.half'), roundMoney(balance / 2))}
          </div>

          <div className='mt-4 grid gap-3 md:grid-cols-4'>
            <div>
              <p className='mb-1 text-sm font-medium text-text-primary'>{t('cashier.amount')}</p>
              <Input
                type='number'
                min='0'
                step='0.01'
                inputMode='decimal'
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <Select
              label={t('cashier.method')}
              value={method}
              onChange={setMethod}
              options={[
                { value: 'Cash', label: t('payments.methods.cash') },
                { value: 'Card', label: t('payments.methods.card') },
                { value: 'Online', label: t('payments.methods.online') },
                { value: 'BankTransfer', label: t('payments.methods.bankTransfer') },
              ]}
            />
            <div>
              <p className='mb-1 text-sm font-medium text-text-primary'>{t('cashier.referenceNo')}</p>
              <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
            </div>
            <div>
              <p className='mb-1 text-sm font-medium text-text-primary'>{t('cashier.note')}</p>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>

          <div className='mt-4'>
            <Button
              disabled={postPayment.isPending || !selectedInvoice || !(amountNumber > 0)}
              onClick={collect}
              className='min-h-11 px-8 text-base'
            >
              {t('cashier.collect')}
              {amountNumber > 0 ? ` · ${formatMoney(locale, amountNumber, currency)}` : ''}
            </Button>
          </div>
        </>
      )}

      {receiptQuery.data ? <ReceiptCard receipt={receiptQuery.data} /> : null}
    </section>
  );
}

export function ReceiptCard({ receipt }: { receipt: FeeReceipt }) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const studentName =
    locale.startsWith('ar') && receipt.studentNameAr ? receipt.studentNameAr : receipt.studentName;
  const rows: Array<[string, string]> = [
    [t('cashier.receiptNo'), receipt.receiptNumber],
    [t('cashier.date'), new Date(receipt.paymentDate).toLocaleString(locale)],
    [t('cashier.student'), studentName],
    ...(receipt.studentCode ? [[t('cashier.studentCode'), receipt.studentCode] as [string, string]] : []),
    [t('cashier.invoice'), `${receipt.invoiceTitle || ''} ${receipt.invoiceNumber}`.trim()],
    [t('cashier.method'), t(`payments.methods.${methodKey(receipt.method)}` as never)],
    [t('cashier.paidAmount'), formatMoney(locale, receipt.amount, receipt.currency)],
    ...(receipt.reversalStatus && receipt.reversalStatus !== 'NONE'
      ? [
          [
            locale.startsWith('ar') ? 'حالة العكس' : 'Reversal status',
            locale.startsWith('ar')
              ? receipt.reversalStatusAr || receipt.reversalStatus
              : receipt.reversalStatus,
          ] as [string, string],
          [
            locale.startsWith('ar') ? 'الصافي الساري من هذه الدفعة' : 'Net valid amount',
            formatMoney(locale, receipt.netAmount ?? receipt.amount, receipt.currency),
          ] as [string, string],
        ]
      : []),
    ...(receipt.invoiceBalanceAfter != null
      ? [
          [
            locale.startsWith('ar') && receipt.balanceAfterLabelAr
              ? receipt.balanceAfterLabelAr
              : t('cashier.balanceAfter'),
            formatMoney(locale, receipt.invoiceBalanceAfter, receipt.currency),
          ] as [string, string],
        ]
      : []),
  ];
  return (
    <div className='mt-5 rounded-2xl border border-success-dark/30 bg-success-dark/5 p-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='font-semibold text-success-dark'>
          {t('cashier.success')} · {receipt.receiptNumber} ·{' '}
          {formatMoney(locale, receipt.amount, receipt.currency)}
        </p>
        <PrintButton
          label={t('cashier.printReceipt')}
          title={t('cashier.receipt')}
          subtitle={receipt.receiptNumber}
          overview={[
            {
              label: t('cashier.paidAmount'),
              value: formatMoney(locale, receipt.amount, receipt.currency),
            },
            ...(receipt.invoiceBalanceAfter != null
              ? [
                  {
                    label:
                      locale.startsWith('ar') && receipt.balanceAfterLabelAr
                        ? receipt.balanceAfterLabelAr
                        : t('cashier.balanceAfter'),
                    value: formatMoney(locale, receipt.invoiceBalanceAfter, receipt.currency),
                  },
                ]
              : []),
          ]}
          documentType='fee-receipt'
          referenceId={receipt.paymentId}
          sensitive
          defaultPaper='A5'
          content={
            <div>
              <PrintTable
                headers={['', '']}
                rows={rows.map(([label, value]) => [
                  <span key='label' className='font-semibold text-gray-600'>
                    {label}
                  </span>,
                  <span key='value' className='font-bold'>
                    {value}
                  </span>,
                ])}
              />
              <div className='mt-10 flex justify-between gap-6 text-sm'>
                <span>
                  {t('cashier.cashier')}: ________________
                </span>
                <span>
                  {t('cashier.signature')}: ________________
                </span>
              </div>
            </div>
          }
        />
      </div>
      <div id='fee-receipt-print' dir={locale.startsWith('ar') ? 'rtl' : 'ltr'}>
        <div className='receipt-head'>
          {receipt.schoolLogo ? (
            // School identity comes from the school record; plain img so any stored URL prints as-is.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={receipt.schoolLogo} alt='' className='receipt-logo' />
          ) : null}
          <div>
            <p className='receipt-school'>{receipt.schoolName || ''}</p>
            {receipt.schoolAddress || receipt.schoolPhone ? (
              <p className='receipt-sub'>
                {[receipt.schoolAddress, receipt.schoolPhone].filter(Boolean).join(' · ')}
              </p>
            ) : null}
          </div>
        </div>
        <h3 className='receipt-title'>{t('cashier.receipt')}</h3>
        <table className='receipt-table'>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th>{label}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className='receipt-sign'>
          <span>
            {t('cashier.cashier')}: ________________
          </span>
          <span>
            {t('cashier.signature')}: ________________
          </span>
        </div>
      </div>
      <style>{`
        #fee-receipt-print { margin-top: 1rem; background: #fff; color: #111; border: 1px solid #ddd; border-radius: 12px; padding: 20px; max-width: 560px; }
        #fee-receipt-print .receipt-head { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #111; padding-bottom: 10px; }
        #fee-receipt-print .receipt-logo { height: 48px; width: auto; object-fit: contain; }
        #fee-receipt-print .receipt-school { font-size: 20px; font-weight: 700; margin: 0; }
        #fee-receipt-print .receipt-sub { font-size: 12px; color: #555; margin: 2px 0 0; }
        #fee-receipt-print .receipt-title { text-align: center; font-size: 17px; margin: 14px 0; }
        #fee-receipt-print .receipt-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        #fee-receipt-print .receipt-table th, #fee-receipt-print .receipt-table td { border: 1px solid #ddd; padding: 7px 10px; text-align: start; }
        #fee-receipt-print .receipt-table th { width: 42%; background: #f6f6f6; font-weight: 600; }
        #fee-receipt-print .receipt-sign { display: flex; justify-content: space-between; gap: 16px; margin-top: 28px; font-size: 13px; }
      `}</style>
    </div>
  );
}

function methodKey(method: string) {
  const map: Record<string, string> = {
    Cash: 'cash',
    Card: 'card',
    Online: 'online',
    BankTransfer: 'bankTransfer',
  };
  return map[method] || 'cash';
}
