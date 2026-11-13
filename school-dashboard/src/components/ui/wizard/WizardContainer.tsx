'use client';

import React, { useEffect } from 'react';
import { WizardProps } from './types';
import WizardHeader from './WizardHeader';
import WizardStepper from './WizardStepper';
import WizardStickyFooter from './WizardStickyFooter';

export function WizardContainer({
  title,
  description,
  steps,
  activeIndex,
  completedStepIds = [],
  onStepClick,
  onBack,
  onContinue,
  onSkip,
  isSaving = false,
  isDirty = false,
  saveStatus = 'saved',
  progressPercentage = 0,
  completedCount = 0,
  continueLabel,
  backLabel,
  skipLabel,
  summarySlot,
  children,
  className = '',
}: WizardProps) {
  // Listen to beforeunload for controlled dirty state protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const isReviewStep = activeIndex === steps.length - 1;

  return (
    <div className={`space-y-6 max-w-7xl mx-auto pb-12 ${className}`}>
      {/* 1. Header */}
      <WizardHeader
        title={title}
        description={description}
        saveStatus={saveStatus}
        completedCount={completedCount}
        totalSteps={steps.length - 1}
        progressPercentage={progressPercentage}
      />

      {/* 2. Stepper */}
      <WizardStepper
        steps={steps}
        activeIndex={activeIndex}
        completedStepIds={completedStepIds}
        onStepClick={onStepClick}
      />

      {/* 3. Main Content & Optional Summary Panel */}
      <div className={`grid gap-6 ${summarySlot ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        {/* Main Form Area */}
        <div className={summarySlot ? 'lg:col-span-2' : 'col-span-1'}>
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 md:p-6 shadow-theme-xs flex flex-col justify-between min-h-[460px] relative">
            <div>{children}</div>

            {/* Sticky Actions Footer */}
            <WizardStickyFooter
              activeIndex={activeIndex}
              totalSteps={steps.length}
              isSaving={isSaving}
              isReviewStep={isReviewStep}
              onBack={onBack}
              onContinue={onContinue}
              onSkip={onSkip}
              continueLabel={continueLabel}
              backLabel={backLabel}
              skipLabel={skipLabel}
            />
          </div>
        </div>

        {/* Summary Slot (1/3 width on desktop) */}
        {summarySlot && <div className="lg:col-span-1">{summarySlot}</div>}
      </div>
    </div>
  );
}

export default WizardContainer;
