# Reusable Wizard System Developer Guide

## Architecture

The reusable wizard system is located under `src/components/ui/wizard/` in `school-dashboard`. It provides a domain-agnostic, accessible, and responsive multi-step wizard UI layout.

### Shared Components

* **`WizardContainer`**: Top-level layout container managing page header, stepper, optional 2-column summary slot, content card, sticky footer, and controlled `isDirty` protection.
* **`WizardHeader`**: Renders page title, short description, step counter, progress percentage bar, and live save status badge (`Saved`, `Saving...`, `Unsaved`).
* **`WizardStepper`**: Renders a desktop horizontal step progress bar + mobile scrollable step pills with checkmarks, active indicator, and step click handlers.
* **`WizardStickyFooter`**: Renders sticky bottom actions (Back, Continue/Save, Skip) with loading spinner and disabled state handling.

## Public API & Controlled Props

```typescript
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
  saveStatus?: 'saved' | 'saving' | 'unsaved';
  progressPercentage?: number;
  completedCount?: number;
  continueLabel?: string;
  backLabel?: string;
  skipLabel?: string;
  summarySlot?: React.ReactNode;
  children: React.ReactNode;
}
```

## Consuming Pages

* **School Setup (`/admin/school-setup`)**: Consumes `WizardContainer` with custom `SetupSummaryPanel` passed to `summarySlot`.
* **Student Admission (`/admin/students/admission`)**: Consumes `WizardContainer` with 4 steps and 3 admission mode choices.
