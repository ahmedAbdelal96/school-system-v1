'use client';

/**
 * New-school setup from a country template in four short steps.
 *
 * Click budget with template defaults accepted: pick the country
 * card (1) -> Next (2) -> Next (3) -> Next (4) -> «إنشاء الإعداد»
 * (5). Stages/grades/subjects/fee items arrive prefilled and
 * preselected; sections-per-grade is the one number a school usually
 * adjusts. Going back (step buttons or Back) never loses edits:
 * all drafts live in this component for the whole wizard.
 */
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  Check,
  CheckCircle2,
  Globe2,
  Layers,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import {
  extractCounts,
  labelledValues,
  yearCloseTaxApi,
  yearCloseTaxErrorStatus,
  yearCloseTaxServerMessage,
  type CountryTemplate,
} from '@/lib/api/year-close-tax';
import {
  EmptyCard,
  ErrorCard,
  Field,
  LabelledRows,
  LoadingCard,
  cardClass,
  formatNumber,
  humanizeKey,
  toDateInput,
} from './shared';

const STEP_KEYS = ['country', 'structure', 'yearSubjectsFees', 'review'] as const;

interface StageDraft {
  nameAr: string;
  grades: Array<{ nameAr: string; sections: number }>;
}

/** Current school year, Sep 1 -> Jun 30, prefilled for the admin. */
function currentSchoolYear() {
  const now = new Date();
  const startYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    name: `${startYear}/${startYear + 1}`,
    nameAr: `${startYear}/${startYear + 1}`,
    startDate: toDateInput(new Date(startYear, 8, 1)),
    endDate: toDateInput(new Date(startYear + 1, 5, 30)),
  };
}

function TemplateSummary({ value }: { value: unknown }) {
  if (value == null) return null;
  if (typeof value === 'string') {
    return <p className="mt-1 text-xs text-text-muted">{value}</p>;
  }
  const rows = labelledValues(value).slice(0, 6);
  if (rows.length === 0) return null;
  return (
    <p className="mt-1 text-xs leading-relaxed text-text-muted">
      {rows
        .map((row) => `${humanizeKey(row.key)}: ${row.count ?? row.value}`)
        .join(' · ')}
    </p>
  );
}

export default function CountryTemplateWizard() {
  const t = useTranslations('schoolSetup');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ['school-setup', 'country-templates'],
    queryFn: () => yearCloseTaxApi.getCountryTemplates(),
    retry: 1,
  });
  const templates = templatesQuery.data ?? [];

  const [step, setStep] = useState(0);
  const [selectedCode, setSelectedCode] = useState('');
  const [stages, setStages] = useState<StageDraft[]>([]);
  const [year, setYear] = useState(currentSchoolYear);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [feeTypes, setFeeTypes] = useState<string[]>([]);
  const [applyDayStructure, setApplyDayStructure] = useState(true);
  const [applyAssessment, setApplyAssessment] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState<unknown>(null);

  const template: CountryTemplate | undefined = templates.find(
    (item) => item.code === selectedCode,
  );

  const totals = useMemo(() => {
    const grades = stages.reduce((sum, stage) => sum + stage.grades.length, 0);
    const classes = stages.reduce(
      (sum, stage) =>
        sum + stage.grades.reduce((inner, grade) => inner + (grade.sections || 0), 0),
      0,
    );
    return { stages: stages.length, grades, classes };
  }, [stages]);

  const selectTemplate = (item: CountryTemplate) => {
    setSelectedCode(item.code);
    setStages(
      item.stages.map((stage) => ({
        nameAr: stage.nameAr,
        grades: stage.grades.map((grade) => ({ nameAr: grade, sections: 1 })),
      })),
    );
    setSubjects(item.subjects);
    setFeeTypes(item.feeTypes);
    setApplyDayStructure(item.dayStructure != null);
    setApplyAssessment(item.assessment != null);
    setError('');
  };

  const stepError = (index: number): string | null => {
    if (index === 0 && !template) return t('template.country.needCountry');
    if (index === 1 && totals.classes === 0) return t('template.structure.needGrades');
    if (index === 2) {
      if (!year.name.trim() && !year.nameAr.trim())
        return t('template.year.needYearName');
      if (!year.startDate || !year.endDate || year.endDate <= year.startDate)
        return t('template.year.invalidDates');
    }
    return null;
  };

  const goNext = () => {
    const problem = stepError(step);
    setError(problem ?? '');
    if (!problem) setStep((current) => Math.min(current + 1, STEP_KEYS.length - 1));
  };

  const applyMutation = useMutation({
    mutationFn: () =>
      yearCloseTaxApi.applyTemplate({
        templateCode: selectedCode,
        year: {
          name: year.name.trim(),
          nameAr: year.nameAr.trim(),
          startDate: year.startDate,
          endDate: year.endDate,
        },
        stages: stages
          .map((stage) => ({
            nameAr: stage.nameAr.trim(),
            grades: stage.grades
              .filter((grade) => grade.nameAr.trim() && grade.sections > 0)
              .map((grade) => ({
                nameAr: grade.nameAr.trim(),
                sections: grade.sections,
              })),
          }))
          .filter((stage) => stage.grades.length > 0),
        subjects,
        applyDayStructure,
        applyAssessment,
        feeTypes,
      }),
    onSuccess: async (data) => {
      setResult(data);
      toast.success(t('template.result.success'));
      await queryClient.invalidateQueries({ queryKey: ['academic-years'] });
    },
    onError: (mutationError) =>
      toast.error(
        yearCloseTaxServerMessage(mutationError) ?? t('template.review.failed'),
      ),
  });

  const toggleInList = (
    list: string[],
    setList: (next: string[]) => void,
    value: string,
  ) =>
    setList(
      list.includes(value) ? list.filter((item) => item !== value) : [...list, value],
    );

  if (templatesQuery.isLoading) {
    return <LoadingCard label={t('template.loading')} />;
  }
  if (templatesQuery.isError) {
    const forbidden = yearCloseTaxErrorStatus(templatesQuery.error) === 403;
    return (
      <ErrorCard
        title={forbidden ? t('template.forbiddenTitle') : t('template.loadError')}
        body={
          forbidden
            ? t('template.forbiddenBody')
            : (yearCloseTaxServerMessage(templatesQuery.error) ??
              t('template.loadError'))
        }
        retryLabel={t('template.retry')}
        onRetry={() => void templatesQuery.refetch()}
        forbidden={forbidden}
      />
    );
  }
  if (templates.length === 0) {
    return <EmptyCard title={t('template.emptyTemplates')} />;
  }

  if (result) {
    const rows = extractCounts(result);
    const labelFor = (key: string) => {
      const last = key.split('.').pop() ?? key;
      return t.has(`template.result.labels.${last}` as never)
        ? t(`template.result.labels.${last}` as never)
        : humanizeKey(key);
    };
    const nextSteps = [
      {
        href: '/admin/students/admission',
        icon: UserPlus,
        title: t('template.result.nextStudents'),
        hint: t('template.result.nextStudentsHint'),
      },
      {
        href: '/admin/academics/teaching-assignments',
        icon: Users,
        title: t('template.result.nextAssignments'),
        hint: t('template.result.nextAssignmentsHint'),
      },
      {
        href: '/admin/timetables/editor',
        icon: CalendarRange,
        title: t('template.result.nextTimetable'),
        hint: t('template.result.nextTimetableHint'),
      },
    ];
    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-success-300 bg-success-50 p-4 dark:border-success-700 dark:bg-success-950 sm:p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-success-700 dark:text-success-300" aria-hidden />
            <div>
              <h2 className="text-lg font-bold text-success-900 dark:text-success-50">
                {t('template.result.title')}
              </h2>
              <p className="mt-1 text-sm text-success-800 dark:text-success-100">
                {t('template.result.success')}
              </p>
            </div>
          </div>
        </section>
        <section className={cardClass}>
          <h3 className="text-base font-bold text-text-primary">
            {t('template.result.countsTitle')}
          </h3>
          {rows.length > 0 ? (
            <div className="mt-2">
              <LabelledRows
                rows={rows}
                labelFor={labelFor}
                countLabel={(count) => formatNumber(locale, count)}
              />
            </div>
          ) : (
            <p className="mt-2 text-sm text-text-secondary">
              {t('template.result.countsEmpty')}
            </p>
          )}
        </section>
        <section className={cardClass}>
          <h3 className="mb-3 text-base font-bold text-text-primary">
            {t('template.result.nextTitle')}
          </h3>
          <div className="grid gap-3 md:grid-cols-3">
            {nextSteps.map((next) => (
              <Link
                key={next.href}
                href={next.href}
                className="rounded-xl border border-border-light p-4 transition-colors hover:bg-surface-tertiary"
              >
                <next.icon className="h-6 w-6 text-primary" aria-hidden />
                <p className="mt-2 font-bold text-text-primary">{next.title}</p>
                <p className="mt-1 text-sm text-text-secondary">{next.hint}</p>
              </Link>
            ))}
          </div>
          <Link
            href="/admin/school-setup"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-border-light px-4 text-sm font-medium text-text-primary"
          >
            {t('template.result.backToSetup')}
          </Link>
        </section>
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      {/* Progress: previous steps stay clickable, edits are kept */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-center gap-2">
          {STEP_KEYS.map((key, index) => (
            <button
              key={key}
              type="button"
              disabled={index > step}
              onClick={() => index < step && setStep(index)}
              aria-current={index === step ? 'step' : undefined}
              className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium ${
                index === step
                  ? 'border-primary bg-primary text-white'
                  : index < step
                    ? 'border-success-300 bg-success-50 text-success-800 dark:border-success-700 dark:bg-success-950 dark:text-success-100'
                    : 'border-border-light bg-surface-primary text-text-muted'
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/10 text-xs font-bold tabular-nums">
                {index < step ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
              </span>
              {t(`template.steps.${key}` as never)}
            </button>
          ))}
          <span className="ms-auto text-xs text-text-muted">
            {t('template.stepOf', {
              current: formatNumber(locale, step + 1),
              total: formatNumber(locale, STEP_KEYS.length),
            })}
          </span>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-surface-tertiary"
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={STEP_KEYS.length}
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${((step + 1) / STEP_KEYS.length) * 100}%` }}
          />
        </div>
      </section>

      {step === 0 ? (
        <section className={cardClass}>
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Globe2 className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                {t('template.country.title')}
              </h2>
              <p className="text-sm text-text-secondary">
                {t('template.country.subtitle')}
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label={t('template.country.title')}>
            {templates.map((item) => {
              const grades = item.stages.reduce(
                (sum, stage) => sum + stage.grades.length,
                0,
              );
              const selected = item.code === selectedCode;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectTemplate(item)}
                  className={`rounded-2xl border p-4 text-start transition-colors ${
                    selected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/25'
                      : 'border-border-light bg-surface-primary hover:bg-surface-tertiary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-extrabold text-text-primary">
                      {item.nameAr}
                    </p>
                    {selected ? (
                      <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white">
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        {t('template.country.selected')}
                      </span>
                    ) : null}
                  </div>
                  <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                    {item.currency ? (
                      <li>{t('template.country.currency', { currency: item.currency })}</li>
                    ) : null}
                    {item.termsPerYear != null ? (
                      <li>
                        {t('template.country.termsPerYear', {
                          count: formatNumber(locale, item.termsPerYear),
                        })}
                      </li>
                    ) : null}
                    <li>
                      {t('template.country.stagesCount', {
                        count: formatNumber(locale, item.stages.length),
                      })}{' '}
                      ·{' '}
                      {t('template.country.gradesCount', {
                        count: formatNumber(locale, grades),
                      })}{' '}
                      ·{' '}
                      {t('template.country.subjectsCount', {
                        count: formatNumber(locale, item.subjects.length),
                      })}
                    </li>
                  </ul>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {step === 1 ? (
        <section className={cardClass}>
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Layers className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                {t('template.structure.title')}
              </h2>
              <p className="text-sm text-text-secondary">
                {t('template.structure.subtitle')}
              </p>
            </div>
            <span className="ms-auto shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              {t('template.structure.totalClasses', {
                count: formatNumber(locale, totals.classes),
                grades: formatNumber(locale, totals.grades),
              })}
            </span>
          </div>
          <div className="space-y-4">
            {stages.map((stage, stageIndex) => (
              <div key={stageIndex} className="rounded-xl border border-border-light p-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Field label={t('template.structure.stageName')}>
                      <Input
                        value={stage.nameAr}
                        onChange={(e) =>
                          setStages(
                            stages.map((item, i) =>
                              i === stageIndex ? { ...item, nameAr: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>
                  <button
                    type="button"
                    aria-label={t('template.structure.removeStage')}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50 dark:hover:bg-error-950"
                    onClick={() => setStages(stages.filter((_, i) => i !== stageIndex))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {stage.grades.map((grade, gradeIndex) => (
                    <div
                      key={gradeIndex}
                      className="flex items-end gap-2 rounded-lg bg-surface-tertiary p-2"
                    >
                      <div className="min-w-0 flex-1">
                        <Field label={t('template.structure.gradeName')}>
                          <Input
                            value={grade.nameAr}
                            onChange={(e) =>
                              setStages(
                                stages.map((item, i) =>
                                  i === stageIndex
                                    ? {
                                        ...item,
                                        grades: item.grades.map((g, gi) =>
                                          gi === gradeIndex
                                            ? { ...g, nameAr: e.target.value }
                                            : g,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </Field>
                      </div>
                      <div className="w-20 shrink-0">
                        <Field
                          label={t('template.structure.sections')}
                          hint={undefined}
                        >
                          <Input
                            type="number"
                            min={0}
                            max={30}
                            inputMode="numeric"
                            aria-label={`${t('template.structure.sectionsHint')} — ${grade.nameAr}`}
                            value={grade.sections}
                            onChange={(e) =>
                              setStages(
                                stages.map((item, i) =>
                                  i === stageIndex
                                    ? {
                                        ...item,
                                        grades: item.grades.map((g, gi) =>
                                          gi === gradeIndex
                                            ? {
                                                ...g,
                                                sections: Math.max(
                                                  0,
                                                  Math.min(30, Number(e.target.value) || 0),
                                                ),
                                              }
                                            : g,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </Field>
                      </div>
                      <button
                        type="button"
                        aria-label={t('template.structure.removeGrade')}
                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-error-600 hover:bg-error-50 dark:hover:bg-error-950"
                        onClick={() =>
                          setStages(
                            stages.map((item, i) =>
                              i === stageIndex
                                ? {
                                    ...item,
                                    grades: item.grades.filter((_, gi) => gi !== gradeIndex),
                                  }
                                : item,
                            ),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  startIcon={<Plus className="h-4 w-4" />}
                  onClick={() =>
                    setStages(
                      stages.map((item, i) =>
                        i === stageIndex
                          ? {
                              ...item,
                              grades: [
                                ...item.grades,
                                { nameAr: t('template.structure.newGrade'), sections: 1 },
                              ],
                            }
                          : item,
                      ),
                    )
                  }
                >
                  {t('template.structure.addGrade')}
                </Button>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            className="mt-4"
            startIcon={<Plus className="h-4 w-4" />}
            onClick={() =>
              setStages([
                ...stages,
                {
                  nameAr: t('template.structure.newStage'),
                  grades: [{ nameAr: t('template.structure.newGrade'), sections: 1 }],
                },
              ])
            }
          >
            {t('template.structure.addStage')}
          </Button>
        </section>
      ) : null}

      {step === 2 && template ? (
        <div className="space-y-5">
          <section className={cardClass}>
            <h2 className="text-lg font-bold text-text-primary">
              {t('template.year.title')}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t('template.year.subtitle')}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={t('template.year.yearNameAr')}>
                <Input
                  value={year.nameAr}
                  onChange={(e) => setYear({ ...year, nameAr: e.target.value })}
                />
              </Field>
              <Field label={t('template.year.yearName')}>
                <Input
                  value={year.name}
                  dir="ltr"
                  onChange={(e) => setYear({ ...year, name: e.target.value })}
                />
              </Field>
              <Field label={t('template.year.startDate')}>
                <Input
                  type="date"
                  value={year.startDate}
                  onChange={(e) => setYear({ ...year, startDate: e.target.value })}
                />
              </Field>
              <Field label={t('template.year.endDate')}>
                <Input
                  type="date"
                  value={year.endDate}
                  onChange={(e) => setYear({ ...year, endDate: e.target.value })}
                />
              </Field>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className={cardClass}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-text-primary">
                  {t('template.year.subjectsTitle')}
                </h3>
                <span className="text-xs text-text-muted">
                  {t('template.year.selectedCount', {
                    count: formatNumber(locale, subjects.length),
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                {t('template.year.subjectsHint')}
              </p>
              {template.subjects.length === 0 ? (
                <p className="mt-3 text-sm text-text-secondary">
                  {t('template.year.noneInTemplate')}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {template.subjects.map((subject) => {
                    const selected = subjects.includes(subject);
                    return (
                      <button
                        key={subject}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleInList(subjects, setSubjects, subject)}
                        className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${
                          selected
                            ? 'border-primary bg-primary text-white'
                            : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-tertiary'
                        }`}
                      >
                        {subject}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className={cardClass}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-text-primary">
                  {t('template.year.feeTypesTitle')}
                </h3>
                <span className="text-xs text-text-muted">
                  {t('template.year.selectedCount', {
                    count: formatNumber(locale, feeTypes.length),
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                {t('template.year.feeTypesHint')}
              </p>
              {template.feeTypes.length === 0 ? (
                <p className="mt-3 text-sm text-text-secondary">
                  {t('template.year.noneInTemplate')}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {template.feeTypes.map((feeType) => {
                    const selected = feeTypes.includes(feeType);
                    return (
                      <button
                        key={feeType}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleInList(feeTypes, setFeeTypes, feeType)}
                        className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${
                          selected
                            ? 'border-primary bg-primary text-white'
                            : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-tertiary'
                        }`}
                      >
                        {feeType}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <section className={cardClass}>
            <div className="grid gap-3 lg:grid-cols-2">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-light p-3 hover:bg-surface-tertiary">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-primary"
                  checked={applyDayStructure}
                  disabled={template.dayStructure == null}
                  onChange={(e) => setApplyDayStructure(e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-semibold text-text-primary">
                    {t('template.year.dayStructure')}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {template.dayStructure == null
                      ? t('template.year.noneInTemplate')
                      : t('template.year.dayStructureHint')}
                  </span>
                  <TemplateSummary value={template.dayStructure} />
                </span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-light p-3 hover:bg-surface-tertiary">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-primary"
                  checked={applyAssessment}
                  disabled={template.assessment == null}
                  onChange={(e) => setApplyAssessment(e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-semibold text-text-primary">
                    {t('template.year.assessment')}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {template.assessment == null
                      ? t('template.year.noneInTemplate')
                      : t('template.year.assessmentHint')}
                  </span>
                  <TemplateSummary value={template.assessment} />
                </span>
              </label>
            </div>
          </section>
        </div>
      ) : null}

      {step === 3 && template ? (
        <section className={cardClass}>
          <h2 className="text-lg font-bold text-text-primary">
            {t('template.review.title')}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {t('template.review.subtitle')}
          </p>
          <dl className="mt-4 divide-y divide-border-light text-sm">
            {[
              [t('template.review.template'), template.nameAr],
              [
                t('template.review.year'),
                `${isAr ? year.nameAr || year.name : year.name || year.nameAr} · ${year.startDate} ← ${year.endDate}`,
              ],
              [t('template.review.stages'), formatNumber(locale, totals.stages)],
              [t('template.review.grades'), formatNumber(locale, totals.grades)],
              [t('template.review.classes'), formatNumber(locale, totals.classes)],
              [t('template.review.subjects'), formatNumber(locale, subjects.length)],
              [t('template.review.feeTypes'), formatNumber(locale, feeTypes.length)],
              [
                t('template.review.dayStructure'),
                applyDayStructure
                  ? t('template.review.willApply')
                  : t('template.review.willNotApply'),
              ],
              [
                t('template.review.assessment'),
                applyAssessment
                  ? t('template.review.willApply')
                  : t('template.review.willNotApply'),
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="font-semibold tabular-nums text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>
          {subjects.length > 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-text-muted">
              {subjects.join(' · ')}
            </p>
          ) : null}
        </section>
      ) : null}

      {error ? (
        <p
          className="rounded-xl border border-error-300 bg-error-50 p-3 text-sm text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          disabled={step === 0 || applyMutation.isPending}
          startIcon={<BackIcon className="h-4 w-4" />}
          onClick={() => {
            setError('');
            setStep((current) => Math.max(0, current - 1));
          }}
        >
          {t('template.back')}
        </Button>
        {step < STEP_KEYS.length - 1 ? (
          <Button size="lg" endIcon={<NextIcon className="h-4 w-4" />} onClick={goNext}>
            {t('template.next')}
          </Button>
        ) : (
          <Button
            size="lg"
            isLoading={applyMutation.isPending}
            onClick={() => {
              const problem =
                stepError(0) ?? stepError(1) ?? stepError(2);
              setError(problem ?? '');
              if (!problem) applyMutation.mutate();
            }}
          >
            {applyMutation.isPending ? t('template.applying') : t('template.apply')}
          </Button>
        )}
      </div>
    </div>
  );
}
