'use client';

/**
 * Assessment policy editor: current year/term/grade prefilled, Egypt/Saudi
 * template in one click, components and bands edited in place with live
 * weight/max totals and instant warnings, copy from another year/grade,
 * and a single save.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Copy,
  LayoutTemplate,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { assessmentApi } from '@/lib/api/assessment';
import type {
  AssessmentPolicy,
  PolicyBand,
  PolicyComponent,
} from '@/types/assessment';
import {
  cardClass,
  EmptyState,
  ErrorState,
  fmtNumber,
  inputClass,
  invalidInputClass,
  LoadingSkeleton,
  localizedName,
  StatusBadge,
  useAssessmentErrorMessage,
  useYearTermGrade,
  YearTermGradeSelectors,
} from './shared';

interface DraftComponent extends PolicyComponent {
  key: string;
}
interface DraftBand extends PolicyBand {
  key: string;
}
interface Draft {
  policyId: string;
  version?: number;
  status?: string;
  name: string;
  passPercent: string;
  secondRoundMaxFailed: string;
  components: DraftComponent[];
  bands: DraftBand[];
}

let keyCounter = 0;
const nextKey = () => `row-${++keyCounter}`;

function toDraft(policy: AssessmentPolicy): Draft {
  return {
    policyId: policy.id,
    version: policy.version,
    status: policy.status,
    name: policy.name,
    passPercent: String(policy.passPercent),
    secondRoundMaxFailed: String(policy.secondRoundMaxFailed),
    components: policy.components.map((component) => ({
      ...component,
      key: component.id ?? nextKey(),
    })),
    bands: policy.bands.map((band) => ({ ...band, key: band.id ?? nextKey() })),
  };
}

function emptyDraft(): Draft {
  return {
    policyId: '',
    name: '',
    passPercent: '50',
    secondRoundMaxFailed: '2',
    components: [],
    bands: [],
  };
}

const parseNum = (value: string): number | null => {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function PolicyEditor() {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const queryClient = useQueryClient();
  const errorMessage = useAssessmentErrorMessage();
  const context = useYearTermGrade(true);

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [baseline, setBaseline] = useState<string>(JSON.stringify(emptyDraft()));
  const [syncedContext, setSyncedContext] = useState('');
  const [copySourceId, setCopySourceId] = useState('');
  const [pendingContext, setPendingContext] = useState<{
    academicYearId: string;
    termId: string;
    gradeLevelId: string;
  } | null>(null);

  const contextKey = `${context.academicYearId}|${context.termId}|${context.gradeLevelId}`;
  const dirty = JSON.stringify(draft) !== baseline;

  const policiesQuery = useQuery({
    queryKey: ['assessment', 'policies'],
    queryFn: () => assessmentApi.listPolicies(),
  });
  const templatesQuery = useQuery({
    queryKey: ['assessment', 'policy-templates'],
    queryFn: () => assessmentApi.listPolicyTemplates(),
  });

  const policies = useMemo(() => policiesQuery.data ?? [], [policiesQuery.data]);
  const currentPolicy = useMemo(
    () =>
      policies.find(
        (policy) =>
          policy.academicYearId === context.academicYearId &&
          policy.termId === context.termId &&
          policy.gradeLevelId === context.gradeLevelId,
      ),
    [policies, context.academicYearId, context.termId, context.gradeLevelId],
  );

  // Load the saved policy for this context into the draft (render-phase sync,
  // same pattern as the curriculum editor), never clobbering unsaved edits.
  if (context.ready && policiesQuery.data && syncedContext !== contextKey && !dirty) {
    setSyncedContext(contextKey);
    const next = currentPolicy ? toDraft(currentPolicy) : emptyDraft();
    if (!currentPolicy) {
      next.name = isAr
        ? `سياسة تقييم ${context.gradeLabel} — ${context.termLabel}`
        : `${context.gradeLabel} assessment policy — ${context.termLabel}`;
    }
    setDraft(next);
    setBaseline(JSON.stringify(next));
    setCopySourceId('');
  }

  const applyPolicy = (policy: AssessmentPolicy) => {
    const next = toDraft(policy);
    setDraft(next);
    setBaseline(JSON.stringify(next));
    setSyncedContext(contextKey);
  };

  const refreshPolicies = () =>
    queryClient.invalidateQueries({ queryKey: ['assessment', 'policies'] });

  const templateMutation = useMutation({
    mutationFn: (templateKey: string) =>
      assessmentApi.createPolicyFromTemplate({
        templateKey,
        academicYearId: context.academicYearId,
        termId: context.termId,
        gradeLevelId: context.gradeLevelId,
      }),
    onSuccess: async (policy) => {
      applyPolicy(policy);
      toast.success(t('policy.templateApplied'));
      await refreshPolicies();
    },
    onError: (error) => toast.error(errorMessage(error) || t('policy.templateError')),
  });

  const copyMutation = useMutation({
    mutationFn: () =>
      assessmentApi.copyPolicy(copySourceId, {
        academicYearId: context.academicYearId,
        termId: context.termId,
        gradeLevelId: context.gradeLevelId,
      }),
    onSuccess: async (policy) => {
      applyPolicy(policy);
      toast.success(t('policy.copySuccess'));
      await refreshPolicies();
    },
    onError: (error) => toast.error(errorMessage(error) || t('policy.copyError')),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: draft.name.trim(),
        academicYearId: context.academicYearId,
        termId: context.termId,
        gradeLevelId: context.gradeLevelId,
        status: draft.status,
        version: draft.version,
        passPercent: parseNum(draft.passPercent) ?? 0,
        secondRoundMaxFailed: parseNum(draft.secondRoundMaxFailed) ?? 0,
        components: draft.components.map((component, index) => ({
          id: component.id,
          name: component.name.trim() || (component.nameAr ?? '').trim(),
          nameAr: (component.nameAr ?? '').trim() || null,
          maxScore: component.maxScore,
          weight: component.weight,
          displayOrder: index,
          sourceType: component.sourceType ?? undefined,
        })),
        bands: draft.bands.map((band) => ({
          id: band.id,
          labelAr: band.labelAr.trim(),
          label: band.label ?? undefined,
          minPercent: band.minPercent,
          maxPercent: band.maxPercent,
        })),
      };
      return draft.policyId
        ? assessmentApi.updatePolicy(draft.policyId, payload)
        : assessmentApi.createPolicy(payload);
    },
    onSuccess: async (policy) => {
      applyPolicy(policy);
      toast.success(t('policy.saveSuccess'));
      await refreshPolicies();
    },
    onError: (error) => toast.error(errorMessage(error) || t('policy.saveError')),
  });

  // ------------------------------------------------------------ validation
  const passPercent = parseNum(draft.passPercent);
  const secondRound = parseNum(draft.secondRoundMaxFailed);
  const nameError = draft.name.trim() === '' ? t('policy.invalidName') : null;
  const passError =
    passPercent === null || passPercent < 0 || passPercent > 100
      ? t('policy.invalidPassPercent')
      : null;
  const secondRoundError =
    secondRound === null || secondRound < 0 || !Number.isInteger(secondRound)
      ? t('policy.invalidSecondRound')
      : null;
  const componentError = (component: DraftComponent): string | null => {
    if (!component.name.trim() && !(component.nameAr ?? '').trim()) {
      return t('policy.invalidComponentName');
    }
    if (!Number.isFinite(component.maxScore) || component.maxScore <= 0) {
      return t('policy.invalidMaxScore');
    }
    if (!Number.isFinite(component.weight) || component.weight < 0) {
      return t('policy.invalidWeight');
    }
    return null;
  };
  const bandError = (band: DraftBand): string | null => {
    if (!band.labelAr.trim()) return t('policy.invalidBand');
    if (
      !Number.isFinite(band.minPercent) ||
      !Number.isFinite(band.maxPercent) ||
      band.minPercent < 0 ||
      band.maxPercent > 100 ||
      band.minPercent >= band.maxPercent
    ) {
      return t('policy.invalidBand');
    }
    return null;
  };
  const hasErrors = Boolean(
    nameError ||
      passError ||
      secondRoundError ||
      draft.components.length === 0 ||
      draft.components.some((c) => componentError(c)) ||
      draft.bands.some((b) => bandError(b)),
  );

  const totalWeights = draft.components.reduce(
    (sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0),
    0,
  );
  const totalMax = draft.components.reduce(
    (sum, c) => sum + (Number.isFinite(c.maxScore) ? c.maxScore : 0),
    0,
  );
  const weightsOff = draft.components.length > 0 && Math.abs(totalWeights - 100) > 0.001;

  const bandGap = (() => {
    if (draft.bands.length === 0) return null;
    const sorted = [...draft.bands].sort((a, b) => a.minPercent - b.minPercent);
    let covered = 0;
    for (const band of sorted) {
      if (band.minPercent > covered + 0.001) {
        return { from: covered, to: band.minPercent };
      }
      covered = Math.max(covered, band.maxPercent);
    }
    return covered < 100 - 0.001 ? { from: covered, to: 100 } : null;
  })();

  const updateComponent = (key: string, patch: Partial<DraftComponent>) =>
    setDraft((current) => ({
      ...current,
      components: current.components.map((c) =>
        c.key === key ? { ...c, ...patch } : c,
      ),
    }));
  const updateBand = (key: string, patch: Partial<DraftBand>) =>
    setDraft((current) => ({
      ...current,
      bands: current.bands.map((b) => (b.key === key ? { ...b, ...patch } : b)),
    }));

  const copyOptions = policies
    .filter((policy) => policy.id !== draft.policyId)
    .map((policy) => {
      const year = context.years.find((y) => y.id === policy.academicYearId);
      const grade = context.grades.find((g) => g.id === policy.gradeLevelId);
      const description = [
        year ? localizedName(locale, year.name, year.nameAr) : '',
        grade ? localizedName(locale, grade.name, grade.nameAr) : '',
      ]
        .filter(Boolean)
        .join(' • ');
      return { value: policy.id, label: policy.name, description: description || undefined };
    });
  const copySameSource =
    copySourceId !== '' &&
    policies.some(
      (policy) =>
        policy.id === copySourceId &&
        policy.academicYearId === context.academicYearId &&
        policy.termId === context.termId &&
        policy.gradeLevelId === context.gradeLevelId,
    );

  const guardContextChange = (next: {
    academicYearId: string;
    termId: string;
    gradeLevelId: string;
  }) => {
    if (
      dirty &&
      (next.academicYearId !== context.academicYearId ||
        next.termId !== context.termId ||
        next.gradeLevelId !== context.gradeLevelId)
    ) {
      setPendingContext(next);
      return false;
    }
    return true;
  };

  const confirmContextChange = () => {
    if (!pendingContext) return;
    const next = pendingContext;
    setPendingContext(null);
    // Drop edits, then let the sync above load the new context's policy.
    const blank = emptyDraft();
    setDraft(blank);
    setBaseline(JSON.stringify(blank));
    setSyncedContext('');
    if (next.academicYearId !== context.academicYearId) {
      context.setAcademicYearId(next.academicYearId);
    }
    if (next.termId && next.termId !== context.termId) context.setTermId(next.termId);
    if (next.gradeLevelId !== context.gradeLevelId) {
      context.setGradeLevelId(next.gradeLevelId);
    }
  };

  const handleSave = () => {
    if (draft.components.length === 0) {
      toast.error(t('policy.noComponents'));
      return;
    }
    if (hasErrors) {
      toast.error(t('policy.fixErrors'));
      return;
    }
    saveMutation.mutate();
  };

  const templates = templatesQuery.data ?? [];

  return (
    <div className="space-y-5">
      <div className={cardClass}>
        <YearTermGradeSelectors context={context} onBeforeChange={guardContextChange} />

        {/* One-click country templates */}
        <div className="mt-4 border-t border-border-light pt-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <LayoutTemplate className="h-4 w-4 text-primary" aria-hidden />
            {t('policy.templatesTitle')}
          </p>
          <p className="mt-1 text-sm text-text-muted">{t('policy.templatesHint')}</p>
          {templatesQuery.isLoading ? (
            <p className="mt-3 text-sm text-text-muted">{t('common.loading')}</p>
          ) : templatesQuery.isError ? (
            <p className="mt-3 text-sm text-error-700">
              {errorMessage(templatesQuery.error)}
            </p>
          ) : templates.length === 0 ? (
            <p className="mt-3 text-sm text-warning-600">{t('policy.noTemplates')}</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {templates.map((template) => (
                <Button
                  key={template.key}
                  variant="outline"
                  disabled={!context.ready || templateMutation.isPending}
                  isLoading={templateMutation.isPending}
                  onClick={() => templateMutation.mutate(template.key)}
                >
                  {t('policy.applyTemplate', {
                    name: isAr ? template.nameAr : template.name || template.nameAr,
                  })}
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Copy from another year/grade */}
        <div className="mt-4 flex flex-col gap-3 border-t border-border-light pt-4 lg:flex-row lg:items-end">
          <p className="flex items-center gap-2 text-sm font-semibold text-text-primary lg:pb-3">
            <Copy className="h-4 w-4 text-primary" aria-hidden />
            {t('policy.copyTitle')}
          </p>
          <div className="w-full lg:w-80">
            <label className="form-label">{t('policy.copyFrom')}</label>
            <SearchableCombobox
              value={copySourceId}
              options={copyOptions}
              placeholder={t('policy.copySelect')}
              searchPlaceholder={t('policy.copySelect')}
              emptyText={t('policy.copySelect')}
              loadingText={t('common.loading')}
              loading={policiesQuery.isLoading}
              disabled={!context.ready || copyOptions.length === 0}
              allowClear
              onChange={(value) => setCopySourceId(value)}
            />
          </div>
          <Button
            variant="outline"
            disabled={!copySourceId || copySameSource || copyMutation.isPending}
            isLoading={copyMutation.isPending}
            onClick={() => copyMutation.mutate()}
          >
            {t('policy.copyAction')}
          </Button>
          {copySameSource ? (
            <p className="text-sm text-warning-600 lg:pb-3">{t('policy.copySame')}</p>
          ) : null}
        </div>
      </div>

      {!context.ready ? (
        <EmptyState
          title={t('policy.emptyTitle')}
          description={t('common.chooseContext')}
        />
      ) : policiesQuery.isError ? (
        <ErrorState error={policiesQuery.error} onRetry={() => void policiesQuery.refetch()} />
      ) : policiesQuery.isLoading || syncedContext !== contextKey ? (
        <LoadingSkeleton />
      ) : (
        <>
          {/* Summary + single save */}
          <div
            className={`${cardClass} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}
          >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-text-primary">
              <span className="text-base font-bold">
                {t('policy.totalWeights', { total: fmtNumber(totalWeights) })}
              </span>
              <span className="text-text-muted">
                {t('policy.totalMax', { total: fmtNumber(totalMax) })}
              </span>
              {draft.policyId ? (
                <span className="flex items-center gap-2 text-text-muted">
                  {t('policy.existingBadge', { version: draft.version ?? 1 })}
                  {draft.status ? <StatusBadge status={draft.status} /> : null}
                </span>
              ) : null}
              <span className={dirty ? 'font-semibold text-warning-600' : 'text-success-600'}>
                {dirty ? t('policy.unsaved') : t('policy.saved')}
              </span>
            </div>
            <Button
              onClick={handleSave}
              disabled={!dirty || saveMutation.isPending}
              isLoading={saveMutation.isPending}
              startIcon={<Save className="h-5 w-5" aria-hidden />}
              className="w-full sm:w-auto"
            >
              {saveMutation.isPending ? t('common.saving') : t('policy.saveAction')}
            </Button>
          </div>

          {weightsOff ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-3 text-sm text-warning-900"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <p>{t('policy.weightsWarning', { total: fmtNumber(totalWeights) })}</p>
            </div>
          ) : null}
          {bandGap ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-3 text-sm text-warning-900"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <p>
                {t('policy.bandsGapWarning', {
                  from: fmtNumber(bandGap.from),
                  to: fmtNumber(bandGap.to),
                })}
              </p>
            </div>
          ) : null}

          {/* Name + pass rules */}
          <div className={cardClass}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="form-label" htmlFor="policy-name">
                  {t('policy.policyName')}
                </label>
                <input
                  id="policy-name"
                  className={`${inputClass} ${nameError ? invalidInputClass : ''}`}
                  value={draft.name}
                  placeholder={t('policy.policyNamePlaceholder')}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, name: event.target.value }))
                  }
                />
                {nameError ? (
                  <p className="mt-1 text-xs font-medium text-error-500">{nameError}</p>
                ) : null}
              </div>
              <div>
                <label className="form-label" htmlFor="policy-pass">
                  {t('policy.passPercent')}
                </label>
                <input
                  id="policy-pass"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  className={`${inputClass} text-center ${passError ? invalidInputClass : ''}`}
                  value={draft.passPercent}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, passPercent: event.target.value }))
                  }
                />
                {passError ? (
                  <p className="mt-1 text-xs font-medium text-error-500">{passError}</p>
                ) : null}
              </div>
              <div>
                <label className="form-label" htmlFor="policy-second-round">
                  {t('policy.secondRoundMaxFailed')}
                </label>
                <input
                  id="policy-second-round"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  className={`${inputClass} text-center ${secondRoundError ? invalidInputClass : ''}`}
                  value={draft.secondRoundMaxFailed}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      secondRoundMaxFailed: event.target.value,
                    }))
                  }
                />
                {secondRoundError ? (
                  <p className="mt-1 text-xs font-medium text-error-500">
                    {secondRoundError}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-text-muted">
                    {t('policy.secondRoundHint')}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Components */}
          <div className={cardClass}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-text-primary">
                {t('policy.componentsTitle')}
              </h3>
              <Button
                variant="outline"
                startIcon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    components: [
                      ...current.components,
                      {
                        key: nextKey(),
                        name: '',
                        nameAr: t('policy.newComponentName'),
                        maxScore: 100,
                        weight: 0,
                        displayOrder: current.components.length,
                      },
                    ],
                  }))
                }
              >
                {t('policy.addComponent')}
              </Button>
            </div>
            {draft.components.length === 0 ? (
              <EmptyState
                title={t('policy.emptyTitle')}
                description={t('policy.emptyDescription')}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border-light text-start text-text-muted">
                      <th className="px-3 py-2 text-start font-semibold">
                        {t('policy.componentNameAr')}
                      </th>
                      <th className="px-3 py-2 text-start font-semibold">
                        {t('policy.componentNameEn')}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold">
                        {t('policy.maxScore')}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold">
                        {t('policy.weight')}
                      </th>
                      <th className="px-3 py-2" aria-label={t('policy.removeComponent')} />
                    </tr>
                  </thead>
                  <tbody>
                    {draft.components.map((component) => {
                      const error = componentError(component);
                      return (
                        <tr key={component.key} className="border-b border-border-light/60">
                          <td className="px-3 py-2">
                            <input
                              aria-label={t('policy.componentNameAr')}
                              className={`${inputClass} ${error ? invalidInputClass : ''}`}
                              value={component.nameAr ?? ''}
                              onChange={(event) =>
                                updateComponent(component.key, {
                                  nameAr: event.target.value,
                                })
                              }
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              aria-label={t('policy.componentNameEn')}
                              dir="ltr"
                              className={`${inputClass} ${error ? invalidInputClass : ''}`}
                              value={component.name}
                              onChange={(event) =>
                                updateComponent(component.key, { name: event.target.value })
                              }
                            />
                            {error ? (
                              <p className="mt-1 text-xs font-medium text-error-500">{error}</p>
                            ) : null}
                          </td>
                          <td className="w-32 px-3 py-2">
                            <input
                              aria-label={t('policy.maxScore')}
                              type="number"
                              inputMode="decimal"
                              min={0}
                              className={`${inputClass} text-center ${error ? invalidInputClass : ''}`}
                              value={Number.isFinite(component.maxScore) ? component.maxScore : ''}
                              onChange={(event) =>
                                updateComponent(component.key, {
                                  maxScore: parseNum(event.target.value) ?? Number.NaN,
                                })
                              }
                            />
                          </td>
                          <td className="w-32 px-3 py-2">
                            <input
                              aria-label={t('policy.weight')}
                              type="number"
                              inputMode="decimal"
                              min={0}
                              className={`${inputClass} text-center ${error ? invalidInputClass : ''}`}
                              value={Number.isFinite(component.weight) ? component.weight : ''}
                              onChange={(event) =>
                                updateComponent(component.key, {
                                  weight: parseNum(event.target.value) ?? Number.NaN,
                                })
                              }
                            />
                          </td>
                          <td className="w-14 px-3 py-2 text-center">
                            <button
                              type="button"
                              aria-label={t('policy.removeComponent')}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-error-600 transition-colors hover:bg-error-50"
                              onClick={() =>
                                setDraft((current) => ({
                                  ...current,
                                  components: current.components.filter(
                                    (c) => c.key !== component.key,
                                  ),
                                }))
                              }
                            >
                              <Trash2 className="h-5 w-5" aria-hidden />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold text-text-primary">
                      <td className="px-3 py-3" colSpan={2}>
                        {t('policy.componentsTitle')}
                      </td>
                      <td className="px-3 py-3 text-center">{fmtNumber(totalMax)}</td>
                      <td
                        className={`px-3 py-3 text-center ${weightsOff ? 'text-warning-600' : 'text-success-600'}`}
                      >
                        {fmtNumber(totalWeights)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Bands */}
          <div className={cardClass}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-text-primary">
                {t('policy.bandsTitle')}
              </h3>
              <Button
                variant="outline"
                startIcon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    bands: [
                      ...current.bands,
                      {
                        key: nextKey(),
                        labelAr: t('policy.newBandLabel'),
                        minPercent: 0,
                        maxPercent: 100,
                      },
                    ],
                  }))
                }
              >
                {t('policy.addBand')}
              </Button>
            </div>
            {draft.bands.length === 0 ? (
              <p className="text-sm text-text-muted">{t('policy.bandsTitle')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-border-light text-start text-text-muted">
                      <th className="px-3 py-2 text-start font-semibold">
                        {t('policy.bandLabel')}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold">
                        {t('policy.bandFrom')}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold">
                        {t('policy.bandTo')}
                      </th>
                      <th className="px-3 py-2" aria-label={t('policy.removeBand')} />
                    </tr>
                  </thead>
                  <tbody>
                    {[...draft.bands]
                      .sort((a, b) => b.minPercent - a.minPercent)
                      .map((band) => {
                        const error = bandError(band);
                        return (
                          <tr key={band.key} className="border-b border-border-light/60">
                            <td className="px-3 py-2">
                              <input
                                aria-label={t('policy.bandLabel')}
                                className={`${inputClass} ${error ? invalidInputClass : ''}`}
                                value={band.labelAr}
                                onChange={(event) =>
                                  updateBand(band.key, { labelAr: event.target.value })
                                }
                              />
                              {error ? (
                                <p className="mt-1 text-xs font-medium text-error-500">
                                  {error}
                                </p>
                              ) : null}
                            </td>
                            <td className="w-32 px-3 py-2">
                              <input
                                aria-label={t('policy.bandFrom')}
                                type="number"
                                inputMode="decimal"
                                min={0}
                                max={100}
                                className={`${inputClass} text-center ${error ? invalidInputClass : ''}`}
                                value={Number.isFinite(band.minPercent) ? band.minPercent : ''}
                                onChange={(event) =>
                                  updateBand(band.key, {
                                    minPercent: parseNum(event.target.value) ?? Number.NaN,
                                  })
                                }
                              />
                            </td>
                            <td className="w-32 px-3 py-2">
                              <input
                                aria-label={t('policy.bandTo')}
                                type="number"
                                inputMode="decimal"
                                min={0}
                                max={100}
                                className={`${inputClass} text-center ${error ? invalidInputClass : ''}`}
                                value={Number.isFinite(band.maxPercent) ? band.maxPercent : ''}
                                onChange={(event) =>
                                  updateBand(band.key, {
                                    maxPercent: parseNum(event.target.value) ?? Number.NaN,
                                  })
                                }
                              />
                            </td>
                            <td className="w-14 px-3 py-2 text-center">
                              <button
                                type="button"
                                aria-label={t('policy.removeBand')}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-error-600 transition-colors hover:bg-error-50"
                                onClick={() =>
                                  setDraft((current) => ({
                                    ...current,
                                    bands: current.bands.filter((b) => b.key !== band.key),
                                  }))
                                }
                              >
                                <Trash2 className="h-5 w-5" aria-hidden />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-sm text-text-muted">
              <Link
                href={`/${locale}/admin/assessment/results`}
                className="font-semibold text-primary hover:underline"
              >
                {t('results.title')}
              </Link>
            </p>
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={pendingContext !== null}
        onClose={() => setPendingContext(null)}
        onConfirm={confirmContextChange}
        title={t('policy.discardTitle')}
        message={t('policy.discardMessage')}
        confirmText={t('policy.discardConfirm')}
        cancelText={t('common.cancel')}
        variant="warning"
      />
    </div>
  );
}
