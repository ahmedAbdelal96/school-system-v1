'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '@/components/ui/button/Button';

interface WizardStickyFooterProps {
  activeIndex: number;
  totalSteps: number;
  isSaving?: boolean;
  isReviewStep?: boolean;
  onBack: () => void;
  onContinue: () => void;
  onSkip?: () => void;
  continueLabel?: string;
  backLabel?: string;
  skipLabel?: string;
}

export function WizardStickyFooter({
  activeIndex,
  totalSteps,
  isSaving = false,
  isReviewStep = false,
  onBack,
  onContinue,
  onSkip,
  continueLabel = 'Save & continue',
  backLabel = 'Back',
  skipLabel = 'Skip step',
}: WizardStickyFooterProps) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 md:-mx-6 md:-mb-6 mt-8 rounded-b-2xl border-t border-border-strong bg-surface-primary/95 backdrop-blur p-4 md:px-6 shadow-theme-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          disabled={activeIndex === 0 || isSaving}
          onClick={onBack}
          startIcon={<ChevronLeft className="h-4 w-4 rtl:rotate-180" />}
        >
          {backLabel}
        </Button>

        <div className="flex items-center gap-3">
          {onSkip && activeIndex < totalSteps - 1 && !isReviewStep && (
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={onSkip}
            >
              {skipLabel}
            </Button>
          )}

          {!isReviewStep && (
            <Button
              variant="primary"
              onClick={onContinue}
              isLoading={isSaving}
              disabled={isSaving}
              endIcon={<ChevronRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {continueLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default WizardStickyFooter;
