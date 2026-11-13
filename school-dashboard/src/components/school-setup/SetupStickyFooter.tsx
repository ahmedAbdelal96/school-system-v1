'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Save, ArrowRight } from 'lucide-react';
import Button from '@/components/ui/button/Button';

interface SetupStickyFooterProps {
  activeIndex: number;
  totalSteps: number;
  isSaving: boolean;
  isReviewStep: boolean;
  onBack: () => void;
  onSave: () => void;
  onSkip?: () => void;
}

export default function SetupStickyFooter({
  activeIndex,
  totalSteps,
  isSaving,
  isReviewStep,
  onBack,
  onSave,
  onSkip,
}: SetupStickyFooterProps) {
  const t = useTranslations('schoolSetup');

  return (
    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 md:-mx-6 md:-mb-6 mt-8 rounded-b-2xl border-t border-border-strong bg-surface-primary/95 backdrop-blur p-4 md:px-6 shadow-theme-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          disabled={activeIndex === 0 || isSaving}
          onClick={onBack}
          startIcon={<ChevronLeft className="h-4 w-4 rtl:rotate-180" />}
        >
          {t('back')}
        </Button>

        <div className="flex items-center gap-3">
          {onSkip && activeIndex < totalSteps - 1 && !isReviewStep && (
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={onSkip}
            >
              {t('skipOptional')}
            </Button>
          )}

          {!isReviewStep && (
            <Button
              variant="primary"
              onClick={onSave}
              isLoading={isSaving}
              disabled={isSaving}
              endIcon={<ChevronRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('saveContinue')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
