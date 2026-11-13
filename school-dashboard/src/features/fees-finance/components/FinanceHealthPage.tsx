'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import { financeFoundationApi } from '@/lib/api/finance-foundation';

export default function FinanceHealthPage() {
  const t = useTranslations('financeFoundation');
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, { currency: string; reason: string }>>({});
  const readiness = useQuery({ queryKey: ['finance-foundation', 'readiness', 'health'], queryFn: () => financeFoundationApi.getReadiness().then((response) => response.data) });
  const currency = useQuery({ queryKey: ['finance-foundation', 'currency-resolution'], queryFn: () => financeFoundationApi.getCurrencyResolutionDryRun().then((response) => response.data) });
  const reconciliation = useQuery({ queryKey: ['finance-foundation', 'reconciliation'], queryFn: () => financeFoundationApi.getReconciliationDryRun().then((response) => response.data) });
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['finance-foundation'] }); };
  const deterministicMutation = useMutation({ mutationFn: financeFoundationApi.applyDeterministicCurrencyResolutions, onSuccess: () => { toast.success(t('health.applied')); refresh(); }, onError: () => toast.error(t('health.operationFailed')) });
  const safeRepairMutation = useMutation({ mutationFn: financeFoundationApi.applySafeReconciliation, onSuccess: () => { toast.success(t('health.applied')); refresh(); }, onError: () => toast.error(t('health.operationFailed')) });
  const resolveMutation = useMutation({ mutationFn: financeFoundationApi.resolveCurrency, onSuccess: () => { toast.success(t('health.resolved')); refresh(); }, onError: () => toast.error(t('health.operationFailed')) });

  if (readiness.isLoading || currency.isLoading || reconciliation.isLoading) return <p className='text-sm text-text-secondary'>{t('health.loading')}</p>;
  if (readiness.error || currency.error || reconciliation.error) return <Alert variant='error' title={t('health.errorTitle')} message={t('health.errorMessage')} />;
  const blockers = readiness.data?.criticalIssues ?? [];
  const updateDraft = (id: string, patch: Partial<{ currency: string; reason: string }>) => setDrafts((current) => ({ ...current, [id]: { currency: current[id]?.currency ?? '', reason: current[id]?.reason ?? '', ...patch } }));

  return <div className='space-y-6'>
    <div><h1 className='text-2xl font-bold text-text-primary'>{t('health.title')}</h1><p className='mt-1 text-sm text-text-secondary'>{t('health.description')}</p></div>
    <section className='grid gap-4 md:grid-cols-3'><div className='rounded-2xl border border-border-light bg-surface-primary p-5'><p className='text-sm text-text-secondary'>{t('health.mode')}</p><p className='mt-2 font-semibold text-text-primary'>{readiness.data?.mode === 'FullAccounting' ? t('health.fullAccounting') : t('health.billingOnly')}</p></div><div className='rounded-2xl border border-border-light bg-surface-primary p-5'><p className='text-sm text-text-secondary'>{t('health.currency')}</p><p className='mt-2 font-semibold text-text-primary'>{readiness.data?.currency ?? '—'}</p></div><div className='rounded-2xl border border-border-light bg-surface-primary p-5'><p className='text-sm text-text-secondary'>{t('health.status')}</p><p className='mt-2 font-semibold text-text-primary'>{readiness.data?.ready ? t('health.ready') : t('health.blocked')}</p></div></section>
    {blockers.length ? <Alert variant='warning' title={t('health.blockers')} message={blockers.join(' · ')} /> : <Alert variant='success' title={t('health.ready')} message={t('health.noBlockers')} />}
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5'><div className='flex flex-wrap items-center justify-between gap-3'><div><h2 className='text-lg font-semibold text-text-primary'>{t('health.currencyResolution')}</h2><p className='text-sm text-text-secondary'>{t('health.currencySummary', { ambiguous: currency.data?.ambiguousCount ?? 0, deterministic: currency.data?.deterministicCount ?? 0 })}</p></div><Button variant='outline' onClick={() => deterministicMutation.mutate()} disabled={!currency.data?.deterministicCount} isLoading={deterministicMutation.isPending}>{t('health.applyDeterministic')}</Button></div><div className='mt-4 space-y-3'>{currency.data?.rows.filter((row) => row.status !== 'RESOLVED').slice(0, 50).map((row) => { const draft = drafts[row.entityId] ?? { currency: '', reason: '' }; return <div key={`${row.entityType}-${row.entityId}`} className='rounded-xl border border-border-light p-3'><div className='flex flex-wrap justify-between gap-2 text-sm'><span><strong>{row.entityType}</strong> · {row.reference ?? row.entityId}</span><span className='text-text-secondary'>{row.amount ?? '—'}</span></div><p className='mt-1 text-xs text-text-secondary'>{row.reason}</p>{row.status === 'AMBIGUOUS' ? <div className='mt-3 grid gap-2 md:grid-cols-[140px_1fr_auto]'><input className='h-10 rounded-lg border border-border-strong px-2 text-sm uppercase' maxLength={3} placeholder='EGP' value={draft.currency} onChange={(event) => updateDraft(row.entityId, { currency: event.target.value.toUpperCase() })} /><input className='h-10 rounded-lg border border-border-strong px-2 text-sm' placeholder={t('health.reasonPlaceholder')} value={draft.reason} onChange={(event) => updateDraft(row.entityId, { reason: event.target.value })} /><Button size='sm' disabled={draft.currency.length !== 3 || draft.reason.trim().length < 5} isLoading={resolveMutation.isPending} onClick={() => resolveMutation.mutate({ entityType: row.entityType, entityId: row.entityId, resolvedCurrency: draft.currency, reason: draft.reason })}>{t('health.resolve')}</Button></div> : null}</div>; })}</div></section>
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5'><div className='flex flex-wrap items-center justify-between gap-3'><div><h2 className='text-lg font-semibold text-text-primary'>{t('health.reconciliation')}</h2><p className='text-sm text-text-secondary'>{t('health.reconciliationSummary', { human: reconciliation.data?.humanDecisionCount ?? 0, critical: reconciliation.data?.criticalBlockerCount ?? 0 })}</p></div><Button variant='outline' disabled={!reconciliation.data?.safeDeterministicRepairCount} isLoading={safeRepairMutation.isPending} onClick={() => safeRepairMutation.mutate()}>{t('health.applySafe')}</Button></div><ul className='mt-4 list-disc space-y-1 ps-5 text-sm text-text-secondary'>{reconciliation.data?.policyNotes.map((note) => <li key={note}>{note}</li>)}</ul></section>
  </div>;
}
