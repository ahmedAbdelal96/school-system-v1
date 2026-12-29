'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import httpClient from '@/lib/api/http-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import type { WalletTopUpIntentEntity } from '@/types/wallet-funding';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { TopUpStatusBadge } from './TopUpStatusBadge';

type Result = { items: WalletTopUpIntentEntity[]; total: number; page: number; limit: number };

export function SchoolWalletReviewView() {
  const t = useTranslations('walletFunding');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['wallet-funding', 'school-review', page],
    queryFn: () => httpClient.get<Result>('/wallet-funding/admin/top-up-intents', { params: { status: 'PaymentPending', page, limit: 20 } }).then((response) => response.data),
  });
  const status = (query.error as { response?: { status?: number } } | null)?.response?.status;

  return <div className='space-y-6'>
    <div><h1 className='text-2xl font-bold text-text-primary'>{t('review.title')}</h1><p className='mt-1 text-sm text-text-secondary'>{t('review.description')}</p></div>
    <Card><CardHeader><CardTitle>{t('review.pending')}</CardTitle></CardHeader><CardContent>
      {query.isLoading ? <p role='status'>{t('states.loading')}</p> : query.isError ? <div role='alert' className='space-y-3'><p>{status === 403 ? t('errors.forbidden') : t('errors.generic')}</p>{status !== 403 && <Button type='button' variant='outline' onClick={() => void query.refetch()}>{t('review.retry')}</Button>}</div> : !query.data?.items.length ? <p className='text-sm text-text-secondary'>{t('review.empty')}</p> : <div className='space-y-3'>
        {query.data.items.map((item) => <ReviewItem key={item.id} item={item} />)}
        <div className='flex items-center justify-between gap-3'><Button type='button' variant='outline' disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('review.previous')}</Button><span className='text-sm text-text-secondary'>{t('review.page', { page })}</span><Button type='button' variant='outline' disabled={page * query.data.limit >= query.data.total} onClick={() => setPage(page + 1)}>{t('review.next')}</Button></div>
      </div>}
    </CardContent></Card>
  </div>;
}

function ReviewItem({ item }: { item: WalletTopUpIntentEntity }) {
  const t = useTranslations('walletFunding');
  const queryClient = useQueryClient();
  const [note, setNote] = useState(item.reviewNote || '');
  const save = useMutation({
    mutationFn: () => httpClient.post(`/wallet-funding/admin/top-up-intents/${item.id}/review`, { note: note.trim() }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallet-funding', 'school-review'] }),
  });
  const settle = useMutation({
    mutationFn: () => httpClient.post(`/wallet-funding/admin/top-up-intents/${item.id}/settle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallet-funding'] }),
  });
  return <div className='space-y-3 rounded-xl border border-border-light p-4'>
    <div className='flex flex-wrap items-center justify-between gap-3'><StudentNameWithCode name={item.studentName || t('balance.childFallback')} code={item.studentCode} /><TopUpStatusBadge status={item.status} /></div>
    <p className='text-sm font-semibold text-text-primary'><bdi>{item.amount} {item.currency}</bdi></p>
    <p className='text-sm text-text-secondary'>{t('review.nextStep')}</p>
    <label className='block text-sm font-medium text-text-primary' htmlFor={`review-${item.id}`}>{t('review.note')}</label>
    <textarea id={`review-${item.id}`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} className='w-full rounded-xl border border-border-light bg-surface-primary p-3 text-sm text-text-primary' />
    {save.isError && <p role='alert' className='text-sm text-text-secondary'>{t('review.saveError')}</p>}
    {save.isSuccess && <p role='status' className='text-sm text-text-secondary'>{t('review.saved')}</p>}
    <Button type='button' isLoading={save.isPending} disabled={note.trim().length < 3 || note.trim() === (item.reviewNote || '')} onClick={() => save.mutate()}>{t('review.save')}</Button>
    <Button type='button' variant='outline' isLoading={settle.isPending} onClick={() => settle.mutate()}>{t('review.settle')}</Button>
    {settle.isError && <p role='alert' className='text-sm text-text-secondary'>{t('review.settleError')}</p>}
  </div>;
}
