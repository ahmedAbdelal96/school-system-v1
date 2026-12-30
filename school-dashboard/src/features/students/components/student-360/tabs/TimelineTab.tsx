'use client';

import React, { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Flag, History, RefreshCw } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import type { StudentProfile360Year, StudentTimelineV2Item } from '@/types/student-profile';

/**
 * Timeline v2: every domain, cursor-paged back to the student's first day.
 * Domain chips are built from the domains actually present in the loaded
 * events, so a chip value always matches what the backend stores.
 */

interface TimelineTabProps {
  items: StudentTimelineV2Item[];
  total: number;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  domain: string;
  onDomainChange: (domain: string) => void;
  /** 'all' or an academic year id; shared with the header scope selector */
  selectedYearId: string;
  onYearChange: (yearId: string) => void;
  years: StudentProfile360Year[];
}

export function TimelineTab({
  items,
  total,
  isLoading,
  isError,
  onRetry,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  domain,
  onDomainChange,
  selectedYearId,
  onYearChange,
  years,
}: TimelineTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const t = useTranslations('students.profile360');

  const domainLabel = (value: string) => {
    const key = value.toLowerCase();
    const known = [
      'attendance', 'finance', 'fees', 'academic', 'grades', 'exams', 'health',
      'medical', 'clinic', 'library', 'behavior', 'notes', 'admission',
      'enrollment', 'placement', 'administrative', 'complaints', 'activities',
      'events', 'transport', 'messaging', 'homework',
    ];
    return known.includes(key) ? t(`domains.${key}`) : value;
  };

  // Chips from observed domains; keep the active domain visible even when
  // its own filtered page is empty.
  const observedDomains = useMemo(() => {
    const seen = new Set<string>();
    for (const item of items) seen.add(item.domain);
    if (domain) seen.add(domain);
    return [...seen];
  }, [items, domain]);

  const yearNameById = useMemo(() => new Map(years.map((year) => [year.id, year.name])), [years]);

  // Visual grouping by academic year, preserving the backend order.
  const groups = useMemo(() => {
    const result: Array<{ key: string; label: string; items: StudentTimelineV2Item[] }> = [];
    for (const item of items) {
      const key = item.academicYearId ?? 'unknown';
      const last = result[result.length - 1];
      if (last && last.key === key) {
        last.items.push(item);
      } else {
        result.push({
          key,
          label: (item.academicYearId && yearNameById.get(item.academicYearId)) || t('yearUnknown'),
          items: [item],
        });
      }
    }
    return result;
  }, [items, yearNameById, t]);

  const formatAt = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <History className="h-5 w-5 text-primary" aria-hidden />
            {t('timelineTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            {t('timelineSubtitle')}
            {total > 0 ? ` • ${t('timelineTotal', { count: total })}` : ''}
          </p>
        </div>

        <NativeSelect
          aria-label={t('scopeLabel')}
          value={selectedYearId}
          onChange={(e) => onYearChange(e.target.value)}
          className="h-10 w-44 text-xs font-semibold"
        >
          <option value="all">{t('allHistory')}</option>
          {years.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('domainAll')}>
        <button
          type="button"
          onClick={() => onDomainChange('')}
          aria-pressed={!domain}
          className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
            !domain
              ? 'border-primary bg-primary text-white'
              : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          {t('domainAll')}
        </button>
        {observedDomains.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onDomainChange(value === domain ? '' : value)}
            aria-pressed={domain === value}
            className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
              domain === value
                ? 'border-primary bg-primary text-white'
                : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-secondary'
            }`}
          >
            {domainLabel(value)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div aria-busy="true" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl border border-border-light bg-surface-secondary" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs">
          <p className="text-sm font-semibold text-text-primary">{t('timelineError')}</p>
          <button
            type="button"
            onClick={onRetry}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-border-light px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t('retry')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-light bg-surface-secondary p-10 text-center">
          <History className="mx-auto h-9 w-9 text-text-muted" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-text-primary">{t('timelineEmpty')}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group, groupIndex) => (
            <section key={`${group.key}-${groupIndex}`} aria-label={group.label}>
              <h3 className="mb-3 flex items-center gap-3 text-sm font-black text-text-primary">
                <span className="rounded-full border border-domain-people-border bg-domain-people-soft px-3 py-1 text-xs font-bold text-domain-people">
                  {group.label}
                </span>
                <span className="h-px flex-1 bg-border-light" aria-hidden />
              </h3>
              <ol className="relative space-y-2 border-s-2 border-border-light ps-5 ms-2">
                {group.items.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      className="absolute -start-[27px] top-4 h-2.5 w-2.5 rounded-full border-2 border-surface-primary bg-primary"
                      aria-hidden
                    />
                    <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-text-primary">{item.title}</p>
                        <span className="flex items-center gap-2 text-[11px] text-text-muted">
                          <span className="rounded-full bg-surface-tertiary px-2 py-0.5 font-semibold text-text-secondary">
                            {domainLabel(item.domain)}
                          </span>
                          {formatAt(item.at)}
                        </span>
                      </div>
                      {item.detail ? <p className="mt-1 text-xs text-text-secondary">{item.detail}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          {hasNextPage ? (
            <div className="text-center">
              <Button variant="outline" onClick={onLoadMore} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? t('loadingMore') : t('loadMore')}
              </Button>
            </div>
          ) : (
            <p className="flex items-center justify-center gap-2 pt-2 text-center text-xs font-semibold text-text-muted">
              <Flag className="h-4 w-4" aria-hidden />
              {t('timelineEnd')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default TimelineTab;
