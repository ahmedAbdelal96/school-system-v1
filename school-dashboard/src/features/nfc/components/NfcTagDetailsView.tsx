'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import Button from '@/components/ui/button/Button';
import { Card, CardContent } from '@/components/ui/card';
import { useRouter } from '@/i18n/navigation';
import { useNfcTag, useNfcTagHistory, useNfcTagUsage } from '@/lib/api/hooks/use-nfc';
import { NfcTagDetailPanel } from './NfcTagDetailPanel';
import { NfcLifecycleTimeline } from './NfcLifecycleTimeline';
import { NfcUsageTimeline } from './NfcUsageTimeline';

interface NfcTagDetailsViewProps {
  tagId: string;
}

export function NfcTagDetailsView({ tagId }: NfcTagDetailsViewProps) {
  const t = useTranslations('nfc');
  const router = useRouter();
  const { data: tag, isLoading, error } = useNfcTag(tagId);

  const historyQuery = useMemo(() => ({ page: 1, limit: 10 }), []);
  const usageQuery = useMemo(() => ({ page: 1, limit: 10 }), []);

  const { data: history } = useNfcTagHistory(tag?.id || tagId, historyQuery);
  const { data: usage } = useNfcTagUsage(tag?.id || tagId, usageQuery);

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('tags.detailsTitle')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.tags'), href: '/admin/nfc/tags' },
          { label: tag?.tagUid || tagId },
        ]}
      />

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('tags.detailsTitle')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('page.description')}</p>
        </div>
        <Button variant="outline" onClick={() => router.push('/admin/nfc/tags')}>
          {t('actions.backToList')}
        </Button>
      </div>

      {error ? (
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-text-secondary">{t('messages.notFound')}</p>
          </CardContent>
        </Card>
      ) : null}

      <NfcTagDetailPanel tagId={tagId} tag={tag} loading={isLoading} onBack={() => router.push('/admin/nfc/tags')} />

      <div className="grid gap-6 xl:grid-cols-2">
        <NfcLifecycleTimeline data={history} loading={!history && !error} />
        <NfcUsageTimeline data={usage} loading={!usage && !error} />
      </div>
    </div>
  );
}

export default NfcTagDetailsView;
