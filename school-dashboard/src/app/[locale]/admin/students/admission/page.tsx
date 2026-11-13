'use client';

import React, { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, UserPlus, Clock, Check, UserCheck, AlertCircle } from 'lucide-react';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useGradeLevels, useClassesByGrade } from '@/lib/api/hooks/use-academic';
import { useAdminParentsList } from '@/lib/api/hooks/use-admin-parents';
import {
  useCreateStudentAdmission,
  useStudentAdmissionDuplicates,
} from '@/lib/api/hooks/use-student-admission';
import { WizardContainer, WizardStep } from '@/components/ui/wizard';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import Button from '@/components/ui/button/Button';

type FormState = Record<string, string>;
type AdmissionMode = 'profile_only' | 'enroll_later' | 'enroll_now';

export default function StudentAdmissionPage() {
  const t = useTranslations('studentAdmission');
  const locale = useLocale();
  const router = useRouter();

  const { data: me } = useMe();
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

  const years = useAcademicYearList({ page: 1, limit: 100 });
  const grades = useGradeLevels(schoolId);
  const classes = useClassesByGrade(form.gradeLevelId);
  const parents = useAdminParentsList({
    search: parentSearch || undefined,
    page: 1,
    limit: 20,
  });
  const duplicates = useStudentAdmissionDuplicates({
    email: form.email,
    nationalId: form.nationalId,
    admissionNumber: form.admissionNumber,
  });
  const create = useCreateStudentAdmission();

  const activeYears = useMemo(
    () => (years.data?.data || []).filter((year) => year.status === 'active'),
    [years.data]
  );
  const gradeRows = grades.data?.data || [];
  const classRows = classes.data || [];
  const parentRows = parents.data?.data || [];

  const isDirty = Object.keys(form).length > 0;
  const duplicateFound = Boolean(
    duplicates.data?.email ||
      duplicates.data?.nationalId ||
      duplicates.data?.admissionNumber
  );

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

  const handleStepSwitch = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    setActiveIndex(targetIndex);
  };

  const validateCurrentStep = (): boolean => {
    setError('');
    if (activeIndex === 0) {
      if (!form.fullName || !form.fullName.trim()) {
        setError(t('validation.required'));
        return false;
      }
    } else if (activeIndex === 2) {
      if (admissionMode === 'enroll_later' || admissionMode === 'enroll_now') {
        if (!form.academicYearId || !form.gradeLevelId) {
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
    if (!validateCurrentStep()) return;
    if (activeIndex < wizardSteps.length - 1) {
      setActiveIndex((idx) => idx + 1);
    }
  };

  const handleSubmitAdmission = async () => {
    setError('');
    if (duplicateFound) {
      setError(t('validation.duplicate'));
      return;
    }

    try {
      const payload: any = {
        fullName: form.fullName,
        nameAr: form.nameAr,
        email: form.email || undefined,
        phone: form.phone,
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
        payload.academicYearId = form.academicYearId;
        payload.gradeLevelId = form.gradeLevelId;
      }

      if (admissionMode === 'enroll_now') {
        payload.classId = form.classId;
      }

      const response = await create.mutateAsync(payload);
      toast.success(t('title') + ' successful!');
      router.push(`/${locale}/admin/students/${response.data.student.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.message || t('validation.failed'));
    }
  };

  if (!schoolId) {
    return (
      <div className="flex h-64 items-center justify-center p-6 text-sm text-text-secondary">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>{t('loading')}</span>
        </div>
      </div>
    );
  }

  return (
    <WizardContainer
      title={t('title')}
      description={t('description')}
      steps={wizardSteps}
      activeIndex={activeIndex}
      onStepClick={handleStepSwitch}
      onBack={() => handleStepSwitch(activeIndex - 1)}
      onContinue={handleContinue}
      isSaving={create.isPending}
      isDirty={isDirty}
      progressPercentage={Math.round(((activeIndex + 1) / wizardSteps.length) * 100)}
      completedCount={activeIndex}
      continueLabel={t('actions.continue')}
      backLabel={t('actions.back')}
    >
      {/* Step 0: Student Profile */}
      {activeIndex === 0 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.profile')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.profile')}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.fullName')} <span className="text-error-600">*</span>
              </label>
              <Input
                value={form.fullName || ''}
                onChange={(e) => update('fullName', e.target.value)}
                placeholder="e.g. Adam Ahmed"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nameAr')}
              </label>
              <Input
                value={form.nameAr || ''}
                onChange={(e) => update('nameAr', e.target.value)}
                placeholder="مثال: آدم أحمد"
                dir="rtl"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.email')}
              </label>
              <Input
                type="email"
                value={form.email || ''}
                onChange={(e) => update('email', e.target.value)}
                placeholder="student@school.edu"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.phone')}
              </label>
              <Input
                type="tel"
                value={form.phone || ''}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="+20 100 000 0000"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.birthDate')}
              </label>
              <DatePicker
                value={form.birthDate || ''}
                onChange={(val) => update('birthDate', val)}
                placeholder="YYYY-MM-DD"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.gender')}
              </label>
              <NativeSelect
                value={form.gender || ''}
                onChange={(e) => update('gender', e.target.value)}
              >
                <option value="">{t('select')}</option>
                <option value="Male">Male / ذكر</option>
                <option value="Female">Female / أنثى</option>
              </NativeSelect>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nationality')}
              </label>
              <Input
                value={form.nationality || ''}
                onChange={(e) => update('nationality', e.target.value)}
                placeholder="e.g. Egyptian"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.nationalId')}
              </label>
              <Input
                value={form.nationalId || ''}
                onChange={(e) => update('nationalId', e.target.value)}
                placeholder="National ID or Passport"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.admissionNumber')}
              </label>
              <Input
                value={form.admissionNumber || ''}
                onChange={(e) => update('admissionNumber', e.target.value)}
                placeholder="e.g. ADM-2026-001"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                {t('fields.address')}
              </label>
              <Input
                value={form.address || ''}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Full residential address"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Guardian Selection */}
      {activeIndex === 1 && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{t('steps.guardian')}</h3>
            <p className="text-sm text-text-secondary mt-1">{t('stepDesc.guardian')}</p>
          </div>

          <div className="flex gap-2">
            <Button
              variant={guardianMode === 'existing' ? 'primary' : 'outline'}
              onClick={() => setGuardianMode('existing')}
            >
              {t('guardian.existing')}
            </Button>
            <Button
              variant={guardianMode === 'new' ? 'primary' : 'outline'}
              onClick={() => setGuardianMode('new')}
              startIcon={<UserPlus className="h-4 w-4" />}
            >
              {t('guardian.new')}
            </Button>
          </div>

          {guardianMode === 'existing' ? (
            <div className="space-y-3">
              <Input
                value={parentSearch}
                onChange={(e) => setParentSearch(e.target.value)}
                placeholder={t('guardian.search')}
              />
              <div className="max-h-56 overflow-y-auto space-y-2">
                {parentRows.map((parent) => (
                  <button
                    type="button"
                    key={parent.id}
                    onClick={() => setSelectedParentId(parent.userId)}
                    className={`block w-full rounded-xl border p-3 text-start transition-colors ${
                      selectedParentId === parent.userId
                        ? 'border-primary bg-primary/5 font-semibold text-text-primary'
                        : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                    }`}
                  >
                    <div>{parent.users?.fullName}</div>
                    <div className="text-xs text-text-secondary">{parent.users?.email}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianName')} <span className="text-error-600">*</span>
                </label>
                <Input
                  value={form.guardianName || ''}
                  onChange={(e) => update('guardianName', e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianNameAr')}
                </label>
                <Input
                  value={form.guardianNameAr || ''}
                  onChange={(e) => update('guardianNameAr', e.target.value)}
                  dir="rtl"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianEmail')} <span className="text-error-600">*</span>
                </label>
                <Input
                  type="email"
                  value={form.guardianEmail || ''}
                  onChange={(e) => update('guardianEmail', e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                  {t('fields.guardianPhone')}
                </label>
                <Input
                  type="tel"
                  value={form.guardianPhone || ''}
                  onChange={(e) => update('guardianPhone', e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.relationship')}
            </label>
            <Input
              value={form.relationship || ''}
              onChange={(e) => update('relationship', e.target.value)}
              placeholder="Father / Mother / Guardian"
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
                    onClick={() => handleModeChange(item.id as AdmissionMode)}
                    className={`rounded-xl border p-4 text-start transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'border-primary bg-primary/5 text-text-primary font-semibold'
                        : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                    }`}
                  >
                    <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-primary' : 'text-text-secondary'}`} />
                    <span className="text-xs">{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Academic Selection Form (Shown for enroll_later & enroll_now) */}
          {admissionMode !== 'profile_only' && (
            <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.academicYear')} <span className="text-error-600">*</span>
                  </label>
                  <NativeSelect
                    value={form.academicYearId || ''}
                    onChange={(e) => update('academicYearId', e.target.value)}
                  >
                    <option value="">{t('select')}</option>
                    {activeYears.map((year) => (
                      <option key={year.id} value={year.id}>
                        {locale === 'ar' && year.nameAr ? year.nameAr : year.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.gradeLevel')} <span className="text-error-600">*</span>
                  </label>
                  <NativeSelect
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
                  <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                    {t('fields.class')}
                    {admissionMode === 'enroll_later' && (
                      <span className="ms-1 text-text-secondary font-normal">(Optional)</span>
                    )}
                    {admissionMode === 'enroll_now' && (
                      <span className="text-error-600">*</span>
                    )}
                  </label>
                  <NativeSelect
                    value={form.classId || ''}
                    disabled={admissionMode === 'enroll_later' || !form.gradeLevelId}
                    onChange={(e) => update('classId', e.target.value)}
                  >
                    <option value="">{t('select')}</option>
                    {classRows.map((row: any) => (
                      <option key={row.id} value={row.id}>
                        {row.name} {row.maxStudents ? `(${row.maxStudents} max)` : ''}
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
          <div
            className={`rounded-xl border p-4 flex items-center gap-3 ${
              admissionMode === 'enroll_now'
                ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300'
                : admissionMode === 'enroll_later'
                ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-300'
                : 'border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-950/20 text-blue-900 dark:text-blue-300'
            }`}
          >
            {admissionMode === 'enroll_now' ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
            ) : admissionMode === 'enroll_later' ? (
              <Clock className="h-6 w-6 text-amber-600 shrink-0" />
            ) : (
              <UserCheck className="h-6 w-6 text-blue-600 shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm">
                {admissionMode === 'enroll_now'
                  ? t('placementBadges.assigned')
                  : admissionMode === 'enroll_later'
                  ? t('placementBadges.pending')
                  : t('placementBadges.none')}
              </div>
              <div className="text-xs opacity-80 mt-0.5">
                {admissionMode === 'enroll_now'
                  ? 'Student will be enrolled and placed into the selected class section immediately.'
                  : admissionMode === 'enroll_later'
                  ? 'Student will be enrolled in the academic year & grade. Class placement can be assigned later.'
                  : 'Student profile will be registered without academic year enrollment.'}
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
                  {activeYears.find((y) => y.id === form.academicYearId)?.name || t('notProvided')}
                </span>
              </div>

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

          {error && (
            <div className="rounded-xl border border-error-500/30 bg-error-50 p-3 text-xs text-error-700">
              {error}
            </div>
          )}

          <div className="pt-2">
            <Button
              variant="primary"
              onClick={handleSubmitAdmission}
              isLoading={create.isPending}
              disabled={duplicateFound || create.isPending}
              startIcon={<Check className="h-4 w-4" />}
            >
              {t('actions.enroll')}
            </Button>
          </div>
        </div>
      )}
    </WizardContainer>
  );
}
