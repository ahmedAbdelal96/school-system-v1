'use client';

import { useLocale, useTranslations } from 'next-intl';
import { DataTablePagination } from '@/components/ui/data-table/DataTablePagination';
import type { NfcCardHistoryResponseEntity } from '@/types/nfc';

interface NfcLifecycleTimelineProps {
  data?: NfcCardHistoryResponseEntity;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
}

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function NfcLifecycleTimeline({
  data,
  loading = false,
  emptyTitle,
  emptyDescription,
  onPageChange,
  onPageSizeChange,
}: NfcLifecycleTimelineProps) {
  const t = useTranslations('nfc');
  const locale = useLocale();
  const items = data?.items || [];

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="h-5 w-40 animate-pulse rounded bg-surface-tertiary" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-border-light bg-surface-primary p-6 text-center">
        <p className="text-sm font-medium text-text-primary">{emptyTitle || t('history.empty')}</p>
        <p className="mt-1 text-sm text-text-secondary">{emptyDescription || t('history.emptyDescription')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border-light bg-surface-primary p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-text-primary">{t('history.title')}</h3>
          <p className="text-sm text-text-secondary">{t('history.emptyDescription')}</p>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-xl border border-border-light bg-surface-elevated p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-text-primary">{t(`eventType.${String(item.eventType).toLowerCase()}`)}</span>
                </div>
                <p className="text-sm text-text-secondary">
                  {t('history.reason')}: {item.reason || '-'}
                </p>
                <div className="flex flex-wrap gap-3 text-xs text-text-muted">
                  <span>{t('history.eventAt')}: {formatDateTime(item.eventAt, locale)}</span>
                  <span>Tag: <span className="font-mono">{item.tagId}</span></span>
                  {item.newTagId ? <span>New: <span className="font-mono">{item.newTagId}</span></span> : null}
                  {item.previousTagId ? <span>Prev: <span className="font-mono">{item.previousTagId}</span></span> : null}
                </div>
              </div>
              <div className="text-xs text-text-muted">
                <div>#{item.id.slice(0, 8)}</div>
                <div>{formatDateTime(item.createdAt, locale)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {data && data.totalPages > 1 ? (
        <DataTablePagination
          pagination={{
            page: data.page,
            limit: data.limit,
            total: data.total,
            totalPages: data.totalPages,
          }}
          onPageChange={onPageChange || (() => undefined)}
          onPageSizeChange={onPageSizeChange}
        />
      ) : null}
    </div>
  );
}

export default NfcLifecycleTimeline;
