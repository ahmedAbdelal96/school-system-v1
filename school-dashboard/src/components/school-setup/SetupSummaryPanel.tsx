'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, AlertCircle, Clock, Info } from 'lucide-react';
import type { SchoolSetupSnapshot, SchoolSetupStep } from '@/lib/api/school-setup';

interface SetupSummaryPanelProps {
  setupData: SchoolSetupSnapshot;
  steps: SchoolSetupStep[];
  activeIndex: number;
  onNavigateStep: (index: number) => void;
}

const STEP_TIME_ESTIMATES: Record<SchoolSetupStep, number> = {
  identity: 1,
  calendar: 1,
  structure: 2,
  grading: 1,
  modules: 1,
  review: 1,
};

export default function SetupSummaryPanel({
  setupData,
  steps,
  activeIndex,
  onNavigateStep,
}: SetupSummaryPanelProps) {
  const t = useTranslations('schoolSetup');
  const { checks, requiredSteps } = setupData;

  // Calculate dynamic estimated effort in minutes from incomplete steps
  const remainingMinutes = steps.reduce((sum, s) => {
    if (s === 'review') return sum;
    return checks[s] ? sum : sum + (STEP_TIME_ESTIMATES[s] || 1);
  }, 0);

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-5">
      <div className="flex items-center justify-between border-b border-border-light pb-3">
        <h3 className="font-bold text-text-primary text-base flex items-center gap-2">
          {t('summaryTitle')}
        </h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-tertiary px-2.5 py-1 text-xs font-semibold text-text-secondary border border-border-light">
          <Clock className="h-3.5 w-3.5 text-primary" />
          ~{remainingMinutes} {t('minutes')}
        </span>
      </div>

      {/* Completed Items */}
      <div>
        <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          {t('completedItems')}
        </div>
        <div className="space-y-1.5">
          {steps.map((step, idx) => {
            if (!checks[step]) return null;
            return (
              <button
                key={step}
                type="button"
                onClick={() => onNavigateStep(idx)}
                className="w-full flex items-center justify-between rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 text-xs text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/40 transition-colors text-start"
              >
                <span className="font-medium">{t(`steps.${step}`)}</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              </button>
            );
          })}
          {Object.values(checks).every((val) => !val) && (
            <div className="text-xs text-text-secondary italic">None completed yet</div>
          )}
        </div>
      </div>

      {/* Missing Required Items */}
      <div>
        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4" />
          {t('missingRequired')}
        </div>
        <div className="space-y-1.5">
          {steps.map((step, idx) => {
            if (checks[step] || step === 'modules' || step === 'review') return null;
            return (
              <button
                key={step}
                type="button"
                onClick={() => onNavigateStep(idx)}
                className={`w-full flex items-center justify-between rounded-xl p-2.5 text-xs text-start transition-colors ${
                  idx === activeIndex
                    ? 'bg-primary/10 border border-primary/30 text-primary font-semibold'
                    : 'bg-amber-50/50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 hover:bg-amber-100/50'
                }`}
              >
                <span>{t(`steps.${step}`)}</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                  {t('needsAttention')}
                </span>
              </button>
            );
          })}
          {requiredSteps.every((s) => checks[s]) && (
            <div className="text-xs text-emerald-600 font-medium">All required steps complete</div>
          )}
        </div>
      </div>

      {/* Optional Items */}
      <div>
        <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Info className="h-4 w-4 text-primary" />
          {t('optionalModules')}
        </div>
        <div className="rounded-xl bg-surface-tertiary p-3 text-xs text-text-secondary space-y-1">
          <div className="flex justify-between items-center">
            <span>{t('steps.modules')}</span>
            <span className={checks.modules ? 'text-emerald-600 font-medium' : 'text-text-secondary'}>
              {checks.modules ? t('completedItems') : t('modules.tagOptional')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
