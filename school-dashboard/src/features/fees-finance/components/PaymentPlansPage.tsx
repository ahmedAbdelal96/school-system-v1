'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { useCurrentAcademicYear } from '@/lib/api/hooks/use-academic-years';
import {
  loadAcademicYearOptions,
  loadClassOptions,
  loadGradeLevelOptions,
  type AcademicYearOption,
} from './finance-lookups';
import {
  useActivateFeePaymentPlan,
  useArchiveFeePaymentPlan,
  useCreateFeePaymentPlan,
  useFeePaymentPlans,
} from '@/lib/api/hooks/use-fees-finance';
import type {
  CreateFeePaymentPolicyDto,
  FeePaymentOptionInput,
  FeePaymentPolicy,
  FeeStructureScope,
} from '@/types/fees-finance';

type DraftOption = FeePaymentOptionInput & {
  installments: { sequenceNo: number; dueDate: string }[];
};

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function optionDates(startDate: string, count: number) {
  return Array.from({ length: count }, (_, index) => ({
    sequenceNo: index + 1,
    dueDate: addDays(startDate, (index + 1) * 30),
  }));
}

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string | string[] } } }).response;
    const message = response?.data?.message;
    return Array.isArray(message) ? message.join(' ') : message;
  }
  return undefined;
}

export default function PaymentPlansPage() {
  const t = useTranslations('paymentPlans');
  const locale = useLocale();
  const isArabic = locale === 'ar';
  const currentYearQuery = useCurrentAcademicYear();
  const [academicYearId, setAcademicYearId] = useState('');
  const [academicYearLabel, setAcademicYearLabel] = useState('');
  const [gradeLabel, setGradeLabel] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [scope, setScope] = useState<FeeStructureScope>('School');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [options, setOptions] = useState<DraftOption[]>([
    {
      code: 'FULL',
      name: 'Full Payment',
      nameAr: 'دفع كامل',
      isFullPayment: true,
      installmentCount: 1,
      isEnabled: true,
      installments: [],
    },
  ]);
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedYear, setSelectedYear] = useState<AcademicYearOption | null>(null);
  const loadYears = useMemo(() => loadAcademicYearOptions(locale), [locale]);
  const loadGrades = useMemo(() => loadGradeLevelOptions(locale), [locale]);
  const loadClasses = useMemo(
    () => loadClassOptions(locale, gradeLevelId || undefined),
    [locale, gradeLevelId],
  );
  // Current academic year prefilled until the user picks another.
  const currentYear = currentYearQuery.data;
  const effectiveYearId = academicYearId || currentYear?.id || '';
  const effectiveYearLabel =
    academicYearLabel ||
    (currentYear ? (isArabic && currentYear.nameAr ? currentYear.nameAr : currentYear.name) : '');
  const effectiveSelectedYear =
    selectedYear ||
    (currentYear
      ? {
          value: currentYear.id,
          label: effectiveYearLabel,
          startDate: currentYear.startDate,
          endDate: currentYear.endDate,
        }
      : null);
  const plansQuery = useFeePaymentPlans({ academicYearId: effectiveYearId || undefined });
  const createMutation = useCreateFeePaymentPlan();
  const activateMutation = useActivateFeePaymentPlan();
  const archiveMutation = useArchiveFeePaymentPlan();
  const plans = plansQuery.data || [];

  function updateOption(index: number, patch: Partial<DraftOption>) {
    setOptions((current) => current.map((option, optionIndex) => (
      optionIndex === index ? { ...option, ...patch } : option
    )));
  }

  function setOptionMode(index: number, isFullPayment: boolean) {
    const startDate = effectiveSelectedYear?.startDate?.slice(0, 10) || new Date().toISOString().slice(0, 10);
    updateOption(index, {
      isFullPayment,
      installmentCount: isFullPayment ? 1 : 2,
      installments: isFullPayment ? [] : optionDates(startDate, 2),
    });
  }

  function setOptionCount(index: number, value: number) {
    const startDate = effectiveSelectedYear?.startDate?.slice(0, 10) || new Date().toISOString().slice(0, 10);
    updateOption(index, { installmentCount: value, installments: optionDates(startDate, value) });
  }

  function addInstallmentOption() {
    const startDate = effectiveSelectedYear?.startDate?.slice(0, 10) || new Date().toISOString().slice(0, 10);
    setOptions((current) => [
      ...current,
      {
        code: `PLAN_${current.length + 1}`,
        name: `${current.length + 1} Installments`,
        nameAr: `${current.length + 1} أقساط`,
        isFullPayment: false,
        installmentCount: 2,
        isEnabled: true,
        installments: optionDates(startDate, 2),
      },
    ]);
  }

  async function saveDraft() {
    setFormError('');
    setSuccess('');
    if (!effectiveYearId || !name.trim()) {
      setFormError(t('errors.requiredPolicyFields'));
      return;
    }
    if (scope === 'Grade' && !gradeLevelId) {
      setFormError(t('errors.requiredGrade'));
      return;
    }
    if (scope === 'Class' && (!gradeLevelId || !classId)) {
      setFormError(t('errors.requiredClass'));
      return;
    }
    const payload: CreateFeePaymentPolicyDto = {
      academicYearId: effectiveYearId,
      scope,
      ...(scope !== 'School' ? { gradeLevelId } : {}),
      ...(scope === 'Class' ? { classId } : {}),
      name: name.trim(),
      nameAr: nameAr.trim() || undefined,
      options: options.map(({ installments, ...option }) => ({
        ...option,
        installments: option.isFullPayment ? [] : installments,
      })),
    };
    try {
      await createMutation.mutateAsync(payload);
      setSuccess(t('messages.saved'));
      setName('');
      setNameAr('');
    } catch (error) {
      setFormError(errorMessage(error) || t('errors.saveFailed'));
    }
  }

  async function changeStatus(policy: FeePaymentPolicy, action: 'activate' | 'archive') {
    setFormError('');
    setSuccess('');
    try {
      if (action === 'activate') await activateMutation.mutateAsync(policy.id);
      else await archiveMutation.mutateAsync(policy.id);
      setSuccess(action === 'activate' ? t('messages.activated') : t('messages.archived'));
    } catch (error) {
      setFormError(errorMessage(error) || t('errors.statusFailed'));
    }
  }

  return (
    <div className="space-y-6" dir={isArabic ? 'rtl' : 'ltr'}>
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">{t('title')}</h1>
        <p className="mt-1 text-sm text-text-muted">{t('subtitle')}</p>
      </div>

      {formError && <Alert variant="error" title={t('errors.title')} message={formError} />}
      {success && <Alert variant="success" title={t('messages.title')} message={success} />}

      <Card>
        <CardHeader>
          <CardTitle>{t('create.title')}</CardTitle>
          <CardDescription>{t('create.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <AsyncFilterCombobox
              label={t('fields.academicYear')}
              value={effectiveYearId}
              valueLabel={effectiveYearLabel}
              placeholder={t('common.select')}
              searchPlaceholder={t('fields.academicYear')}
              onChange={(value, option) => {
                setAcademicYearId(value);
                setAcademicYearLabel(option?.label || '');
                setSelectedYear((option as AcademicYearOption) || null);
              }}
              loadOptions={loadYears}
              minChars={0}
              debounceMs={250}
            />
            <label className="space-y-2 text-sm font-medium">
              {t('fields.scope')}
              <select className="h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-3" value={scope} onChange={(event) => { setScope(event.target.value as FeeStructureScope); setGradeLevelId(''); setGradeLabel(''); setClassId(''); setClassLabel(''); }}>
                <option value="School">{t('scope.school')}</option>
                <option value="Grade">{t('scope.grade')}</option>
                <option value="Class">{t('scope.class')}</option>
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium">
              {t('fields.name')}
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t('fields.namePlaceholder')} />
            </label>
          </div>

          {(scope === 'Grade' || scope === 'Class') && (
            <div className="grid gap-4 md:grid-cols-2">
              <AsyncFilterCombobox
                label={t('fields.grade')}
                value={gradeLevelId}
                valueLabel={gradeLabel}
                placeholder={t('common.select')}
                searchPlaceholder={t('fields.grade')}
                onChange={(value, option) => {
                  setGradeLevelId(value);
                  setGradeLabel(option?.label || '');
                  setClassId('');
                  setClassLabel('');
                }}
                loadOptions={loadGrades}
                minChars={0}
                debounceMs={250}
              />
              {scope === 'Class' && (
                <AsyncFilterCombobox
                  label={t('fields.class')}
                  value={classId}
                  valueLabel={classLabel}
                  placeholder={t('common.select')}
                  searchPlaceholder={t('fields.class')}
                  disabled={!gradeLevelId}
                  onChange={(value, option) => {
                    setClassId(value);
                    setClassLabel(option?.label || '');
                  }}
                  loadOptions={loadClasses}
                  minChars={0}
                  debounceMs={250}
                />
              )}
            </div>
          )}

          <label className="block max-w-md space-y-2 text-sm font-medium">
            {t('fields.nameAr')}
            <Input value={nameAr} onChange={(event) => setNameAr(event.target.value)} dir="rtl" />
          </label>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">{t('options.title')}</h2>
                <p className="text-sm text-text-muted">{t('options.description')}</p>
              </div>
              <Button type="button" variant="outline" onClick={addInstallmentOption}>{t('options.addInstallments')}</Button>
            </div>
            {options.map((option, index) => (
              <div key={`${option.code}-${index}`} className="rounded-xl border border-border-light p-4">
                <div className="grid gap-3 md:grid-cols-4">
                  <Input value={option.code} onChange={(event) => updateOption(index, { code: event.target.value })} aria-label={t('fields.optionCode')} placeholder={t('fields.optionCode')} />
                  <Input value={option.name} onChange={(event) => updateOption(index, { name: event.target.value })} aria-label={t('fields.optionName')} placeholder={t('fields.optionName')} />
                  <select className="h-11 rounded-xl border border-border-strong bg-surface-primary px-3" value={option.isFullPayment ? 'full' : 'installments'} onChange={(event) => setOptionMode(index, event.target.value === 'full')} aria-label={t('fields.optionType')}>
                    <option value="full">{t('options.full')}</option>
                    <option value="installments">{t('options.installments')}</option>
                  </select>
                  {!option.isFullPayment && <select className="h-11 rounded-xl border border-border-strong bg-surface-primary px-3" value={option.installmentCount} onChange={(event) => setOptionCount(index, Number(event.target.value))} aria-label={t('fields.installmentCount')}>{Array.from({ length: 23 }, (_, count) => count + 2).map((count) => <option key={count} value={count}>{count}</option>)}</select>}
                </div>
                {!option.isFullPayment && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {option.installments.map((installment, installmentIndex) => (
                      <label key={installment.sequenceNo} className="space-y-1 text-xs text-text-muted">
                        {t('options.installmentDate', { number: installment.sequenceNo })}
                        <DatePicker value={installment.dueDate} minDate={effectiveSelectedYear?.startDate?.slice(0, 10)} maxDate={effectiveSelectedYear?.endDate?.slice(0, 10)} onChange={(value) => updateOption(index, { installments: option.installments.map((item, itemIndex) => itemIndex === installmentIndex ? { ...item, dueDate: value } : item) })} />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Button type="button" onClick={saveDraft} isLoading={createMutation.isPending}>{t('actions.saveDraft')}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('list.title')}</CardTitle>
          <CardDescription>{t('list.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {!effectiveYearId && <p className="text-sm text-text-muted">{t('list.selectYear')}</p>}
          {effectiveYearId && plansQuery.isLoading && <p className="text-sm text-text-muted">{t('common.loading')}</p>}
          {effectiveYearId && !plansQuery.isLoading && !plans.length && <p className="text-sm text-text-muted">{t('list.empty')}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {plans.map((policy) => (
              <div key={policy.id} className="rounded-xl border border-border-light p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{isArabic && policy.nameAr ? policy.nameAr : policy.name}</h3>
                    <p className="text-xs text-text-muted">{policy.scope} · v{policy.version}</p>
                  </div>
                  <span className="rounded-full bg-surface-tertiary px-2 py-1 text-xs">{t(`status.${policy.status.toLowerCase()}`)}</span>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-text-muted">
                  {policy.options.map((option) => <li key={option.id || option.code}>{option.name} · {option.isFullPayment ? t('options.full') : t('options.installmentCount', { count: option.installmentCount })}</li>)}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  {policy.status === 'Draft' && <Button size="sm" onClick={() => changeStatus(policy, 'activate')} isLoading={activateMutation.isPending}>{t('actions.activate')}</Button>}
                  {policy.status !== 'Archived' && <Button size="sm" variant="outline" onClick={() => changeStatus(policy, 'archive')} isLoading={archiveMutation.isPending}>{t('actions.archive')}</Button>}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
