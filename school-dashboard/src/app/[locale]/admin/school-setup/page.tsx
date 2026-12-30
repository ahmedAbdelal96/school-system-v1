'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import {
  useCompleteSchoolSetup,
  useSaveSchoolSetup,
  useSchoolSetup,
} from '@/lib/api/hooks/use-school-setup';
import type { SchoolSetupStep } from '@/lib/api/school-setup';
import { useSidebarStore } from '@/stores';
import { calculateSchoolSchedule } from '@/lib/utils/schedule-calculator';
import { WizardContainer, WizardStep } from '@/components/ui/wizard';

import SetupSummaryPanel from '@/components/school-setup/SetupSummaryPanel';
import SetupStepIdentity from '@/components/school-setup/SetupStepIdentity';
import SetupStepCalendar from '@/components/school-setup/SetupStepCalendar';
import SetupStepStructure from '@/components/school-setup/SetupStepStructure';
import SetupStepGrading from '@/components/school-setup/SetupStepGrading';
import SetupStepModules from '@/components/school-setup/SetupStepModules';
import SetupStepReview from '@/components/school-setup/SetupStepReview';

const steps: SchoolSetupStep[] = [
  'identity',
  'calendar',
  'structure',
  'grading',
  'modules',
  'review',
];

export default function SchoolSetupPage() {
  const t = useTranslations('schoolSetup');
  const locale = useLocale();
  const router = useRouter();

  const { data: me } = useMe();
  const schoolId = me?.user?.schoolId;
  const setup = useSchoolSetup(schoolId);
  const save = useSaveSchoolSetup(schoolId || '');
  const complete = useCompleteSchoolSetup(schoolId || '');

  const [activeIndex, setActiveIndex] = useState(0);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const step = steps[activeIndex];
  const snapshot = setup.data;

  // Sidebar temporary collapse for setup focus
  useEffect(() => {
    const wasExpanded = useSidebarStore.getState().isExpanded;
    if (wasExpanded) {
      useSidebarStore.setState({ isExpanded: false });
    }
    return () => {
      if (wasExpanded) {
        useSidebarStore.setState({ isExpanded: true });
      }
    };
  }, []);

  const isDirty = Object.keys(form).length > 0;

  const settings = snapshot?.settings as Record<string, any> | null;
  const school = snapshot?.school as Record<string, any> | undefined;

  const defaultCalendarValues = useMemo(() => {
    return {
      timezone: settings?.timezone || 'Africa/Cairo',
      currency: settings?.currency || '',
      weekStartDay: settings?.weekStartDay || 'Sunday',
      schoolDayStartTime: settings?.schoolDayStartTime || '08:00',
      schoolDayEndTime: settings?.schoolDayEndTime || '14:00',
      periodDurationMinutes: String(settings?.periodDurationMinutes || 45),
      periodCount: String(settings?.periodCount || 7),
    };
  }, [settings]);

  const values = useMemo<Record<string, any>>(
    () => ({
      ...defaultCalendarValues,
      ...school,
      ...settings,
      ...form,
    }),
    [defaultCalendarValues, school, settings, form]
  );

  if (setup.isLoading || !schoolId) {
    return (
      <div className="flex h-64 items-center justify-center p-6 text-sm text-text-secondary">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>{t('loading')}</span>
        </div>
      </div>
    );
  }

  if (setup.isError || !snapshot) {
    return (
      <div className="rounded-2xl border border-error-500/20 bg-error-50 dark:bg-error-950/20 p-6 text-error-700 dark:text-error-400">
        <p className="font-semibold">{t('error')}</p>
        <button
          type="button"
          onClick={() => setup.refetch()}
          className="mt-3 text-xs font-bold underline"
        >
          Try Refetching
        </button>
      </div>
    );
  }

  const { checks, completedSteps = [] } = snapshot;

  const completedCount = steps.filter((s) => checks[s]).length;
  const progressPercentage = Math.round((completedCount / (steps.length - 1)) * 100);
  const saveStatus = save.isPending ? 'saving' : isDirty ? 'unsaved' : 'saved';

  const wizardSteps: WizardStep[] = steps.map((s) => ({
    id: s,
    title: t(`steps.${s}`),
    description: t(`stepDesc.${s}`),
  }));

  const update = (key: string, value: string) => {
    setForm((curr) => ({ ...curr, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleApplyModulePreset = (presetValues: Record<string, string>) => {
    setForm((curr) => ({ ...curr, ...presetValues }));
  };

  const handleStepSwitch = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    if (isDirty) {
      const confirmLeave = window.confirm(t('unsavedWarning'));
      if (!confirmLeave) return;
    }
    setForm({});
    setErrors({});
    setActiveIndex(targetIndex);
  };

  const validateCurrentStep = (): boolean => {
    const errs: Record<string, string> = {};
    if (step === 'identity') {
      if (!values.name || !values.name.trim()) {
        errs.name = 'School name is required';
      }
    } else if (step === 'calendar') {
      const calc = calculateSchoolSchedule(
        values.schoolDayStartTime || '08:00',
        values.schoolDayEndTime || '14:00',
        Number(values.periodCount || 7),
        Number(values.periodDurationMinutes || 45)
      );

      if (calc.isInvalidTimeRange) {
        errs.schoolDayEndTime = 'School day end time must be strictly after start time';
      } else if (calc.isPeriodOverflow) {
        errs.periodCount = 'Configured periods exceed total school day duration';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveStep = async () => {
    if (!validateCurrentStep()) return;

    const data =
      step === 'identity'
        ? {
            name: values.name,
            nameAr: values.nameAr,
            phone: values.phone,
            email: values.email,
            website: values.website,
            address: values.address,
            locale,
          }
        : step === 'calendar'
        ? {
            locale,
            timezone: values.timezone,
            currency: values.currency,
            weekStartDay: values.weekStartDay,
            schoolDayStartTime: values.schoolDayStartTime,
            schoolDayEndTime: values.schoolDayEndTime,
            periodDurationMinutes: Number(values.periodDurationMinutes || 45),
            periodCount: Number(values.periodCount || 7),
          }
        : step === 'modules'
        ? {
            enableAttendance: values.enableAttendance !== 'false',
            enableHomework: values.enableHomework !== 'false',
            enableExams: values.enableExams !== 'false',
            enableLibrary: values.enableLibrary !== 'false',
            enableTransport: values.enableTransport === 'true',
            enableActivities: values.enableActivities !== 'false',
            enableCafeteria: values.enableCafeteria !== 'false',
            enableChat: values.enableChat !== 'false',
          }
        : {};

    try {
      if (Object.keys(data).length > 0) {
        await save.mutateAsync({ step, data });
      }
      setForm({});
      setErrors({});
      if (activeIndex < steps.length - 1) {
        setActiveIndex((idx) => idx + 1);
      }
    } catch (err: any) {
      // Error toast handled by hook
    }
  };

  const handleSkipStep = () => {
    if (isDirty) {
      const confirmSkip = window.confirm(t('unsavedWarning'));
      if (!confirmSkip) return;
    }
    setForm({});
    setErrors({});
    if (activeIndex < steps.length - 1) {
      setActiveIndex((idx) => idx + 1);
    }
  };

  const handleCompleteSetup = async () => {
    try {
      await complete.mutateAsync();
      router.push(`/${locale}/admin/dashboard`);
    } catch (err) {
      // Handled by hook toast
    }
  };

  return (
    <>
    <div className="mb-4 flex justify-end">
      <button
        type="button"
        onClick={() => router.push(`/${locale}/admin/school-setup/country-template`)}
        className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-primary hover:bg-surface-tertiary"
      >
        {t('template.openAction')}
      </button>
    </div>
    <WizardContainer
      title={t('title')}
      description={t('description')}
      steps={wizardSteps}
      activeIndex={activeIndex}
      completedStepIds={completedSteps}
      onStepClick={handleStepSwitch}
      onBack={() => handleStepSwitch(activeIndex - 1)}
      onContinue={handleSaveStep}
      onSkip={handleSkipStep}
      isSaving={save.isPending}
      isDirty={isDirty}
      saveStatus={saveStatus}
      progressPercentage={progressPercentage}
      completedCount={completedCount}
      continueLabel={t('saveContinue')}
      backLabel={t('back')}
      skipLabel={t('skipOptional')}
      summarySlot={
        <SetupSummaryPanel
          setupData={snapshot}
          steps={steps}
          activeIndex={activeIndex}
          onNavigateStep={handleStepSwitch}
        />
      }
    >
      {step === 'identity' && (
        <SetupStepIdentity
          values={values}
          onChange={update}
          errors={errors}
        />
      )}

      {step === 'calendar' && (
        <SetupStepCalendar
          values={values}
          onChange={update}
          errors={errors}
          currencyLocked={Boolean(snapshot.currencyLocked)}
        />
      )}

      {step === 'structure' && (
        <SetupStepStructure
          schoolId={schoolId}
          counts={snapshot.counts}
          isValid={Boolean(checks.structure)}
        />
      )}

      {step === 'grading' && (
        <SetupStepGrading
          schoolId={schoolId}
          counts={snapshot.counts}
          isValid={Boolean(checks.grading)}
        />
      )}

      {step === 'modules' && (
        <SetupStepModules
          values={values}
          onChange={update}
          onApplyPreset={handleApplyModulePreset}
        />
      )}

      {step === 'review' && (
        <SetupStepReview
          setupData={snapshot}
          onComplete={handleCompleteSetup}
          isCompleting={complete.isPending}
          onNavigateStep={handleStepSwitch}
          steps={steps}
        />
      )}
    </WizardContainer>
    </>
  );
}
