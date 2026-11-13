'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleAlert, LockKeyhole, RefreshCw, Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge/Badge';
import { financeFoundationApi } from '@/lib/api/finance-foundation';
import type { FinanceAccountMapping, FinancialPeriod, LedgerAccount } from '@/types/finance-foundation';

const mappingKeys = [
  'STUDENT_RECEIVABLE',
  'TUITION_REVENUE',
  'CASH',
  'BANK',
  'PAYMENT_CLEARING',
  'DISCOUNTS_WAIVERS',
  'WALLET_LIABILITY',
  'PARTNER_PAYABLE',
  'PARTNER_PAYMENT',
  'PARTNER_RECEIVABLE',
  'PARTNER_SETTLEMENT_RECEIPT',
  'OPENING_BALANCE_EQUITY',
  'RETAINED_EARNINGS',
];

export default function FinanceAccountingFoundationPage() {
  const t = useTranslations('financeFoundation');
  const queryClient = useQueryClient();
  const [periodForm, setPeriodForm] = useState({ name: '', startDate: '', endDate: '' });
  const [selectedMapping, setSelectedMapping] = useState<Record<string, string>>({});
  const [accountFilter, setAccountFilter] = useState({ search: '', type: '', status: 'all' });
  const [accountForm, setAccountForm] = useState({ code: '', name: '', nameAr: '', type: 'ASSET', normalBalance: 'DEBIT' as 'DEBIT' | 'CREDIT' });
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingAccountName, setEditingAccountName] = useState({ name: '', nameAr: '' });
  const readiness = useQuery({ queryKey: ['finance-foundation', 'readiness'], queryFn: () => financeFoundationApi.getReadiness().then((res) => res.data) });
  const accounts = useQuery({ queryKey: ['finance-foundation', 'accounts'], queryFn: () => financeFoundationApi.listAccounts().then((res) => res.data) });
  const periods = useQuery({ queryKey: ['finance-foundation', 'periods'], queryFn: () => financeFoundationApi.listPeriods().then((res) => res.data) });
  const mappings = useQuery({ queryKey: ['finance-foundation', 'mappings'], queryFn: () => financeFoundationApi.listMappings().then((res) => res.data) });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['finance-foundation'] });
  };
  const mutationOptions = { onSuccess: refresh, onError: (error: unknown) => toast.error(error instanceof Error ? error.message : t('states.operationFailed')) };
  const seedMutation = useMutation({ mutationFn: financeFoundationApi.seedDefaultAccounts, ...mutationOptions, onSuccess: () => { toast.success(t('actions.seeded')); refresh(); } });
  const periodMutation = useMutation({ mutationFn: financeFoundationApi.createPeriod, ...mutationOptions, onSuccess: () => { toast.success(t('actions.periodCreated')); setPeriodForm({ name: '', startDate: '', endDate: '' }); refresh(); } });
  const accountMutation = useMutation({ mutationFn: financeFoundationApi.createAccount, ...mutationOptions, onSuccess: () => { toast.success(t('actions.accountCreated')); setAccountForm({ code: '', name: '', nameAr: '', type: 'ASSET', normalBalance: 'DEBIT' }); refresh(); } });
  const accountUpdateMutation = useMutation({ mutationFn: ({ id, payload }: { id: string; payload: { name: string; nameAr?: string } }) => financeFoundationApi.updateAccount(id, payload), ...mutationOptions, onSuccess: () => { toast.success(t('actions.accountUpdated')); setEditingAccountId(null); refresh(); } });
  const accountActiveMutation = useMutation({ mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => financeFoundationApi.setAccountActive(id, isActive), ...mutationOptions, onSuccess: () => { toast.success(t('actions.accountStatusUpdated')); refresh(); } });
  const closeMutation = useMutation({ mutationFn: financeFoundationApi.closePeriod, ...mutationOptions, onSuccess: () => { toast.success(t('actions.periodClosed')); refresh(); } });
  const reopenMutation = useMutation({ mutationFn: financeFoundationApi.reopenPeriod, ...mutationOptions, onSuccess: () => { toast.success(t('actions.periodReopened')); refresh(); } });
  const mappingMutation = useMutation({ mutationFn: financeFoundationApi.upsertMapping, ...mutationOptions, onSuccess: () => { toast.success(t('actions.mappingSaved')); refresh(); } });

  const error = readiness.error || accounts.error || periods.error || mappings.error;
  const isLoading = readiness.isLoading || accounts.isLoading || periods.isLoading || mappings.isLoading;
  const readinessData = readiness.data;
  const accountOptions = useMemo(() => (accounts.data ?? []).filter((account) => account.isActive), [accounts.data]);
  const mappingByKey = useMemo(() => new Map((mappings.data ?? []).map((mapping) => [mapping.mappingKey, mapping])), [mappings.data]);
  const visibleAccounts = useMemo(() => (accounts.data ?? []).filter((account) => {
    const search = accountFilter.search.trim().toLowerCase();
    const matchesSearch = !search || account.code.toLowerCase().includes(search) || account.name.toLowerCase().includes(search) || (account.nameAr ?? '').toLowerCase().includes(search);
    const matchesType = !accountFilter.type || account.type === accountFilter.type;
    const matchesStatus = accountFilter.status === 'all' || (accountFilter.status === 'active' ? account.isActive : !account.isActive);
    return matchesSearch && matchesType && matchesStatus;
  }), [accounts.data, accountFilter]);

  const handleAccountTypeChange = (type: string) => {
    const normalBalance = type === 'LIABILITY' || type === 'EQUITY' || type === 'REVENUE' ? 'CREDIT' : 'DEBIT';
    setAccountForm((value) => ({ ...value, type, normalBalance }));
  };

  const accountName = (account: LedgerAccount) => account.nameAr || account.name;
  const periodLabel = (period: FinancialPeriod) => `${period.name} · ${period.startDate.slice(0, 10)} → ${period.endDate.slice(0, 10)}`;

  return (
    <div className='space-y-6'>
      <div className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <div>
            <div className='mb-2 flex items-center gap-2 text-primary'><Settings2 className='h-5 w-5' /><span className='text-xs font-semibold uppercase tracking-wider'>{t('eyebrow')}</span></div>
            <h1 className='text-2xl font-bold text-text-primary'>{t('title')}</h1>
            <p className='mt-1 max-w-2xl text-sm text-text-secondary'>{t('subtitle')}</p>
          </div>
          <Button variant='outline' startIcon={<RefreshCw className='h-4 w-4' />} onClick={refresh} disabled={isLoading}>{t('actions.refresh')}</Button>
        </div>
      </div>

      {error ? <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} /> : null}
      {isLoading ? <Alert variant='info' title={t('states.loadingTitle')} message={t('states.loadingMessage')} /> : null}

      <section className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
        <Card><CardHeader className='pb-3'><CardDescription>{t('readiness.mode')}</CardDescription><CardTitle>{readinessData?.mode === 'FullAccounting' ? t('modes.full') : t('modes.billing')}</CardTitle></CardHeader><CardContent><Badge variant={readinessData?.mode === 'FullAccounting' ? 'info' : 'warning'}>{readinessData?.currency || t('readiness.currencyMissing')}</Badge></CardContent></Card>
        <Card><CardHeader className='pb-3'><CardDescription>{t('readiness.accounts')}</CardDescription><CardTitle>{readinessData?.accountCount ?? '—'}</CardTitle></CardHeader><CardContent><p className='text-xs text-text-secondary'>{t('readiness.accountsHint')}</p></CardContent></Card>
        <Card><CardHeader className='pb-3'><CardDescription>{t('readiness.openPeriods')}</CardDescription><CardTitle>{readinessData?.openPeriodCount ?? '—'}</CardTitle></CardHeader><CardContent><p className='text-xs text-text-secondary'>{t('readiness.periodHint')}</p></CardContent></Card>
        <Card><CardHeader className='pb-3'><CardDescription>{t('readiness.status')}</CardDescription><CardTitle className='flex items-center gap-2'>{readinessData?.ready ? <CheckCircle2 className='h-5 w-5 text-success-600' /> : <CircleAlert className='h-5 w-5 text-warning-600' />}{readinessData?.ready ? t('readiness.ready') : t('readiness.notReady')}</CardTitle></CardHeader><CardContent><p className='text-xs text-text-secondary'>{t('readiness.statusHint')}</p></CardContent></Card>
      </section>
      {readinessData && !readinessData.ready ? <Card><CardHeader><CardTitle>{t('readiness.blockers')}</CardTitle></CardHeader><CardContent className='space-y-1 text-sm text-text-secondary'><p>{t('readiness.missingMappings')}: {readinessData.missingMappings.length}</p><p>{t('readiness.historicalGaps')}: {readinessData.historicalCurrencyGaps.total}</p>{readinessData.currencyMismatch ? <p>{t('readiness.currencyMismatch')}</p> : null}</CardContent></Card> : null}

      <Card>
        <CardHeader><CardTitle>{t('accounts.title')}</CardTitle><CardDescription>{t('accounts.description')}</CardDescription></CardHeader>
        <CardContent className='space-y-4'>
          <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <div><p className='font-medium'>{t('accounts.defaultTitle')}</p><p className='text-xs text-text-secondary'>{t('accounts.defaultDescription')}</p></div>
            <Button size='sm' onClick={() => seedMutation.mutate()} isLoading={seedMutation.isPending}>{t('actions.seedDefaults')}</Button>
          </div>
          <div className='grid gap-3 rounded-xl border border-border-light bg-surface-tertiary p-4 md:grid-cols-5'>
            <input aria-label={t('accounts.code')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-3 text-sm' placeholder={t('accounts.code')} value={accountForm.code} onChange={(event) => setAccountForm((value) => ({ ...value, code: event.target.value }))} />
            <input aria-label={t('accounts.name')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-3 text-sm' placeholder={t('accounts.name')} value={accountForm.name} onChange={(event) => setAccountForm((value) => ({ ...value, name: event.target.value }))} />
            <input aria-label={t('accounts.nameAr')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-3 text-sm' placeholder={t('accounts.nameAr')} value={accountForm.nameAr} onChange={(event) => setAccountForm((value) => ({ ...value, nameAr: event.target.value }))} />
            <select aria-label={t('accounts.type')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-2 text-sm' value={accountForm.type} onChange={(event) => handleAccountTypeChange(event.target.value)}>{['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE', 'RECEIVABLE', 'CLEARING'].map((type) => <option key={type} value={type}>{t(`accountTypes.${type}` as never)}</option>)}</select>
            <Button size='sm' disabled={!accountForm.code.trim() || !accountForm.name.trim()} isLoading={accountMutation.isPending} onClick={() => accountMutation.mutate(accountForm)}>{t('actions.createAccount')}</Button>
          </div>
          <div className='grid gap-3 md:grid-cols-[1fr_180px_150px]'>
            <input aria-label={t('accounts.search')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-3 text-sm' placeholder={t('accounts.search')} value={accountFilter.search} onChange={(event) => setAccountFilter((value) => ({ ...value, search: event.target.value }))} />
            <select aria-label={t('accounts.filterType')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-2 text-sm' value={accountFilter.type} onChange={(event) => setAccountFilter((value) => ({ ...value, type: event.target.value }))}><option value=''>{t('accounts.allTypes')}</option>{['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE', 'RECEIVABLE', 'CLEARING'].map((type) => <option key={type} value={type}>{t(`accountTypes.${type}` as never)}</option>)}</select>
            <select aria-label={t('accounts.filterStatus')} className='h-10 rounded-xl border border-border-light bg-surface-primary px-2 text-sm' value={accountFilter.status} onChange={(event) => setAccountFilter((value) => ({ ...value, status: event.target.value }))}><option value='all'>{t('accounts.allStatuses')}</option><option value='active'>{t('accounts.active')}</option><option value='inactive'>{t('accounts.inactive')}</option></select>
          </div>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
            {visibleAccounts.map((account) => <div key={account.id} className='rounded-xl border border-border-light p-3'><div className='flex items-center justify-between gap-2'><span className='font-mono text-xs text-text-secondary'>{account.code}</span><Badge variant={account.isActive ? 'success' : 'outline'} size='sm'>{account.isActive ? t('accounts.active') : t('accounts.inactive')}</Badge></div>{editingAccountId === account.id ? <div className='mt-2 space-y-2'><input className='h-9 w-full rounded-lg border border-border-light px-2 text-sm' value={editingAccountName.name} onChange={(event) => setEditingAccountName((value) => ({ ...value, name: event.target.value }))} /><input className='h-9 w-full rounded-lg border border-border-light px-2 text-sm' value={editingAccountName.nameAr} onChange={(event) => setEditingAccountName((value) => ({ ...value, nameAr: event.target.value }))} /><div className='flex gap-2'><Button size='sm' isLoading={accountUpdateMutation.isPending} onClick={() => accountUpdateMutation.mutate({ id: account.id, payload: editingAccountName })}>{t('actions.save')}</Button><Button size='sm' variant='outline' onClick={() => setEditingAccountId(null)}>{t('actions.cancel')}</Button></div></div> : <><p className='mt-2 text-sm font-medium'>{accountName(account)}</p><p className='text-xs text-text-secondary'>{t(`accountTypes.${account.type}` as never)} · {account.normalBalance === 'DEBIT' ? t('accounts.debit') : t('accounts.credit')}</p><p className='mt-1 text-xs text-text-secondary'>{t('accounts.usage')}: {account.usage?.postings ?? 0}</p><div className='mt-3 flex flex-wrap gap-2'><Button size='sm' variant='outline' onClick={() => { setEditingAccountId(account.id); setEditingAccountName({ name: account.name, nameAr: account.nameAr ?? '' }); }}>{t('actions.editAccount')}</Button><Button size='sm' variant='outline' disabled={accountActiveMutation.isPending} onClick={() => { if (!account.isActive || window.confirm(t('accounts.statusConfirm'))) accountActiveMutation.mutate({ id: account.id, isActive: !account.isActive }); }}>{account.isActive ? t('actions.deactivate') : t('actions.activate')}</Button></div></>}</div>)}
          </div>
          {!accounts.isLoading && !visibleAccounts.length ? <p className='text-sm text-text-secondary'>{t('accounts.empty')}</p> : null}
        </CardContent>
      </Card>

      <div className='grid gap-6 xl:grid-cols-[1.1fr_0.9fr]'>
        <Card>
          <CardHeader><CardTitle>{t('periods.title')}</CardTitle><CardDescription>{t('periods.description')}</CardDescription></CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid gap-3 sm:grid-cols-3'>
              <label className='text-sm'><span className='mb-1 block font-medium'>{t('periods.name')}</span><input className='h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-sm' value={periodForm.name} onChange={(event) => setPeriodForm((value) => ({ ...value, name: event.target.value }))} /></label>
              <label className='text-sm'><span className='mb-1 block font-medium'>{t('periods.start')}</span><DatePicker value={periodForm.startDate} onChange={(value) => setPeriodForm((current) => ({ ...current, startDate: value }))} /></label>
              <label className='text-sm'><span className='mb-1 block font-medium'>{t('periods.end')}</span><DatePicker value={periodForm.endDate} onChange={(value) => setPeriodForm((current) => ({ ...current, endDate: value }))} /></label>
            </div>
            <Button size='sm' disabled={!periodForm.name || !periodForm.startDate || !periodForm.endDate} isLoading={periodMutation.isPending} onClick={() => periodMutation.mutate(periodForm)}>{t('actions.createPeriod')}</Button>
            <div className='space-y-2'>{(periods.data ?? []).map((period) => <div key={period.id} className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-light p-3'><div><p className='text-sm font-medium'>{periodLabel(period)}</p><Badge variant={period.status === 'OPEN' ? 'success' : 'outline'} size='sm'>{period.status === 'OPEN' ? t('periods.open') : t('periods.closed')}</Badge></div><Button size='sm' variant='outline' startIcon={<LockKeyhole className='h-4 w-4' />} isLoading={closeMutation.isPending || reopenMutation.isPending} onClick={() => period.status === 'OPEN' ? closeMutation.mutate(period.id) : reopenMutation.mutate(period.id)}>{period.status === 'OPEN' ? t('actions.closePeriod') : t('actions.reopenPeriod')}</Button></div>)}</div>
            {!periods.isLoading && !periods.data?.length ? <p className='text-sm text-text-secondary'>{t('periods.empty')}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t('mappings.title')}</CardTitle><CardDescription>{t('mappings.description')}</CardDescription></CardHeader>
          <CardContent className='space-y-3'>{mappingKeys.map((key) => { const current = mappingByKey.get(key); const value = selectedMapping[key] ?? current?.account.id ?? ''; return <div key={key} className='grid gap-2 sm:grid-cols-[1fr_1.2fr] sm:items-center'><label className='text-sm font-medium'>{t(`mappings.keys.${key}` as never)}</label><div className='flex gap-2'><select className='h-10 min-w-0 flex-1 rounded-xl border border-border-light bg-surface-primary px-2 text-sm' value={value} onChange={(event) => setSelectedMapping((previous) => ({ ...previous, [key]: event.target.value }))}><option value=''>{t('mappings.selectAccount')}</option>{accountOptions.map((account) => <option key={account.id} value={account.id}>{account.code} · {accountName(account)}</option>)}</select><Button size='sm' variant='secondary' disabled={!value || mappingMutation.isPending} onClick={() => mappingMutation.mutate({ mappingKey: key, accountId: value })}>{t('actions.save')}</Button></div></div>; })}</CardContent>
        </Card>
      </div>
    </div>
  );
}
