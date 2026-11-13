'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Clock, Cloud, CloudOff, RefreshCw } from 'lucide-react';

interface SetupHeaderProps {
  completedCount: number;
  totalSteps: number;
  progressPercentage: number;
  saveStatus: 'saved' | 'saving' | 'unsaved';
}

export default function SetupHeader({
  completedCount,
  totalSteps,
  progressPercentage,
  saveStatus,
}: SetupHeaderProps) {
  const t = useTranslations('schoolSetup');

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 md:p-6 shadow-theme-xs mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">
              {t('title')}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                saveStatus === 'saved'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                  : saveStatus === 'saving'
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
              }`}
            >
              {saveStatus === 'saved' && (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {t('saved')}
                </>
              )}
              {saveStatus === 'saving' && (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600 dark:text-amber-400" />
                  {t('saving')}
                </>
              )}
              {saveStatus === 'unsaved' && (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  {t('unsaved')}
                </>
              )}
            </span>
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            {t('description')}
          </p>
        </div>

        <div className="flex items-center gap-4 self-start md:self-auto">
          <div className="text-end">
            <div className="text-xs font-medium text-text-secondary">
              {t('stepProgress', { completed: completedCount, total: totalSteps })}
            </div>
            <div className="text-lg font-bold text-primary">
              {progressPercentage}%
            </div>
          </div>
          <div className="w-24 md:w-32 bg-surface-tertiary h-2.5 rounded-full overflow-hidden border border-border-light">
            <div
              className="bg-primary h-full rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
