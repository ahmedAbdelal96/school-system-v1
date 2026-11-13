'use client';

import React from 'react';

export type WizardSaveStatus = 'saved' | 'saving' | 'unsaved';

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  isOptional?: boolean;
}

export interface WizardProps {
  title: string;
  description?: string;
  steps: WizardStep[];
  activeIndex: number;
  completedStepIds?: string[];
  onStepClick: (index: number) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip?: () => void;
  isSaving?: boolean;
  isDirty?: boolean;
  canNavigate?: boolean;
  saveStatus?: WizardSaveStatus;
  progressPercentage?: number;
  completedCount?: number;
  continueLabel?: string;
  backLabel?: string;
  skipLabel?: string;
  summarySlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}
