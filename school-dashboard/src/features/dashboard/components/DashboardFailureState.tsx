'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/button/Button';

interface DashboardFailureStateProps {
  onRetry: () => void;
}

export function DashboardFailureState({ onRetry }: DashboardFailureStateProps) {
  const t = useTranslations('dashboard');

  return (
    <div
      className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-error-200 bg-surface-elevated px-6 py-12 text-center shadow-theme-xs dark:border-error-900/40"
      role="alert"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-error-500/10 text-error-600 dark:text-error-400">
        <AlertTriangle className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold text-text-primary">
        {t('executive.errors.dashboardUnavailable')}
      </h2>
      <p className="mt-2 max-w-md text-sm text-text-muted">
        {t('executive.errors.dashboardUnavailableDescription')}
      </p>
      <Button type="button" className="mt-6" onClick={onRetry}>
        {t('executive.errors.retry')}
      </Button>
    </div>
  );
}

export default DashboardFailureState;
