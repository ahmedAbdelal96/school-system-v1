'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronRight } from 'lucide-react';
import type { SchoolSetupStep } from '@/lib/api/school-setup';

interface SetupStepperProps {
  steps: SchoolSetupStep[];
  activeIndex: number;
  completedSteps: SchoolSetupStep[];
  onStepClick: (index: number) => void;
}

export default function SetupStepper({
  steps,
  activeIndex,
  completedSteps,
  onStepClick,
}: SetupStepperProps) {
  const t = useTranslations('schoolSetup');

  const isStepCompleted = (step: SchoolSetupStep, index: number) => {
    return completedSteps.includes(step) || index < activeIndex;
  };

  return (
    <div className="mb-6">
      {/* Desktop Stepper */}
      <div className="hidden lg:block rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs">
        <nav aria-label={t('progress')} className="flex items-center justify-between">
          {steps.map((step, index) => {
            const completed = isStepCompleted(step, index);
            const active = index === activeIndex;
            const canClick = completed || active || index <= activeIndex;

            return (
              <React.Fragment key={step}>
                <button
                  type="button"
                  onClick={() => canClick && onStepClick(index)}
                  disabled={!canClick}
                  className={`flex items-center gap-3 rounded-xl p-2 transition-colors ${
                    canClick ? 'cursor-pointer hover:bg-surface-tertiary' : 'cursor-not-allowed opacity-60'
                  }`}
                  aria-current={active ? 'step' : undefined}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                      active
                        ? 'bg-primary text-white ring-4 ring-primary/15'
                        : completed
                        ? 'bg-emerald-500 text-white dark:bg-emerald-600'
                        : 'bg-surface-tertiary text-text-secondary border border-border-strong'
                    }`}
                  >
                    {completed && !active ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </span>
                  <div className="text-start">
                    <div
                      className={`text-xs font-semibold ${
                        active
                          ? 'text-primary'
                          : completed
                          ? 'text-text-primary'
                          : 'text-text-secondary'
                      }`}
                    >
                      {t(`steps.${step}`)}
                    </div>
                    <div className="text-[11px] text-text-secondary hidden xl:block">
                      {completed && !active ? t('completedItems') : active ? t('needsAttention') : ''}
                    </div>
                  </div>
                </button>

                {index < steps.length - 1 && (
                  <div className="flex-1 px-2">
                    <div
                      className={`h-0.5 w-full rounded-full ${
                        index < activeIndex ? 'bg-emerald-500 dark:bg-emerald-600' : 'bg-border-light'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Mobile & Tablet Compact Stepper */}
      <div className="lg:hidden rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="text-xs font-medium text-text-secondary">
            {t('stepProgress', { completed: activeIndex + 1, total: steps.length })}
          </div>
          <div className="text-xs font-bold text-primary">
            {t(`steps.${steps[activeIndex]}`)}
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {steps.map((step, index) => {
            const completed = isStepCompleted(step, index);
            const active = index === activeIndex;
            const canClick = completed || active || index <= activeIndex;

            return (
              <button
                key={step}
                type="button"
                onClick={() => canClick && onStepClick(index)}
                disabled={!canClick}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                  active
                    ? 'bg-primary text-white'
                    : completed
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                    : 'bg-surface-tertiary text-text-secondary border border-border-light'
                } ${canClick ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    active
                      ? 'bg-white text-primary font-bold'
                      : completed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-border-strong text-text-secondary'
                  }`}
                >
                  {completed && !active ? <Check className="h-2.5 w-2.5" /> : index + 1}
                </span>
                <span>{t(`steps.${step}`)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
