'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import httpClient from '@/lib/api/http-client';
import Button from '@/components/ui/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PrintButton, PrintTable } from '@/features/printing';

type Receipt = {
  schoolName: string;
  studentName: string;
  studentCode: string;
  receiptNumber: string;
  amount: string;
  currency: string;
  createdAt: string;
  isReversed: boolean;
  transactionType: 'Credit' | 'Debit' | 'Refund';
  note?: string | null;
};

export function WalletCashReceiptView({ id }: { id: string }) {
  const t = useTranslations('walletFunding.operations');
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['wallet-cash-receipt', id],
    queryFn: () =>
      httpClient
        .get<Receipt>(`/wallet/transactions/${id}/receipt`)
        .then((result) => result.data),
  });
  const receipt = query.data;
  const title = t(
    receipt?.transactionType === 'Debit'
      ? 'debitReceiptTitle'
      : receipt?.transactionType === 'Refund'
        ? 'refundReceiptTitle'
        : 'receiptTitle',
  );
  const rows: Array<[string, string]> = receipt
    ? [
        [t('selectStudent'), `${receipt.studentName} (${receipt.studentCode})`],
        [t('receiptNumber'), receipt.receiptNumber],
        [t('amount'), `${receipt.amount} ${receipt.currency}`],
        [t('movementDate'), new Date(receipt.createdAt).toLocaleString(locale)],
        ...(receipt.note
          ? [[t('receiptNote'), receipt.note] as [string, string]]
          : []),
        ...(receipt.isReversed
          ? [[t('receiptReversed'), ''] as [string, string]]
          : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {query.isLoading ? (
            <p role="status">{t('loading')}</p>
          ) : query.isError ? (
            <div role="alert">
              <p>{t('loadError')}</p>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                {t('retry')}
              </Button>
            </div>
          ) : receipt ? (
            <>
              <p className="font-semibold">{receipt.schoolName}</p>
              <p>
                {t('selectStudent')}: {receipt.studentName}{' '}
                <bdi>{receipt.studentCode}</bdi>
              </p>
              <p>
                {t('receiptNumber')}: <bdi>{receipt.receiptNumber}</bdi>
              </p>
              <p>
                {t('amount')}:{' '}
                <bdi>
                  {receipt.amount} {receipt.currency}
                </bdi>
              </p>
              <p>
                {t('movementDate')}:{' '}
                <bdi>{new Date(receipt.createdAt).toLocaleString(locale)}</bdi>
              </p>
              {receipt.note && (
                <p>
                  {t('receiptNote')}: {receipt.note}
                </p>
              )}
              {receipt.isReversed && <p role="status">{t('receiptReversed')}</p>}
            </>
          ) : null}
        </CardContent>
      </Card>
      {receipt ? (
        <PrintButton
          label={t('printReceipt')}
          title={title}
          subtitle={receipt.receiptNumber}
          overview={[
            { label: t('amount'), value: `${receipt.amount} ${receipt.currency}` },
          ]}
          documentType="wallet-receipt"
          referenceId={id}
          sensitive
          defaultPaper="A5"
          content={
            <PrintTable
              headers={['', '']}
              rows={rows.map(([label, value]) => [
                <span key="label" className="font-semibold text-gray-600">
                  {label}
                </span>,
                <span key="value" className="font-bold">
                  {value}
                </span>,
              ])}
            />
          }
        />
      ) : null}
    </div>
  );
}
