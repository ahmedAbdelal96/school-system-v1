'use client';

/**
 * Egyptian control room: create a batch from ready pickers
 * (class/subject/exam/component/max grace), generate secret numbers,
 * double entry by secret number only — no student names anywhere on this
 * screen — highlighted mismatches with resolution, grace application with
 * a beneficiaries preview when the data allows it, finalize, and print
 * the entry sheet.
 */
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Hash,
  Lock,
  Printer,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { assessmentApi } from '@/lib/api/assessment';
import { examApi } from '@/lib/api/exam';
import type { ControlEntry } from '@/types/assessment';
import {
  cardClass,
  ClassCombobox,
  EmptyState,
  ErrorState,
  fmtNumber,
  inputClass,
  LoadingSkeleton,
  localizedName,
  StatusBadge,
  statusKind,
  SubjectCombobox,
  useAssessmentErrorMessage,
  useClassOptions,
  useYearTermGrade,
  YearTermGradeSelectors,
} from './shared';

function isMismatch(entry: ControlEntry): boolean {
  if (entry.status && /mismatch|conflict|discrep/i.test(entry.status)) return true;
  return (
    entry.firstScore !== null &&
    entry.secondScore !== null &&
    entry.firstScore !== entry.secondScore &&
    statusKind(entry.status) !== 'finalized' &&
    !/resolved/i.test(entry.status ?? '')
  );
}

export default function ControlRoom() {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const queryClient = useQueryClient();
  const errorMessage = useAssessmentErrorMessage();
  const context = useYearTermGrade(false);
  const { classes, isLoading: classesLoading } = useClassOptions();

  const [pickedClassId, setClassId] = useState('');
  const classId = pickedClassId || classes[0]?.id || '';
  const [subjectId, setSubjectId] = useState('');
  const [subjectLabel, setSubjectLabel] = useState('');
  const [examId, setExamId] = useState('');
  const [pickedComponentId, setComponentId] = useState('');
  const [maxGrace, setMaxGrace] = useState('2');
  const [pickedBatchId, setSelectedBatchId] = useState('');
  const [search, setSearch] = useState('');
  const [onlyMismatches, setOnlyMismatches] = useState(false);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [savingCell, setSavingCell] = useState('');
  const [resolveTarget, setResolveTarget] = useState<ControlEntry | null>(null);
  const [resolveScore, setResolveScore] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [graceConfirm, setGraceConfirm] = useState(false);
  const [finalizeConfirm, setFinalizeConfirm] = useState(false);
  const [sheetEntries, setSheetEntries] = useState<ControlEntry[]>([]);
  const [printingSheet, setPrintingSheet] = useState(false);
  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const selectedClass = classes.find((item) => item.id === classId);

  // Component options come from the assessment policy of this class's grade.
  const policiesQuery = useQuery({
    queryKey: ['assessment', 'policies'],
    queryFn: () => assessmentApi.listPolicies(),
  });
  const policy = useMemo(
    () =>
      (policiesQuery.data ?? []).find(
        (item) =>
          item.academicYearId === context.academicYearId &&
          item.termId === context.termId &&
          item.gradeLevelId === selectedClass?.gradeLevelId,
      ),
    [policiesQuery.data, context.academicYearId, context.termId, selectedClass],
  );
  const componentOptions = (policy?.components ?? [])
    .filter((component) => component.id)
    .map((component) => ({
      value: component.id as string,
      label: localizedName(locale, component.name, component.nameAr),
      description: `/ ${fmtNumber(component.maxScore)}`,
    }));
  const componentId =
    componentOptions.find((option) => option.value === pickedComponentId)?.value ??
    componentOptions[0]?.value ??
    '';

  const batchesQuery = useQuery({
    queryKey: ['assessment', 'control-batches'],
    queryFn: () => assessmentApi.listControlBatches(),
  });
  const batches = useMemo(() => batchesQuery.data ?? [], [batchesQuery.data]);
  const selectedBatchId = pickedBatchId || batches[0]?.id || '';

  const batchQuery = useQuery({
    queryKey: ['assessment', 'control-batch', selectedBatchId],
    queryFn: () => assessmentApi.getControlBatch(selectedBatchId),
    enabled: Boolean(selectedBatchId),
  });
  const batch = batchQuery.data?.batch;
  const entries = useMemo(() => batchQuery.data?.entries ?? [], [batchQuery.data]);
  const finalized = statusKind(batch?.status) === 'finalized';
  const mismatches = entries.filter(isMismatch);

  const refreshBatch = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['assessment', 'control-batch', selectedBatchId],
    });
    await queryClient.invalidateQueries({
      queryKey: ['assessment', 'control-batches'],
    });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      assessmentApi.createControlBatch({
        classId,
        subjectId,
        examId: examId || undefined,
        componentId: componentId || undefined,
        academicYearId: context.academicYearId,
        termId: context.termId,
        maxGrace: Number(maxGrace) || 0,
      }),
    onSuccess: async (created) => {
      toast.success(t('control.createSuccess'));
      await queryClient.invalidateQueries({
        queryKey: ['assessment', 'control-batches'],
      });
      if (created.id) setSelectedBatchId(created.id);
    },
    onError: (error) => toast.error(errorMessage(error) || t('control.createError')),
  });

  const generateMutation = useMutation({
    mutationFn: () => assessmentApi.generateSecrets(selectedBatchId),
    onSuccess: async () => {
      toast.success(t('control.generateSuccess'));
      await refreshBatch();
    },
    onError: (error) => toast.error(errorMessage(error) || t('control.generateError')),
  });

  const saveScore = async (
    entry: ControlEntry,
    which: 'first' | 'second',
    rawValue: string,
  ) => {
    const value = rawValue.trim();
    if (value === '') return;
    const score = Number(value);
    const current = which === 'first' ? entry.firstScore : entry.secondScore;
    if (!Number.isFinite(score) || score === current) return;
    const cellId = `${entry.id}-${which}`;
    setSavingCell(cellId);
    try {
      await assessmentApi.saveControlScore(selectedBatchId, entry.id, which, score);
      setDraftScores((currentDraft) => {
        const next = { ...currentDraft };
        delete next[cellId];
        return next;
      });
      await refreshBatch();
    } catch (error) {
      toast.error(errorMessage(error) || t('control.saveScoreError'));
    } finally {
      setSavingCell('');
    }
  };

  const resolveMutation = useMutation({
    mutationFn: () =>
      assessmentApi.resolveControlEntry(
        selectedBatchId,
        resolveTarget?.id ?? '',
        Number(resolveScore),
        resolveNote.trim() || undefined,
      ),
    onSuccess: async () => {
      setResolveTarget(null);
      setResolveScore('');
      setResolveNote('');
      toast.success(t('control.resolveSuccess'));
      await refreshBatch();
    },
    onError: (error) => toast.error(errorMessage(error) || t('control.resolveError')),
  });

  const graceMutation = useMutation({
    mutationFn: () => assessmentApi.applyGrace(selectedBatchId),
    onSuccess: async (result) => {
      setGraceConfirm(false);
      const count =
        typeof result.applied === 'number'
          ? result.applied
          : typeof result.beneficiaries === 'number'
            ? result.beneficiaries
            : typeof result.count === 'number'
              ? result.count
              : null;
      toast.success(
        count === null
          ? t('control.graceSuccess')
          : t('control.graceSuccessCount', { count }),
      );
      await refreshBatch();
    },
    onError: (error) => toast.error(errorMessage(error) || t('control.graceError')),
  });

  const finalizeMutation = useMutation({
    mutationFn: () => assessmentApi.finalizeControlBatch(selectedBatchId),
    onSuccess: async () => {
      setFinalizeConfirm(false);
      toast.success(t('control.finalizeSuccess'));
      await refreshBatch();
    },
    onError: (error) => toast.error(errorMessage(error) || t('control.finalizeError')),
  });

  const handleFinalize = () => {
    if (mismatches.length > 0) {
      toast.error(t('control.finalizeBlocked', { count: mismatches.length }));
      setOnlyMismatches(true);
      return;
    }
    setFinalizeConfirm(true);
  };

  const printSheet = async () => {
    setPrintingSheet(true);
    try {
      const sheet = await assessmentApi.getControlSheet(selectedBatchId);
      setSheetEntries(sheet.length > 0 ? sheet : entries);
      window.setTimeout(() => window.print(), 150);
    } catch (error) {
      toast.error(errorMessage(error) || t('control.sheetError'));
    } finally {
      setPrintingSheet(false);
    }
  };

  // Grace preview: exact when the batch carries a pass mark, honest otherwise.
  const batchMaxGrace = batch?.maxGrace ?? batch?.graceMax ?? (Number(maxGrace) || 0);
  const batchPassMark = batch?.passMark ?? batch?.passScore ?? null;
  const graceCandidates =
    batchPassMark === null
      ? null
      : entries.filter(
          (entry) =>
            !entry.graceApplied &&
            entry.finalScore !== null &&
            entry.finalScore < batchPassMark &&
            batchPassMark - entry.finalScore <= batchMaxGrace,
        ).length;
  const graceAlready = entries.filter((entry) => entry.graceApplied).length;

  const visibleEntries = entries.filter((entry) => {
    if (onlyMismatches && !isMismatch(entry)) return false;
    const query = search.trim();
    return !query || entry.secretNumber.includes(query);
  });

  const focusCell = (row: number, col: number) => {
    const entry = visibleEntries[row];
    if (!entry) return;
    const el = cellRefs.current[`${entry.id}-${col === 0 ? 'first' : 'second'}`];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const batchLabel = (item: (typeof batches)[number], index: number) => {
    const parts = [item.className, item.subjectName, item.componentName].filter(Boolean);
    const date = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB')
      : '';
    return {
      label: parts.length > 0 ? parts.join(' • ') : `${t('control.batchLabel')} ${index + 1}`,
      description: date || undefined,
    };
  };

  const createReady = Boolean(
    classId && subjectId && context.academicYearId && context.termId,
  );

  return (
    <div className="space-y-5">
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #assessment-control-sheet, #assessment-control-sheet * { visibility: visible !important; }
        #assessment-control-sheet { position: absolute; inset: 0; width: 100%; }
        @page { size: A4; margin: 12mm; }
      }`}</style>

      {/* Create batch */}
      <div className={`${cardClass} print:hidden`}>
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-text-primary">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
          {t('control.createTitle')}
        </h3>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <YearTermGradeSelectors context={context} showGrade={false} />
          <ClassCombobox
            value={classId}
            classes={classes}
            disabled={classesLoading}
            onChange={(value) => {
              setClassId(value);
              setComponentId('');
            }}
          />
          <SubjectCombobox
            value={subjectId}
            valueLabel={subjectLabel || undefined}
            onChange={(value, label) => {
              setSubjectId(value);
              setSubjectLabel(label ?? '');
            }}
          />
          <div className="w-full sm:w-64">
            <AsyncFilterCombobox
              label={t('control.exam')}
              value={examId}
              placeholder={t('control.exam')}
              searchPlaceholder={t('common.searchExam')}
              minChars={0}
              loadOptions={async (searchTerm) => {
                const response = await examApi.getAll({
                  page: 1,
                  limit: 20,
                  search: searchTerm || undefined,
                  classId: classId || undefined,
                  subjectId: subjectId || undefined,
                  academicYearId: context.academicYearId || undefined,
                  sortBy: 'examDate',
                  sortOrder: 'desc',
                });
                const rows = (response.data?.data ?? []) as unknown as Array<
                  Record<string, unknown>
                >;
                return rows.map((exam) => ({
                  value: String(exam.id ?? ''),
                  label:
                    localizedName(
                      locale,
                      typeof exam.name === 'string' ? exam.name : undefined,
                      typeof exam.nameAr === 'string' ? exam.nameAr : null,
                    ) || String(exam.id ?? ''),
                }));
              }}
              onChange={(value) => setExamId(value)}
            />
          </div>
          <div className="w-full sm:w-56">
            <label className="form-label">{t('control.component')}</label>
            <SearchableCombobox
              value={componentId}
              options={componentOptions}
              placeholder={t('control.selectComponent')}
              searchPlaceholder={t('control.selectComponent')}
              emptyText={t('control.noPolicyForComponent')}
              loadingText={t('common.loading')}
              loading={policiesQuery.isLoading}
              disabled={componentOptions.length === 0}
              onChange={(value) => setComponentId(value)}
            />
          </div>
          <div className="w-full sm:w-40">
            <label className="form-label" htmlFor="control-max-grace">
              {t('control.maxGrace')}
            </label>
            <input
              id="control-max-grace"
              type="number"
              inputMode="decimal"
              min={0}
              className={`${inputClass} text-center`}
              value={maxGrace}
              onChange={(event) => setMaxGrace(event.target.value)}
            />
          </div>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={!createReady || createMutation.isPending}
            isLoading={createMutation.isPending}
          >
            {t('control.create')}
          </Button>
        </div>
        <p className="mt-2 text-xs text-text-muted">{t('control.maxGraceHint')}</p>
        {classId && context.termId && !policiesQuery.isLoading && !policy ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-warning-700">
            <AlertTriangle className="h-4 w-4" aria-hidden />
            {t('control.noPolicyForComponent')}
            <Link
              href={`/${locale}/admin/assessment/policy`}
              className="font-semibold text-primary hover:underline"
            >
              {t('control.goToPolicy')}
            </Link>
          </p>
        ) : null}
      </div>

      {/* Batch picker + actions */}
      <div className={`${cardClass} print:hidden`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <div className="w-full lg:w-96">
            <label className="form-label">{t('control.batchesTitle')}</label>
            <SearchableCombobox
              value={selectedBatchId}
              options={batches.map((item, index) => ({
                value: item.id,
                ...batchLabel(item, index),
              }))}
              placeholder={t('control.batchesTitle')}
              searchPlaceholder={t('control.batchesTitle')}
              emptyText={t('control.noBatches')}
              loadingText={t('common.loading')}
              loading={batchesQuery.isLoading}
              disabled={batches.length === 0}
              onChange={(value) => setSelectedBatchId(value)}
            />
          </div>
          {batch?.status ? <StatusBadge status={batch.status} /> : null}
          <div className="flex flex-wrap gap-2 lg:ms-auto">
            <Button
              variant="outline"
              onClick={() => generateMutation.mutate()}
              disabled={!selectedBatchId || finalized || generateMutation.isPending}
              isLoading={generateMutation.isPending}
              startIcon={<Hash className="h-4 w-4" aria-hidden />}
            >
              {t('control.generateSecrets')}
            </Button>
            <Button
              variant="outline"
              onClick={() => setGraceConfirm(true)}
              disabled={!selectedBatchId || finalized || entries.length === 0}
              startIcon={<Scale className="h-4 w-4" aria-hidden />}
            >
              {t('control.applyGrace')}
            </Button>
            <Button
              variant="outline"
              onClick={() => void printSheet()}
              disabled={!selectedBatchId || entries.length === 0 || printingSheet}
              isLoading={printingSheet}
              startIcon={<Printer className="h-4 w-4" aria-hidden />}
            >
              {t('control.printSheet')}
            </Button>
            <Button
              onClick={handleFinalize}
              disabled={!selectedBatchId || finalized || entries.length === 0}
              startIcon={<Lock className="h-4 w-4" aria-hidden />}
            >
              {t('control.finalize')}
            </Button>
          </div>
        </div>
        {entries.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <span className="font-semibold text-text-primary">
              {t('control.entriesCount', { count: entries.length })}
            </span>
            {mismatches.length > 0 ? (
              <span className="flex items-center gap-1 font-semibold text-error-600">
                <AlertTriangle className="h-4 w-4" aria-hidden />
                {t('control.mismatchesCount', { count: mismatches.length })}
              </span>
            ) : (
              <span className="flex items-center gap-1 font-semibold text-success-600">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {t('control.allMatched')}
              </span>
            )}
            <span className="text-text-muted">{t('control.shortcuts')}</span>
          </div>
        ) : null}
      </div>

      <div className="print:hidden">
        {batchesQuery.isError ? (
          <ErrorState
            error={batchesQuery.error}
            onRetry={() => void batchesQuery.refetch()}
          />
        ) : batchesQuery.isLoading ? (
          <LoadingSkeleton />
        ) : batches.length === 0 ? (
          <EmptyState
            title={t('control.batchesTitle')}
            description={t('control.noBatches')}
          />
        ) : !selectedBatchId ? (
          <EmptyState
            title={t('control.batchesTitle')}
            description={t('control.selectBatch')}
          />
        ) : batchQuery.isError ? (
          <ErrorState error={batchQuery.error} onRetry={() => void batchQuery.refetch()} />
        ) : batchQuery.isLoading ? (
          <LoadingSkeleton />
        ) : entries.length === 0 ? (
          <EmptyState
            title={t('control.secretNumber')}
            description={t('control.noEntries')}
            action={
              <Button
                onClick={() => generateMutation.mutate()}
                isLoading={generateMutation.isPending}
                startIcon={<Hash className="h-4 w-4" aria-hidden />}
              >
                {t('control.generateSecrets')}
              </Button>
            }
          />
        ) : (
          <div className={cardClass}>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full max-w-md">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                  aria-hidden
                />
                <input
                  className="h-11 w-full rounded-xl border border-border-light bg-surface-primary ps-9 pe-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder={t('control.searchSecret')}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <button
                type="button"
                aria-pressed={onlyMismatches}
                onClick={() => setOnlyMismatches((current) => !current)}
                className={`inline-flex h-11 items-center rounded-xl border px-4 text-sm font-semibold transition-colors ${
                  onlyMismatches
                    ? 'border-error-500 bg-error-50 text-error-700'
                    : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                }`}
              >
                {t('control.onlyMismatches')}
                {mismatches.length > 0 ? ` (${mismatches.length})` : ''}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-border-light bg-surface-tertiary text-text-muted">
                    <th className="px-4 py-3 text-start font-semibold">
                      {t('control.secretNumber')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('control.firstScore')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('control.secondScore')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('control.finalScore')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('control.entryStatus')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('control.resolve')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEntries.map((entry, row) => {
                    const mismatch = isMismatch(entry);
                    const resolved = /resolved/i.test(entry.status ?? '');
                    const matched =
                      entry.firstScore !== null &&
                      entry.secondScore !== null &&
                      entry.firstScore === entry.secondScore;
                    return (
                      <tr
                        key={entry.id}
                        className={`border-b border-border-light/60 ${
                          mismatch ? 'bg-error-50/70' : ''
                        }`}
                      >
                        <td className="px-4 py-2">
                          <span className="inline-flex items-center gap-2 font-mono text-base font-bold text-text-primary">
                            <Hash className="h-4 w-4 text-primary" aria-hidden />
                            {entry.secretNumber}
                          </span>
                          {entry.graceApplied ? (
                            <span className="ms-2 rounded-full bg-success-50 px-2 py-0.5 text-xs font-semibold text-success-700">
                              {t('control.graceApplied')} +{fmtNumber(entry.graceApplied)}
                            </span>
                          ) : null}
                        </td>
                        {(['first', 'second'] as const).map((which, col) => {
                          const cellId = `${entry.id}-${which}`;
                          const serverValue =
                            which === 'first' ? entry.firstScore : entry.secondScore;
                          const value =
                            draftScores[cellId] ??
                            (serverValue === null ? '' : String(serverValue));
                          return (
                            <td key={which} className="px-2 py-1.5 text-center">
                              <input
                                ref={(el) => {
                                  cellRefs.current[cellId] = el;
                                }}
                                aria-label={`${t('control.secretNumber')} ${entry.secretNumber} — ${
                                  which === 'first'
                                    ? t('control.firstScore')
                                    : t('control.secondScore')
                                }`}
                                inputMode="decimal"
                                disabled={finalized || savingCell === cellId}
                                placeholder="—"
                                className={`h-11 w-24 rounded-xl border px-2 text-center text-sm focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                                  mismatch
                                    ? 'border-error-500 bg-white font-bold text-error-700 focus:ring-error-500/20'
                                    : value === ''
                                      ? 'border-dashed border-border-strong bg-surface-tertiary/60 focus:ring-primary/20'
                                      : 'border-border-light bg-surface-primary text-text-primary focus:ring-primary/20'
                                }`}
                                value={value}
                                onChange={(event) =>
                                  setDraftScores((current) => ({
                                    ...current,
                                    [cellId]: event.target.value.replace(/[^\d.]/g, ''),
                                  }))
                                }
                                onBlur={(event) =>
                                  void saveScore(entry, which, event.target.value)
                                }
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    void saveScore(entry, which, event.currentTarget.value);
                                    focusCell(
                                      Math.min(row + 1, visibleEntries.length - 1),
                                      col,
                                    );
                                  } else if (event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    focusCell(
                                      Math.min(row + 1, visibleEntries.length - 1),
                                      col,
                                    );
                                  } else if (event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    focusCell(Math.max(row - 1, 0), col);
                                  } else if (event.key === 'ArrowLeft') {
                                    event.preventDefault();
                                    focusCell(row, isAr ? 1 : 0);
                                  } else if (event.key === 'ArrowRight') {
                                    event.preventDefault();
                                    focusCell(row, isAr ? 0 : 1);
                                  }
                                }}
                                onFocus={(event) => event.currentTarget.select()}
                              />
                              {savingCell === cellId ? (
                                <span className="block text-xs text-warning-600">
                                  {t('control.savingScore')}
                                </span>
                              ) : null}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-center text-base font-bold text-text-primary">
                          {fmtNumber(entry.finalScore)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              mismatch
                                ? 'bg-error-100 text-error-700'
                                : resolved
                                  ? 'bg-primary/10 text-primary'
                                  : matched
                                    ? 'bg-success-50 text-success-700'
                                    : 'bg-surface-tertiary text-text-muted'
                            }`}
                          >
                            {mismatch
                              ? t('control.mismatch')
                              : resolved
                                ? t('control.resolved')
                                : matched
                                  ? t('control.matched')
                                  : t('control.pendingEntry')}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {mismatch && !finalized ? (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setResolveTarget(entry);
                                setResolveScore(
                                  entry.finalScore === null
                                    ? ''
                                    : String(entry.finalScore),
                                );
                              }}
                            >
                              {t('control.resolve')}
                            </Button>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Resolve mismatch */}
      <Modal
        isOpen={resolveTarget !== null}
        onClose={() => setResolveTarget(null)}
        className="max-w-md p-6"
      >
        {resolveTarget ? (
          <div>
            <h3 className="mb-2 text-lg font-bold text-text-primary">
              {t('control.resolveTitle', { secret: resolveTarget.secretNumber })}
            </h3>
            <p className="mb-4 text-sm text-text-muted">{t('control.resolveHint')}</p>
            <p className="mb-4 flex gap-4 text-sm font-semibold text-text-primary">
              <span>
                {t('control.firstScore')}: {fmtNumber(resolveTarget.firstScore)}
              </span>
              <span>
                {t('control.secondScore')}: {fmtNumber(resolveTarget.secondScore)}
              </span>
            </p>
            <div className="space-y-3">
              <div>
                <label className="form-label" htmlFor="resolve-score">
                  {t('control.resolveScore')}
                </label>
                <input
                  id="resolve-score"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  autoFocus
                  className={`${inputClass} text-center`}
                  value={resolveScore}
                  onChange={(event) => setResolveScore(event.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="resolve-note">
                  {t('control.resolveNote')}
                </label>
                <input
                  id="resolve-note"
                  className={inputClass}
                  value={resolveNote}
                  onChange={(event) => setResolveNote(event.target.value)}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setResolveTarget(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                disabled={resolveScore.trim() === '' || resolveMutation.isPending}
                isLoading={resolveMutation.isPending}
                onClick={() => resolveMutation.mutate()}
              >
                {t('control.resolve')}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Grace preview + confirm */}
      <Modal
        isOpen={graceConfirm}
        onClose={() => setGraceConfirm(false)}
        className="max-w-md p-6"
      >
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-text-primary">
            <Scale className="h-5 w-5 text-primary" aria-hidden />
            {t('control.graceTitle')}
          </h3>
          <p className="mb-3 text-sm text-text-primary">
            {graceCandidates !== null && batchPassMark !== null
              ? t('control.gracePreviewKnown', {
                  count: graceCandidates,
                  passMark: fmtNumber(batchPassMark),
                  maxGrace: fmtNumber(batchMaxGrace),
                })
              : t('control.gracePreviewUnknown', {
                  maxGrace: fmtNumber(batchMaxGrace),
                })}
          </p>
          {graceAlready > 0 ? (
            <p className="mb-3 text-sm text-text-muted">
              {t('control.graceAlready', { count: graceAlready })}
            </p>
          ) : null}
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setGraceConfirm(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              isLoading={graceMutation.isPending}
              onClick={() => graceMutation.mutate()}
            >
              {t('control.graceConfirm')}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={finalizeConfirm}
        onClose={() => setFinalizeConfirm(false)}
        onConfirm={() => finalizeMutation.mutate()}
        title={t('control.finalizeTitle')}
        message={t('control.finalizeMessage')}
        confirmText={t('control.finalize')}
        cancelText={t('common.cancel')}
        isLoading={finalizeMutation.isPending}
        variant="warning"
      />

      {/* Print-only entry sheet: secret numbers only, no names */}
      <div id="assessment-control-sheet" className="hidden print:block">
        <section className="bg-white p-6 text-gray-900" dir={isAr ? 'rtl' : 'ltr'}>
          <h2 className="mb-1 text-center text-2xl font-bold">
            {t('control.sheetTitle')}
          </h2>
          <p className="mb-5 text-center text-sm text-gray-600">
            {[batch?.className, batch?.subjectName, batch?.componentName]
              .filter(Boolean)
              .join(' • ')}
          </p>
          <table className="w-full border-collapse text-base">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-3 py-2 text-start">
                  {t('control.secretNumber')}
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center">
                  {t('control.firstScore')}
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center">
                  {t('control.secondScore')}
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center">
                  {t('control.finalScore')}
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center">
                  {t('control.graceApplied')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sheetEntries.map((entry) => (
                <tr key={entry.id}>
                  <td className="border border-gray-300 px-3 py-2 font-mono font-bold">
                    {entry.secretNumber}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    {fmtNumber(entry.firstScore)}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    {fmtNumber(entry.secondScore)}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center font-bold">
                    {fmtNumber(entry.finalScore)}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-center">
                    {entry.graceApplied ? `+${fmtNumber(entry.graceApplied)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
