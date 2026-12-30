'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { AlertTriangle, BookOpen, Copy, Plus, Save, Trash2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import {
  useCopyCurriculum,
  useCopyCurriculumPreview,
  useGradeCurriculum,
  useSaveCurriculum,
} from '@/lib/api/hooks/use-curriculum';
import type { CopyCurriculumPreview, CurriculumItem } from '@/types/curriculum';
import YearGradeSelectors, { localizedName } from './YearGradeSelectors';

interface DraftRow extends CurriculumItem {
  key: string;
}

function toDraft(items: CurriculumItem[]): DraftRow[] {
  return items.map((item) => ({ ...item, key: item.subjectId }));
}

function sameDraft(a: DraftRow[], b: DraftRow[]): boolean {
  if (a.length !== b.length) return false;
  const bySubject = new Map(b.map((row) => [row.subjectId, row]));
  return a.every((row) => {
    const other = bySubject.get(row.subjectId);
    return (
      other !== undefined &&
      other.weeklyPeriods === row.weeklyPeriods &&
      other.weight === row.weight &&
      other.maxScore === row.maxScore &&
      other.passMark === row.passMark &&
      other.countsInTotal === row.countsInTotal &&
      other.isElective === row.isElective
    );
  });
}

const inputClass =
  'h-11 w-full min-w-20 rounded-xl border border-border-light bg-surface-primary px-3 text-center text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const invalidClass = 'border-error-500 focus:border-error-500 focus:ring-error-500/20';

export default function CurriculumEditor() {
  const t = useTranslations('curriculum');
  const locale = useLocale();
  const [academicYearId, setAcademicYearId] = useState('');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [draft, setDraft] = useState<DraftRow[]>([]);
  const [baseline, setBaseline] = useState<DraftRow[]>([]);
  const [syncedData, setSyncedData] = useState<unknown>(null);
  const [copyYearId, setCopyYearId] = useState('');
  const [copyGradeId, setCopyGradeId] = useState('');
  const [confirmCopy, setConfirmCopy] = useState(false);
  const [copyPreview, setCopyPreview] = useState<CopyCurriculumPreview | null>(null);
  const [pendingSelection, setPendingSelection] = useState<{
    academicYearId: string;
    gradeLevelId: string;
  } | null>(null);

  const curriculumQuery = useGradeCurriculum(academicYearId, gradeLevelId);
  const subjectsQuery = useSubjectList({ limit: 100 });
  const yearsQuery = useAcademicYearList({ limit: 100 });
  const gradesQuery = useGradeLevelList({ limit: 100 });
  const saveMutation = useSaveCurriculum();
  const copyMutation = useCopyCurriculum();
  const copyPreviewMutation = useCopyCurriculumPreview();

  const dirty = !sameDraft(draft, baseline);

  // Sync server curriculum into the draft whenever fresh data arrives and
  // there are no unsaved edits to protect (render-phase state adjustment).
  if (
    academicYearId &&
    gradeLevelId &&
    curriculumQuery.data &&
    curriculumQuery.data !== syncedData &&
    !dirty
  ) {
    setSyncedData(curriculumQuery.data);
    const rows = toDraft(curriculumQuery.data.items);
    setDraft(rows);
    setBaseline(rows);
  }
  const changedCount = useMemo(() => {
    const baseBySubject = new Map(baseline.map((row) => [row.subjectId, row]));
    let count = 0;
    for (const row of draft) {
      const base = baseBySubject.get(row.subjectId);
      if (!base || !sameDraft([row], [base])) count += 1;
    }
    for (const row of baseline) {
      if (!draft.some((d) => d.subjectId === row.subjectId)) count += 1;
    }
    return count;
  }, [draft, baseline]);

  const totalPeriods = draft.reduce((sum, row) => sum + (row.weeklyPeriods || 0), 0);
  const inTotalPeriods = draft
    .filter((row) => row.countsInTotal)
    .reduce((sum, row) => sum + (row.weeklyPeriods || 0), 0);

  // Validation mirrors the backend DTO/service: periods are an integer
  // 0..60; weight/maxScore/passMark are optional (>= 0, empty = null)
  // and passMark may not exceed maxScore when both are set.
  const rowError = (row: DraftRow): string | null => {
    if (
      !Number.isInteger(row.weeklyPeriods) ||
      row.weeklyPeriods < 0 ||
      row.weeklyPeriods > 60
    ) {
      return t('editor.invalidPeriods');
    }
    if (row.weight !== null && (!Number.isFinite(row.weight) || row.weight < 0)) {
      return t('editor.invalidWeight');
    }
    if (row.maxScore !== null && (!Number.isFinite(row.maxScore) || row.maxScore < 0)) {
      return t('editor.invalidMaxScore');
    }
    if (row.passMark !== null && (!Number.isFinite(row.passMark) || row.passMark < 0)) {
      return t('editor.invalidPassMark');
    }
    if (
      row.passMark !== null &&
      row.maxScore !== null &&
      row.passMark > row.maxScore
    ) {
      return t('editor.invalidPassMarkAboveMax');
    }
    return null;
  };
  const hasErrors = draft.some((row) => rowError(row) !== null);

  const allSubjects = subjectsQuery.data?.data ?? [];
  const availableSubjects = allSubjects.filter(
    (subject) => !draft.some((row) => row.subjectId === subject.id),
  );

  const updateRow = (subjectId: string, patch: Partial<DraftRow>) =>
    setDraft((rows) =>
      rows.map((row) => (row.subjectId === subjectId ? { ...row, ...patch } : row)),
    );

  const addSubject = (subjectId: string) => {
    const subject = allSubjects.find((s) => s.id === subjectId);
    if (!subject) return;
    setDraft((rows) => [
      ...rows,
      {
        key: subject.id,
        subjectId: subject.id,
        subjectName: subject.name,
        subjectNameAr: subject.nameAr,
        subjectCode: subject.code,
        weeklyPeriods: 1,
        weight: 1,
        maxScore: 100,
        passMark: 50,
        countsInTotal: true,
        isElective: false,
        displayOrder: rows.length,
      },
    ]);
  };

  const handleSelectionChange = (next: { academicYearId: string; gradeLevelId: string }) => {
    if (dirty && (next.academicYearId !== academicYearId || next.gradeLevelId !== gradeLevelId)) {
      setPendingSelection(next);
      return;
    }
    setSyncedData(null);
    setDraft([]);
    setBaseline([]);
    setAcademicYearId(next.academicYearId);
    setGradeLevelId(next.gradeLevelId);
  };

  const handleSave = async () => {
    if (hasErrors) {
      toast.error(t('editor.fixErrors'));
      return;
    }
    try {
      const saved = await saveMutation.mutateAsync({
        academicYearId,
        gradeLevelId,
        items: draft.map((row, index) => ({
          subjectId: row.subjectId,
          weeklyPeriods: row.weeklyPeriods,
          weight: row.weight,
          maxScore: row.maxScore,
          passMark: row.passMark,
          countsInTotal: row.countsInTotal,
          isElective: row.isElective,
          displayOrder: index,
        })),
      });
      const rows = toDraft(saved.items);
      setDraft(rows);
      setBaseline(rows);
      toast.success(t('editor.saveSuccess'));
    } catch {
      toast.error(t('editor.saveError'));
    }
  };

  const copySourceReady = Boolean(copyYearId && copyGradeId);
  const copySameSource = copyYearId === academicYearId && copyGradeId === gradeLevelId;

  const copyPayload = {
    sourceAcademicYearId: copyYearId,
    sourceGradeLevelId: copyGradeId,
    targetAcademicYearId: academicYearId,
    targetGradeLevelId: gradeLevelId,
  };

  // Copy is preview-then-apply: the preview reports how many subjects
  // would be created vs. overwritten, the confirm applies `overwrite`
  // (target-only subjects are kept by the backend).
  const handleCopyClick = async () => {
    try {
      const preview = await copyPreviewMutation.mutateAsync(copyPayload);
      if (preview.sourceCount === 0) {
        toast.error(t('editor.copyEmptySource'));
        return;
      }
      setCopyPreview(preview);
      setConfirmCopy(true);
    } catch {
      toast.error(t('editor.copyError'));
    }
  };

  const handleCopy = async () => {
    setConfirmCopy(false);
    try {
      const result = await copyMutation.mutateAsync(copyPayload);
      const rows = toDraft(result.curriculum.items);
      setDraft(rows);
      setBaseline(rows);
      toast.success(
        t('editor.copyApplied', {
          created: result.created.length,
          overwritten: result.overwritten.length,
        }),
      );
    } catch {
      toast.error(t('editor.copyError'));
    }
  };

  const isLoading =
    !academicYearId || !gradeLevelId || curriculumQuery.isLoading || subjectsQuery.isLoading;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5">
        <YearGradeSelectors
          academicYearId={academicYearId}
          gradeLevelId={gradeLevelId}
          onChange={handleSelectionChange}
        />

        {/* Copy from another year/grade */}
        <div className="mt-4 flex flex-col gap-3 border-t border-border-light pt-4 lg:flex-row lg:items-end">
          <p className="flex items-center gap-2 text-sm font-semibold text-text-primary lg:pb-3">
            <Copy className="h-4 w-4 text-primary" aria-hidden />
            {t('editor.copyTitle')}
          </p>
          <div className="w-full lg:w-56">
            <Select
              label={t('editor.copyFromYear')}
              options={(yearsQuery.data?.data ?? []).map((y) => ({
                value: y.id,
                label: localizedName(locale, y.name, y.nameAr),
              }))}
              value={copyYearId}
              onChange={setCopyYearId}
              placeholder={t('common.selectYear')}
            />
          </div>
          <div className="w-full lg:w-56">
            <Select
              label={t('editor.copyFromGrade')}
              options={(gradesQuery.data?.data ?? []).map((g) => ({
                value: g.id,
                label: localizedName(locale, g.name, g.nameAr),
              }))}
              value={copyGradeId}
              onChange={setCopyGradeId}
              placeholder={t('common.selectGrade')}
            />
          </div>
          <Button
            variant="outline"
            disabled={
              !copySourceReady ||
              copySameSource ||
              copyMutation.isPending ||
              copyPreviewMutation.isPending
            }
            isLoading={copyMutation.isPending || copyPreviewMutation.isPending}
            onClick={() => void handleCopyClick()}
          >
            {t('editor.copyAction')}
          </Button>
          {copySourceReady && copySameSource ? (
            <p className="text-sm text-warning-600 lg:pb-3">{t('editor.sameSource')}</p>
          ) : null}
        </div>
      </div>

      {/* Summary + save bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-text-primary">
          <span className="text-base font-bold">
            {t('editor.totalPeriods')}: {totalPeriods}
          </span>
          <span className="text-text-muted">
            {t('editor.inTotalPeriods', { count: inTotalPeriods })}
          </span>
          <span className="text-text-muted">
            {t('editor.outOfTotalPeriods', { count: totalPeriods - inTotalPeriods })}
          </span>
          <span className="text-text-muted">
            {t('editor.subjectsCount', { count: draft.length })}
          </span>
          <span className={dirty ? 'font-semibold text-warning-600' : 'text-success-600'}>
            {dirty
              ? t('common.unsavedChanges', { count: changedCount })
              : t('common.allSaved')}
          </span>
        </div>
        <Button
          onClick={() => void handleSave()}
          disabled={!dirty || hasErrors || saveMutation.isPending}
          isLoading={saveMutation.isPending}
          startIcon={<Save className="h-5 w-5" aria-hidden />}
          className="w-full sm:w-auto"
        >
          {saveMutation.isPending ? t('common.saving') : t('common.save')}
        </Button>
      </div>

      {/* Add subject */}
      <div className="flex items-center gap-3">
        <Plus className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <div className="w-full max-w-md">
          <Select
            options={availableSubjects.map((subject) => ({
              value: subject.id,
              label: localizedName(locale, subject.name, subject.nameAr),
            }))}
            value=""
            onChange={addSubject}
            placeholder={
              availableSubjects.length === 0 && allSubjects.length > 0
                ? t('editor.allSubjectsAdded')
                : t('editor.addSubject')
            }
            disabled={availableSubjects.length === 0}
          />
        </div>
      </div>

      {curriculumQuery.isError ? (
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-center">
          <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-error-600" aria-hidden />
          <p className="mb-4 text-sm text-error-700">{t('common.loadError')}</p>
          <Button variant="outline" onClick={() => void curriculumQuery.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-2" aria-label={t('common.loading')}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      ) : draft.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden />
          <h3 className="mb-1 text-base font-bold text-text-primary">
            {t('editor.emptyTitle')}
          </h3>
          <p className="mx-auto max-w-md text-sm text-text-muted">
            {t('editor.emptyDescription')}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-primary shadow-theme-sm">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-border-light bg-surface-tertiary text-start text-text-muted">
                <th className="px-4 py-3 text-start font-semibold">{t('editor.subject')}</th>
                <th className="px-3 py-3 text-center font-semibold">
                  {t('common.weeklyPeriods')}
                </th>
                <th className="px-3 py-3 text-center font-semibold">{t('editor.weight')}</th>
                <th className="px-3 py-3 text-center font-semibold">{t('editor.maxScore')}</th>
                <th className="px-3 py-3 text-center font-semibold">{t('editor.passMark')}</th>
                <th className="px-3 py-3 text-center font-semibold">
                  {t('editor.countsInTotal')}
                </th>
                <th className="px-3 py-3 text-center font-semibold">{t('editor.isElective')}</th>
                <th className="px-3 py-3" aria-label={t('editor.remove')} />
              </tr>
            </thead>
            <tbody>
              {draft.map((row) => {
                const error = rowError(row);
                const subjectLabel =
                  localizedName(locale, row.subjectName, row.subjectNameAr) ||
                  allSubjects.find((s) => s.id === row.subjectId)?.name ||
                  row.subjectId;
                return (
                  <tr key={row.key} className="border-b border-border-light last:border-0">
                    <td className="px-4 py-2 font-semibold text-text-primary">
                      {subjectLabel}
                      {error ? (
                        <span className="block text-xs font-normal text-error-600">{error}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={60}
                        value={Number.isFinite(row.weeklyPeriods) ? row.weeklyPeriods : ''}
                        onChange={(e) =>
                          updateRow(row.subjectId, { weeklyPeriods: e.target.valueAsNumber })
                        }
                        aria-label={`${t('common.weeklyPeriods')} — ${subjectLabel}`}
                        className={`${inputClass} ${
                          error === t('editor.invalidPeriods') ? invalidClass : ''
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.5"
                        value={row.weight !== null && Number.isFinite(row.weight) ? row.weight : ''}
                        onChange={(e) =>
                          updateRow(row.subjectId, {
                            weight: e.target.value === '' ? null : e.target.valueAsNumber,
                          })
                        }
                        aria-label={`${t('editor.weight')} — ${subjectLabel}`}
                        className={`${inputClass} ${
                          error === t('editor.invalidWeight') ? invalidClass : ''
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={
                          row.maxScore !== null && Number.isFinite(row.maxScore)
                            ? row.maxScore
                            : ''
                        }
                        onChange={(e) =>
                          updateRow(row.subjectId, {
                            maxScore: e.target.value === '' ? null : e.target.valueAsNumber,
                          })
                        }
                        aria-label={`${t('editor.maxScore')} — ${subjectLabel}`}
                        className={`${inputClass} ${
                          error === t('editor.invalidMaxScore') ? invalidClass : ''
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={
                          row.passMark !== null && Number.isFinite(row.passMark)
                            ? row.passMark
                            : ''
                        }
                        onChange={(e) =>
                          updateRow(row.subjectId, {
                            passMark: e.target.value === '' ? null : e.target.valueAsNumber,
                          })
                        }
                        aria-label={`${t('editor.passMark')} — ${subjectLabel}`}
                        className={`${inputClass} ${
                          error === t('editor.invalidPassMark') ||
                          error === t('editor.invalidPassMarkAboveMax')
                            ? invalidClass
                            : ''
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.countsInTotal}
                        onChange={(e) =>
                          updateRow(row.subjectId, { countsInTotal: e.target.checked })
                        }
                        aria-label={`${t('editor.countsInTotal')} — ${subjectLabel}`}
                        className="h-5 w-5 cursor-pointer accent-primary"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.isElective}
                        onChange={(e) =>
                          updateRow(row.subjectId, { isElective: e.target.checked })
                        }
                        aria-label={`${t('editor.isElective')} — ${subjectLabel}`}
                        className="h-5 w-5 cursor-pointer accent-primary"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((rows) =>
                            rows.filter((r) => r.subjectId !== row.subjectId),
                          )
                        }
                        aria-label={`${t('editor.remove')} — ${subjectLabel}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-error-600 transition-colors hover:bg-error-50"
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

      <ConfirmModal
        isOpen={confirmCopy}
        onClose={() => setConfirmCopy(false)}
        onConfirm={() => void handleCopy()}
        title={t('editor.copyConfirmTitle')}
        message={t('editor.copyConfirmMessage', {
          sourceCount: copyPreview?.sourceCount ?? 0,
          wouldCreate: copyPreview?.wouldCreate ?? 0,
          conflicts: copyPreview?.conflicts.length ?? 0,
        })}
        confirmText={t('editor.copyAction')}
        variant="warning"
        isLoading={copyMutation.isPending}
      />
      <ConfirmModal
        isOpen={pendingSelection !== null}
        onClose={() => setPendingSelection(null)}
        onConfirm={() => {
          if (!pendingSelection) return;
          setSyncedData(null);
          setDraft([]);
          setBaseline([]);
          setAcademicYearId(pendingSelection.academicYearId);
          setGradeLevelId(pendingSelection.gradeLevelId);
          setPendingSelection(null);
        }}
        title={t('editor.discardConfirmTitle')}
        message={t('editor.discardConfirmMessage')}
        variant="warning"
      />
    </div>
  );
}
