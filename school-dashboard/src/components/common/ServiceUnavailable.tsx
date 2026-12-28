'use client';

import { useTranslations } from 'next-intl';
import { ShieldAlert } from 'lucide-react';
import Button from '@/components/ui/button/Button';

/** A recoverable failure before a protected portal can be opened. */
export function ServiceUnavailable() {
  const t = useTranslations('common.serviceUnavailablePage');

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <section role="alert" className="w-full max-w-lg rounded-2xl border border-border-light bg-surface-primary p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-domain-alerts-soft text-domain-alerts">
          <ShieldAlert aria-hidden="true" className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">{t('title')}</h1>
        <p className="mt-3 leading-7 text-text-secondary">{t('description')}</p>
        <p className="mt-2 text-sm leading-6 text-text-muted">{t('help')}</p>
        <Button className="mt-6 min-h-11" onClick={() => window.location.reload()}>
          {t('retry')}
        </Button>
      </section>
    </main>
  );
}
