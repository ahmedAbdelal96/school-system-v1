'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import httpClient from '@/lib/api/http-client';
import Button from '@/components/ui/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Receipt = { schoolName: string; studentName: string; studentCode: string; receiptNumber: string; amount: string; currency: string; createdAt: string; isReversed: boolean };

export function WalletCashReceiptView({ id }: { id: string }) {
  const t = useTranslations('walletFunding.operations');
  const locale = useLocale();
  const query = useQuery({ queryKey: ['wallet-cash-receipt', id], queryFn: () => httpClient.get<Receipt>(`/wallet/transactions/${id}/receipt`).then((result) => result.data) });
  return <div className='mx-auto max-w-2xl space-y-4'>
    <Card><CardHeader><CardTitle>{t('receiptTitle')}</CardTitle></CardHeader><CardContent className='space-y-3'>
      {query.isLoading ? <p role='status'>{t('loading')}</p> : query.isError ? <div role='alert'><p>{t('loadError')}</p><Button type='button' variant='outline' onClick={() => void query.refetch()}>{t('retry')}</Button></div> : query.data && <>
        <p className='font-semibold'>{query.data.schoolName}</p>
        <p>{t('selectStudent')}: {query.data.studentName} <bdi>{query.data.studentCode}</bdi></p>
        <p>{t('receiptNumber')}: <bdi>{query.data.receiptNumber}</bdi></p>
        <p>{t('amount')}: <bdi>{query.data.amount} {query.data.currency}</bdi></p>
        <p>{t('receiptDate')}: <bdi>{new Date(query.data.createdAt).toLocaleString(locale)}</bdi></p>
        {query.data.isReversed && <p role='status'>{t('receiptReversed')}</p>}
      </>}
    </CardContent></Card>
    {query.data && <Button type='button' onClick={() => window.print()}>{t('printReceipt')}</Button>}
  </div>;
}
