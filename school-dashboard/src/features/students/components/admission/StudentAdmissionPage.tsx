'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, UserPlus, Clock, Check, UserCheck, AlertCircle } from 'lucide-react';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAcademicYearList, useCurrentAcademicYear } from '@/lib/api/hooks/use-academic-years';
import { useGradeLevels, useClassesByGrade } from '@/lib/api/hooks/use-academic';
import { useAdminParentsList } from '@/lib/api/hooks/use-admin-parents';
import {
  useCreateStudentAdmission,
  useStudentAdmissionDuplicates,
} from '@/lib/api/hooks/use-student-admission';
import type { CreateStudentAdmissionDto } from '@/types/student-admission';
import type { WizardStep } from '@/components/ui/wizard';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import Button from '@/components/ui/button/Button';

type FormState = Record<string, string>;
type AdmissionMode = 'profile_only' | 'enroll_later' | 'enroll_now';

function useDebouncedValue(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function StudentAdmissionPage() {
  const t = useTranslations('studentAdmission');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();

  const meQuery = useMe();
  const { data: me } = meQuery;
  const schoolId = me?.user?.schoolId;

  const [activeIndex, setActiveIndex] = useState(0);
  const [admissionMode, setAdmissionMode] = useState<AdmissionMode>('enroll_now');
  const [form, setForm] = useState<FormState>({});
  const [guardianMode, setGuardianMode] = useState<'existing' | 'new'>('existing');
  const [parentSearch, setParentSearch] = useState('');
  const [selectedParentId, setSelectedParentId] = useState('');
  const [admissionKey] = useState(
    () => `admission-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  const lastSubmission = useRef<CreateStudentAdmissionDto | null>(null);
  const [uncertain, setUncertain] = useState(false);

  const years = useAcademicYearList({ page: 1, limit: 100 });
  const currentYear = useCurrentAcademicYear();
  const grades = useGradeLevels(schoolId);
  const classes = useClassesByGrade(form.gradeLevelId);
  const debouncedSearch = useDebouncedValue(parentSearch.trim());
  const debouncedEmail = useDebouncedValue(form.email?.trim() || '');
  const debouncedNationalId = useDebouncedValue(form.nationalId?.trim() || '');
  const debouncedAdmissionNumber = useDebouncedValue(form.admissionNumber?.trim() || '');
  const parents = useAdminParentsList({
    search: debouncedSearch || undefined,
    page: 1,
    limit: 20,
  }, activeIndex === 1 && guardianMode === 'existing');
  const duplicates = useStudentAdmissionDuplicates({
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(debouncedEmail) ? debouncedEmail : '',
    nationalId: debouncedNationalId,
    admissionNumber: debouncedAdmissionNumber,
  });
  const create = useCreateStudentAdmission();

  const activeYears = useMemo(
    () => (years.data?.data || []).filter((year) => year.status === 'active'),
    [years.data]
  );
  const gradeRows = grades.data?.data || [];
  const classRows = classes.data || [];
  const parentRows = parents.data?.data || [];
  const academicYearId = admissionMode === 'profile_only' ? '' : (form.academicYearId ?? currentYear.data?.id ?? '');
  const selectedParent = parentRows.find((parent) => parent.userId === selectedParentId);
  const [selectedParentName, setSelectedParentName] = useState('');

  const isDirty = Object.keys(form).length > 0 || Boolean(selectedParentId);
  const duplicateFound = debouncedEmail === (form.email?.trim() || '') && debouncedNationalId === (form.nationalId?.trim() || '') && debouncedAdmissionNumber === (form.admissionNumber?.trim() || '') && Boolean(
    duplicates.data?.email ||
      duplicates.data?.nationalId ||
      duplicates.data?.admissionNumber
  );

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (isDirty && !create.isSuccess) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty, create.isSuccess]);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error, activeIndex]);

  const wizardSteps: WizardStep[] = [
    { id: 'profile', title: t('steps.profile'), description: t('stepDesc.profile') },
    { id: 'guardian', title: t('steps.guardian'), description: t('stepDesc.guardian') },
    { id: 'placement', title: t('steps.placement'), description: t('stepDesc.placement') },
    { id: 'review', title: t('steps.review'), description: t('stepDesc.review') },
  ];

  const update = (key: string, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (error) setError('');
  };

  const handleModeChange = (mode: AdmissionMode) => {
    setAdmissionMode(mode);
    if (mode === 'profile_only') {
      update('academicYearId', '');
      update('gradeLevelId', '');
      update('classId', '');
    } else if (mode === 'enroll_later') {
      update('classId', '');
    }
  };

  const validateStep = (step: number): boolean => {
    setError('');
    if (step === 0) {
      if (!form.fullName || !form.fullName.trim()) {
        setError(t('validation.nameRequired'));
        return false;
      }
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        setError(t('validation.emailInvalid'));
        return false;
      }
    } else if (step === 1 && guardianMode === 'existing' && (parentSearch.trim() || form.relationship?.trim()) && !selectedParentId) {
      setError(t('validation.guardianSelection'));
      return false;
    } else if (step === 1 && guardianMode === 'new') {
      const hasGuardianInput = Boolean(form.guardianName || form.guardianNameAr || form.guardianEmail || form.guardianPhone || form.relationship);
      if (hasGuardianInput && (!form.guardianName?.trim() || !form.guardianEmail?.trim())) {
        setError(t('validation.guardianRequired'));
        return false;
      }
      if (form.guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardianEmail.trim())) {
        setError(t('validation.guardianEmailInvalid'));
        return false;
      }
    } else if (step === 2) {
      if (admissionMode === 'enroll_later' || admissionMode === 'enroll_now') {
        if (!academicYearId || !form.gradeLevelId) {
          setError(t('validation.required'));
          return false;
        }
      }
      if (admissionMode === 'enroll_now') {
        if (!form.classId) {
          setError(t('validation.required'));
          return false;
        }
      }
    }
    return true;
  };

  const handleContinue = () => {
    if (!validateStep(activeIndex)) return;
    if (activeIndex < wizardSteps.length - 1) {
      setActiveIndex((idx) => idx + 1);
    }
  };

  const handleSubmitAdmission = async () => {
    setError('');
    if (!uncertain) {
      for (let step = 0; step < 3; step++) {
        if (!validateStep(step)) {
          setActiveIndex(step);
          return;
        }
      }
      if (duplicateFound) {
        setError(t('validation.duplicate'));
        return;
      }
    }

    try {
      const payload: CreateStudentAdmissionDto = {
        fullName: form.fullName.trim(),
        nameAr: form.nameAr?.trim() || undefined,
        email: form.email?.trim() || undefined,
        phone: form.phone?.trim() || undefined,
        birthDate: form.birthDate || undefined,
        gender: form.gender,
        nationality: form.nationality,
        address: form.address,
        nationalId: form.nationalId,
        admissionNumber: form.admissionNumber,
        admissionKey,
        guardians:
          guardianMode === 'existing' && selectedParentId
            ? [
                {
                  parentId: selectedParentId,
                  relationship: form.relationship || undefined,
                  isPrimary: true,
                },
              ]
            : guardianMode === 'new' && form.guardianName && form.guardianEmail
            ? [
                {
                  create: {
                    fullName: form.guardianName,
                    nameAr: form.guardianNameAr,
                    email: form.guardianEmail,
                    phone: form.guardianPhone,
                  },
                  relationship: form.relationship || undefined,
                  isPrimary: true,
                },
              ]
            : [],
      };

      if (admissionMode === 'enroll_later' || admissionMode === 'enroll_now') {
        payload.academicYearId = academicYearId;
        payload.gradeLevelId = form.gradeLevelId;
      }

      if (admissionMode === 'enroll_now') {
        payload.classId = form.classId;
      }

      const submitted = uncertain && lastSubmission.current ? lastSubmission.current : payload;
      lastSubmission.current = submitted;
      const response = await create.mutateAsync(submitted);
      setUncertain(false);
      toast.success(t('success'));
      router.push(`/${locale}/admin/students/${response.data.student.id}`);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (uncertain || !status || status >= 500) {
        setUncertain(true);
        void queryClient.invalidateQueries({ queryKey: ['students'] });
        setError(t('validation.uncertain'));
      } else {
        setUncertain(false);
        setError(status === 409 ? t('validation.conflict') : status === 403 ? t('validation.forbidden') : t('validation.failed'));
      }
    }
  };

  if (!schoolId) {
    if (meQuery.isError || meQuery.fetchStatus === 'idle') {
      return <div role="alert" className="rounded-xl border border-border-light bg-surface-primary p-6 text-text-primary"><p>{t('sessionUnavailable')}</p><Button variant="outline" onClick={() => void meQuery.refetch()}>{t('actions.retry')}</Button></div>;
    }
    return (
      <div className="flex h-64 items-center justify-center p-6 text-sm text-text-secondary">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>{t('loading')}</span>
        </div>
      </div>
    );
  }

  if (Array.isArray(me?.user?.roles) && !me.user.roles.some((role) => role === 'Admin' || role === 'Superadmin')) {
    return <div role="alert" className="rounded-xl border border-border-light bg-surface-primary p-6 text-text-primary">{t('validation.forbidden')}</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      <header className="rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs md:p-6">
        <h1 className="text-xl font-bold text-text-primary md:text-2xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('description')}</p>
        <nav aria-label={t('progressLabel')} className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {wizardSteps.map((step, index) => (
            <button key={step.id} type="button" disabled={index > activeIndex || create.isPending || uncertain}
              onClick={() => { setError(''); setActiveIndex(index); }} aria-current={index === activeIndex ? 'step' : undefined}
              className={`min-h-11 rounded-xl border px-3 py-2 text-start text-sm ${index === activeIndex ? 'border-primary bg-primary-light font-semibold text-primary' : 'border-border-light text-text-secondary disabled:opacity-60'}`}>
              <span className="me-2">{index + 1}</span>{step.title}
            </button>
          ))}
        </nav>
      </header>
      <main className="rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs md:p-6">
      {error && <div ref={errorRef} tabIndex={-1} role="alert" className="mb-5 rounded-xl border border-error-200 bg-error-50 p-3 text-sm text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300">{error}</div>}
      {/* Step 0: Student Profile */}
      {activeIndex === 0 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.profile')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.profile')}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="student-full-name" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.fullName')} <span className="text-error-600">*</span>
              </label>
              <Input
                id="student-full-name"
                value={form.fullName || ''}
                onChange={(e) => update('fullName', e.target.value)}
                autoComplete="name"
                required
              />
            </div>

            <div>
              <label htmlFor="student-name-ar" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nameAr')}
              </label>
              <Input
                id="student-name-ar"
                value={form.nameAr || ''}
                onChange={(e) => update('nameAr', e.target.value)}
                dir="rtl"
              />
            </div>

            <details className="md:col-span-2 rounded-xl border border-border-light bg-surface-secondary p-4">
              <summary className="cursor-pointer text-sm font-semibold text-primary">{t('additionalDetails')}</summary>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="admission-email" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.email')}
              </label>
              <Input
                id="admission-email"
                type="email"
                value={form.email || ''}
                onChange={(e) => update('email', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admission-phone" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.phone')}
              </label>
              <Input
                id="admission-phone"
                type="tel"
                value={form.phone || ''}
                onChange={(e) => update('phone', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admission-birthDate" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.birthDate')}
              </label>
              <Input
                id="admission-birthDate"
                type="date"
                value={form.birthDate || ''}
                onChange={(event) => update('birthDate', event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admission-gender" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.gender')}
              </label>
              <NativeSelect
                id="admission-gender"
                value={form.gender || ''}
                onChange={(e) => update('gender', e.target.value)}
              >
                <option value="">{t('select')}</option>
                <option value="Male">{t('gender.male')}</option>
                <option value="Female">{t('gender.female')}</option>
              </NativeSelect>
            </div>

            <div>
              <label htmlFor="admission-nationality" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nationality')}
              </label>
              <Input
                id="admission-nationality"
                value={form.nationality || ''}
                onChange={(e) => update('nationality', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admission-nationalId" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nationalId')}
              </label>
              <Input
                id="admission-nationalId"
                value={form.nationalId || ''}
                onChange={(e) => update('nationalId', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admission-admissionNumber" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.admissionNumber')}
              </label>
              <Input
                id="admission-admissionNumber"
                value={form.admissionNumber || ''}
                onChange={(e) => update('admissionNumber', e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="admission-address" className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.address')}
              </label>
              <Input
                id="admission-address"
                value={form.address || ''}
                onChange={(e) => update('address', e.target.value)}
              />
            </div>
              </div>
            </details>
          </div>
          {duplicates.isFetching && <p role="status" className="text-sm text-text-secondary">{t('checkingDuplicates')}</p>}
          {duplicates.isError && <p role="status" className="text-sm text-text-secondary">{t('duplicateCheckUnavailable')}</p>}
          {duplicateFound && <p role="alert" className="text-sm text-error-700">{t('validation.duplicate')}</p>}
        </div>
      )}

      {/* Step 1: Guardian Selection */}
      {activeIndex === 1 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.guardian')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.guardian')}</p>
            <p className="mt-2 text-sm text-text-secondary">{t('guardian.optionalHint')}</p>
          </div>

          <div className="flex gap-2">
            <Button
              variant={guardianMode === 'existing' ? 'primary' : 'outline'}
              aria-pressed={guardianMode === 'existing'}
              onClick={() => setGuardianMode('existing')}
            >
              {t('guardian.existing')}
            </Button>
            <Button
              variant={guardianMode === 'new' ? 'primary' : 'outline'}
              aria-pressed={guardianMode === 'new'}
              onClick={() => setGuardianMode('new')}
              startIcon={<UserPlus className="h-4 w-4" />}
            >
              {t('guardian.new')}
            </Button>
          </div>

          {guardianMode === 'existing' ? (
            <div className="space-y-3">
              <label htmlFor="guardian-search" className="block text-sm font-medium text-text-primary">{t('guardian.searchLabel')}</label>
              <Input
                id="guardian-search"
                value={parentSearch}
                onChange={(e) => setParentSearch(e.target.value)}
                placeholder={t('guardian.search')}
              />
              {selectedParentId && <p className="text-sm text-text-primary">{t('guardian.selected', { name: selectedParentName })} <button type="button" className="ms-2 min-h-11 text-primary underline" onClick={() => { setSelectedParentId(''); setSelectedParentName(''); }}>{t('guardian.remove')}</button></p>}
              {parents.isLoading && <p role="status" className="text-sm text-text-secondary">{t('guardian.loading')}</p>}
              {parents.isError && <div role="alert" className="text-sm text-text-primary"><p>{t('guardian.loadError')}</p><Button variant="outline" onClick={() => void parents.refetch()}>{t('actions.retry')}</Button></div>}
              {parents.isSuccess && parentRows.length === 0 && <p className="text-sm text-text-secondary">{t('guardian.empty')}</p>}
              {parents.data && parents.data.total > parentRows.length && <p className="text-sm text-text-secondary">{t('guardian.searchHint')}</p>}
              <div className="max-h-56 overflow-y-auto space-y-2">
                {parentRows.map((parent) => (
                  <button
                    type="button"
                    key={parent.id}
                    onClick={() => { setSelectedParentId(parent.userId); setSelectedParentName(parent.users?.nameAr && locale === 'ar' ? parent.users.nameAr : parent.users?.fullName || ''); }}
                    aria-pressed={selectedParentId === parent.userId}
                    className={`block w-full rounded-xl border p-3 text-start transition-colors ${
                      selectedParentId === parent.userId
                        ? 'border-primary bg-primary/5 font-semibold text-text-primary'
                        : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                    }`}
                  >
                    <div>{locale === 'ar' && parent.users?.nameAr ? parent.users.nameAr : parent.users?.fullName}</div>
                    <div className="text-xs text-text-secondary">{parent.users?.email}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="admission-guardianName" className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianName')} <span className="text-error-600">*</span>
                </label>
                <Input
                  id="admission-guardianName"
                value={form.guardianName || ''}
                  onChange={(e) => update('guardianName', e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="admission-guardianNameAr" className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianNameAr')}
                </label>
                <Input
                  id="admission-guardianNameAr"
                value={form.guardianNameAr || ''}
                  onChange={(e) => update('guardianNameAr', e.target.value)}
                  dir="rtl"
                />
              </div>

              <div>
                <label htmlFor="admission-guardianEmail" className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianEmail')} <span className="text-error-600">*</span>
                </label>
                <Input
                  id="admission-guardianEmail"
                type="email"
                  value={form.guardianEmail || ''}
                  onChange={(e) => update('guardianEmail', e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="admission-guardianPhone" className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianPhone')}
                </label>
                <Input
                  id="admission-guardianPhone"
                type="tel"
                  value={form.guardianPhone || ''}
                  onChange={(e) => update('guardianPhone', e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="admission-relationship" className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.relationship')}
            </label>
            <Input
              id="admission-relationship"
                value={form.relationship || ''}
              onChange={(e) => update('relationship', e.target.value)}
              placeholder={t('guardian.relationshipPlaceholder')}
            />
          </div>
        </div>
      )}

      {/* Step 2: Academic Placement & Options */}
      {activeIndex === 2 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.placement')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.placement')}</p>
          </div>

          {/* Admission Mode Radio Cards */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-text-secondary block">
              {t('modes.title')}
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              {[
                { id: 'profile_only', title: t('modes.profileOnly'), icon: UserCheck },
                { id: 'enroll_later', title: t('modes.enrollLater'), icon: Clock },
                { id: 'enroll_now', title: t('modes.enrollNow'), icon: CheckCircle2 },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = admissionMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleModeChange(item.id as AdmissionMode)}
                    className={`rounded-xl border p-4 text-start transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'border-primary bg-primary/5 text-text-primary font-semibold'
                        : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                    }`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people"><Icon className="h-5 w-5" /></span>
                    <span className="text-xs">{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Academic Selection Form (Shown for enroll_later & enroll_now) */}
          {admissionMode !== 'profile_only' && (
            <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
              {(years.isLoading || grades.isLoading) && <p role="status" className="text-sm text-text-secondary">{t('academicLoading')}</p>}
              {(years.isError || grades.isError || (form.gradeLevelId && classes.isError)) && <div role="alert" className="text-sm text-text-primary"><p>{t('academicError')}</p><Button variant="outline" onClick={() => { void years.refetch(); void grades.refetch(); if (form.gradeLevelId) void classes.refetch(); }}>{t('actions.retry')}</Button></div>}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label htmlFor="admission-academicYear" className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.academicYear')} <span className="text-error-600">*</span>
                  </label>
                  <NativeSelect
                    id="admission-academicYear"
                    value={academicYearId}
                    onChange={(e) => update('academicYearId', e.target.value)}
                  >
                    <option value="">{t('select')}</option>
                    {currentYear.data && !activeYears.some((year) => year.id === currentYear.data?.id) && <option value={currentYear.data.id}>{locale === 'ar' ? currentYear.data.nameAr || currentYear.data.name : currentYear.data.name}</option>}
                    {activeYears.map((year) => (
                      <option key={year.id} value={year.id}>
                        {locale === 'ar' && year.nameAr ? year.nameAr : year.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div>
                  <label htmlFor="admission-gradeLevel" className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.gradeLevel')} <span className="text-error-600">*</span>
                  </label>
                  <NativeSelect
                    id="admission-gradeLevel"
                    value={form.gradeLevelId || ''}
                    onChange={(e) => {
                      update('gradeLevelId', e.target.value);
                      update('classId', '');
                    }}
                  >
                    <option value="">{t('select')}</option>
                    {gradeRows.map((grade: any) => (
                      <option key={grade.id} value={grade.id}>
                        {locale === 'ar' && grade.nameAr ? grade.nameAr : grade.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div>
                  <label htmlFor="admission-class" className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.class')}
                    {admissionMode === 'enroll_later' && (
                      <span className="ms-1 text-text-secondary font-normal">{t('optional')}</span>
                    )}
                    {admissionMode === 'enroll_now' && (
                      <span className="text-error-600">*</span>
                    )}
                  </label>
                  <NativeSelect
                    id="admission-class"
                    value={form.classId || ''}
                    disabled={admissionMode === 'enroll_later' || !form.gradeLevelId}
                    onChange={(e) => update('classId', e.target.value)}
                  >
                    <option value="">{t('select')}</option>
                    {classRows.map((row: any) => (
                      <option key={row.id} value={row.id}>
                        {locale === 'ar' && row.nameAr ? row.nameAr : row.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3: Final Review & Confirmation */}
      {activeIndex === 3 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.review')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.review')}</p>
          </div>

          {/* Placement Status Summary Badge */}
          <div className="flex items-center gap-3 rounded-xl border border-border-light bg-surface-secondary p-4 text-text-primary">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people"><UserCheck className="h-5 w-5" /></span>
            <div>
              <div className="font-bold text-sm">
                {admissionMode === 'enroll_now'
                  ? t('placementBadges.assigned')
                  : admissionMode === 'enroll_later'
                  ? t('placementBadges.pending')
                  : t('placementBadges.none')}
              </div>
              <div className="text-xs opacity-80 mt-0.5">
                {t(`placementDescriptions.${admissionMode}`)}
              </div>
            </div>
          </div>

          {/* Summary Details Grid */}
          <div className="rounded-xl border border-border-strong bg-surface-primary p-4 space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="text-text-secondary block">{t('fields.fullName')}</span>
                <span className="font-bold text-text-primary">{form.fullName}</span>
              </div>

              <div>
                <span className="text-text-secondary block">{t('fields.email')}</span>
                <span className="font-bold text-text-primary">{form.email || t('notProvided')}</span>
              </div>

              <div>
                <span className="text-text-secondary block">{t('fields.academicYear')}</span>
                <span className="font-bold text-text-primary">
                  {(() => { const year = activeYears.find((y) => y.id === academicYearId); return (locale === 'ar' ? year?.nameAr : year?.name) || year?.name || t('notProvided'); })()}
                </span>
              </div>
              <div><span className="text-text-secondary block">{t('steps.guardian')}</span><span className="font-bold text-text-primary">{guardianMode === 'new' ? form.guardianName || t('notProvided') : selectedParentName || selectedParent?.users?.fullName || t('notProvided')}</span></div>

              <div>
                <span className="text-text-secondary block">{t('fields.gradeLevel')}</span>
                <span className="font-bold text-text-primary">
                  {gradeRows.find((g: any) => g.id === form.gradeLevelId)?.name || t('notProvided')}
                </span>
              </div>

              <div>
                <span className="text-text-secondary block">{t('fields.class')}</span>
                <span className="font-bold text-text-primary">
                  {classRows.find((c: any) => c.id === form.classId)?.name || t('notProvided')}
                </span>
              </div>
            </div>
          </div>

          {duplicateFound && (
            <div className="rounded-xl border border-error-500/30 bg-error-50 p-3 text-xs text-error-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-error-600" />
              <span>{t('validation.duplicate')}</span>
            </div>
          )}

          <div className="pt-2">
            <Button
              variant="primary"
              onClick={handleSubmitAdmission}
              isLoading={create.isPending}
              disabled={(!uncertain && duplicateFound) || create.isPending}
              startIcon={<Check className="h-4 w-4" />}
            >
              {uncertain ? t('actions.retryOriginal') : t('actions.enroll')}
            </Button>
            {uncertain && <Button variant="outline" className="ms-2" onClick={() => router.push(`/${locale}/admin/students`)}>{t('actions.viewStudents')}</Button>}
          </div>
        </div>
      )}
      <div className="mt-7 flex items-center justify-between gap-3 border-t border-border-light pt-4">
        <Button variant="outline" disabled={activeIndex === 0 || create.isPending || uncertain} onClick={() => { setError(''); setActiveIndex((index) => index - 1); }}>{t('actions.back')}</Button>
        {activeIndex < wizardSteps.length - 1 && <Button variant="primary" disabled={create.isPending} onClick={handleContinue}>{t('actions.continue')}</Button>}
      </div>
      </main>
    </div>
  );
}
