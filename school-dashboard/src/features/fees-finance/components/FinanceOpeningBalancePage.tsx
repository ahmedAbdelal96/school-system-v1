'use client';

import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import { financeFoundationApi } from '@/lib/api/finance-foundation';
import type { OpeningBalanceLinePayload } from '@/types/finance-foundation';

type DraftLine = OpeningBalanceLinePayload & { id: number };

const today = () => new Date().toISOString().slice(0, 10);

export default function FinanceOpeningBalancePage() {
  const t = useTranslations('financeFoundation');
  const keyRef = useRef<string | undefined>(undefined);
  const [journalDate, setJournalDate] = useState(today);
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { id: 1, accountId: '', direction: 'DEBIT', amount: 0 },
    { id: 2, accountId: '', direction: 'CREDIT', amount: 0 },
  ]);
  const [isPosting, setIsPosting] = useState(false);
  const [postedJournal, setPostedJournal] = useState<{ journalNo: string; currency: string; totalDebit: number } | null>(null);

  const accounts = useQuery({
    queryKey: ['finance-foundation', 'accounts', 'opening-balance'],
    queryFn: () => financeFoundationApi.listAccounts().then((response) => response.data.filter((account) => account.isActive)),
  });
  const readiness = useQuery({
    queryKey: ['finance-foundation', 'readiness', 'opening-balance'],
    queryFn: () => financeFoundationApi.getReadiness().then((response) => response.data),
  });

  const debit = useMemo(() => lines.filter((line) => line.direction === 'DEBIT').reduce((sum, line) => sum + Number(line.amount || 0), 0), [lines]);
  const credit = useMemo(() => lines.filter((line) => line.direction === 'CREDIT').reduce((sum, line) => sum + Number(line.amount || 0), 0), [lines]);
  const difference = Math.round((debit - credit) * 100) / 100;
  const duplicateAccounts = new Set(lines.filter((line) => line.accountId).map((line) => line.accountId)).size !== lines.filter((line) => line.accountId).length;
  const canPost = Boolean(description.trim()) && lines.length >= 2 && lines.every((line) => line.accountId && Number(line.amount) > 0) && !duplicateAccounts && Math.abs(difference) < 0.005 && readiness.data?.mode === 'FullAccounting';

  const updateLine = (id: number, patch: Partial<DraftLine>) => setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  const addLine = () => setLines((current) => [...current, { id: Date.now(), accountId: '', direction: 'DEBIT', amount: 0 }]);
  const removeLine = (id: number) => setLines((current) => current.length > 2 ? current.filter((line) => line.id !== id) : current);

  const post = async () => {
    if (!canPost) return;
    setIsPosting(true);
    try {
      const response = await financeFoundationApi.postOpeningBalance({
        journalDate,
        description: description.trim(),
        idempotencyKey: keyRef.current ?? (keyRef.current = `opening-balance-${Date.now()}-${Math.random().toString(36).slice(2)}`),
        lines: lines.map(({ id: _id, ...line }) => line),
      });
      setPostedJournal({ journalNo: response.data.journalNo, currency: response.data.currency, totalDebit: response.data.totalDebit });
      toast.success(t('opening.success'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('states.operationFailed'));
    } finally {
      setIsPosting(false);
    }
  };

  if (accounts.isLoading || readiness.isLoading) return <p className='text-sm text-text-secondary'>{t('opening.loading')}</p>;
  if (accounts.error || readiness.error) return <Alert variant='error' title={t('opening.errorTitle')} message={t('opening.errorMessage')} />;

  return (
    <div className='space-y-6'>
      <div><h1 className='text-2xl font-bold text-text-primary'>{t('opening.title')}</h1><p className='mt-1 text-sm text-text-secondary'>{t('opening.description')}</p></div>
      {readiness.data?.mode !== 'FullAccounting' ? <Alert variant='warning' title={t('opening.billingOnlyTitle')} message={t('opening.billingOnlyMessage')} /> : null}
      {readiness.data?.criticalIssues?.length ? <Alert variant='warning' title={t('readiness.blockers')} message={t('opening.readinessMessage', { count: readiness.data.criticalIssues.length })} /> : null}
      {postedJournal ? <Alert variant='success' title={t('opening.success')} message={t('opening.successDetails', { journalNo: postedJournal.journalNo, currency: postedJournal.currency, total: postedJournal.totalDebit.toFixed(2) })} /> : null}
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs'>
        <div className='grid gap-4 md:grid-cols-3'>
          <label className='space-y-1.5 text-sm'><span className='form-label'>{t('opening.date')}</span><DatePicker value={journalDate} onChange={setJournalDate} /></label>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-3 text-sm'><p className='text-text-secondary'>{t('opening.currency')}</p><p className='mt-1 font-semibold text-text-primary'>{readiness.data?.currency ?? '—'}</p></div>
          <label className='space-y-1.5 text-sm'><span className='form-label'>{t('opening.descriptionLabel')}</span><input className='h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-3' value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('opening.descriptionPlaceholder')} /></label>
        </div>
        <div className='mt-5 space-y-3'>
          {lines.map((line) => <div key={line.id} className='grid gap-2 rounded-xl border border-border-light p-3 md:grid-cols-[1fr_150px_150px_auto]'>
            <select className='h-11 rounded-xl border border-border-strong bg-surface-primary px-2 text-sm' value={line.accountId} onChange={(event) => updateLine(line.id, { accountId: event.target.value })}><option value=''>{t('opening.selectAccount')}</option>{accounts.data?.map((account) => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select>
            <select className='h-11 rounded-xl border border-border-strong bg-surface-primary px-2 text-sm' value={line.direction} onChange={(event) => updateLine(line.id, { direction: event.target.value as DraftLine['direction'] })}><option value='DEBIT'>{t('opening.debit')}</option><option value='CREDIT'>{t('opening.credit')}</option></select>
            <input className='h-11 rounded-xl border border-border-strong bg-surface-primary px-3 text-sm' type='number' min='0.01' step='0.01' value={line.amount || ''} onChange={(event) => updateLine(line.id, { amount: Number(event.target.value) })} placeholder={t('opening.amount')} />
            <Button type='button' variant='outline' onClick={() => removeLine(line.id)} disabled={lines.length <= 2}>{t('opening.remove')}</Button>
          </div>)}
        </div>
        <div className='mt-4 flex flex-wrap items-center justify-between gap-3'><Button type='button' variant='outline' onClick={addLine}>{t('opening.addLine')}</Button><div className='grid gap-1 text-end text-sm'><span>{t('opening.debitTotal')}: {debit.toFixed(2)}</span><span>{t('opening.creditTotal')}: {credit.toFixed(2)}</span><strong className={Math.abs(difference) < 0.005 ? 'text-success-600' : 'text-error-600'}>{t('opening.difference')}: {difference.toFixed(2)}</strong></div></div>
        {duplicateAccounts ? <p className='mt-3 text-sm text-error-600'>{t('opening.duplicateAccounts')}</p> : null}
        <div className='mt-5 flex justify-end'><Button onClick={post} isLoading={isPosting} disabled={!canPost}>{t('opening.post')}</Button></div>
      </section>
    </div>
  );
}
