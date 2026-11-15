'use client';

import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import SelfServicePasswordChangeForm from './SelfServicePasswordChangeForm';

export default function AccountSecurityPage() {
  const t = useTranslations('auth');

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6" aria-labelledby="profile-page-title">
      <header className="space-y-2">
        <h1 id="profile-page-title" className="text-2xl font-bold text-text-primary lg:text-3xl">
          {t('profilePageTitle')}
        </h1>
        <p className="text-sm text-text-secondary lg:text-base">
          {t('profilePageDescription')}
        </p>
      </header>

      <section
        className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs sm:p-7"
        aria-labelledby="password-section-title"
      >
        <div className="mb-6 flex items-start gap-4 border-b border-border-light pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="password-section-title" className="text-lg font-semibold text-text-primary">
              {t('selfServicePasswordTitle')}
            </h2>
            <p className="mt-1 text-sm leading-6 text-text-secondary">
              {t('selfServicePasswordDescription')}
            </p>
          </div>
        </div>

        <SelfServicePasswordChangeForm />
      </section>
    </main>
  );
}
