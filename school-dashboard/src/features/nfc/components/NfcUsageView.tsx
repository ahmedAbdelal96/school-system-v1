'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { useNfcUsageTimeline } from '@/lib/api/hooks/use-nfc';
import { NfcUsageTimeline } from './NfcUsageTimeline';

export function NfcUsageView() {
  const t = useTranslations('nfc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const query = useMemo(
    () => ({
      page,
      limit,
    }),
    [page, limit],
  );

  const { data, isLoading } = useNfcUsageTimeline(query);

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('usage.title')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.usage') },
        ]}
      />

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('usage.title')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('usage.emptyDescription')}</p>
      </div>

      <NfcUsageTimeline
        data={data}
        loading={isLoading}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />
    </div>
  );
}

export default NfcUsageView;
