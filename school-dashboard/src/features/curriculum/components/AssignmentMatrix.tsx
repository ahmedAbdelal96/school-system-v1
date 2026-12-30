'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { AlertTriangle, BookOpen, CopyCheck, Info, Save, Users } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import {
  useAssignmentMatrix,
  useSaveAssignmentMatrix,
} from '@/lib/api/hooks/use-curriculum';
import type { AssignmentWarning } from '@/types/curriculum';
import YearGradeSelectors, { localizedName } from './YearGradeSelectors';
import CompletenessPanel from './CompletenessPanel';

const cellKey = (classId: string, subjectId: string) => `${classId}:${subjectId}`;

export default function AssignmentMatrix() {
  const t = useTranslations('curriculum');
  const locale = useLocale();
  const [academicYearId, setAcademicYearId] = useState('');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [draft, setDraft] = useState<Map<string, string | null>>(new Map());
  const [baseline, setBaseline] = useState<Map<string, string | null>>(new Map());
  const [syncedData, setSyncedData] = useState<unknown>(null);
  const [confirmWarnings, setConfirmWarnings] = useState(false);
  const [serverWarnings, setServerWarnings] = useState<AssignmentWarning[]>([]);
  const [pendingSelection, setPendingSelection] = useState<{
    academicYearId: string;
    gradeLevelId: string;
  } | null>(null);

  const matrixQuery = useAssignmentMatrix(academicYearId, gradeLevelId);
  const saveMutation = useSaveAssignmentMatrix();
  const matrix = matrixQuery.data;


  const periodsBySubject = useMemo(
    () => new Map((matrix?.subjects ?? []).map((s) => [s.subjectId, s.weeklyPeriods])),
    [matrix],
  );
  // Per-cell periods as the server reports them (assignment value, else
  // curriculum value): a cell whose stored periods differ from the
  // curriculum must move that many periods when its teacher changes.
  const periodsByCell = useMemo(
    () =>
      new Map(
        (matrix?.assignments ?? []).map((a) => [
          cellKey(a.classId, a.subjectId),
          a.weeklyPeriods ?? periodsBySubject.get(a.subjectId) ?? 0,
        ]),
      ),
    [matrix, periodsBySubject],
  );
  const teacherById = useMemo(
    () => new Map((matrix?.teachers ?? []).map((teacher) => [teacher.teacherId, teacher])),
    [matrix],
  );

  const withinGradeLoad = useCallback(
    (cells: Map<string, string | null>) => {
      const load = new Map<string, number>();
      for (const [key, teacherId] of cells) {
        if (!teacherId) continue;
        const subjectId = key.split(':')[1];
        const periods = periodsByCell.get(key) ?? periodsBySubject.get(subjectId) ?? 0;
        load.set(teacherId, (load.get(teacherId) ?? 0) + periods);
      }
      return load;
    },
    [periodsByCell, periodsBySubject],
  );
  const savedLoad = useMemo(() => withinGradeLoad(baseline), [baseline, withinGradeLoad]);
  const draftLoad = useMemo(() => withinGradeLoad(draft), [draft, withinGradeLoad]);

  /** Effective weekly load: server total adjusted by this grade's draft. */
  const effectiveLoad = (teacherId: string): number => {
    const teacher = teacherById.get(teacherId);
    const draftWithin = draftLoad.get(teacherId) ?? 0;
    if (!teacher) return draftWithin;
    return teacher.weeklyLoad - (savedLoad.get(teacherId) ?? 0) + draftWithin;
  };
  // The cap is the school setting, reported by the server in the matrix.
  const maxLoad = matrix?.maxWeeklyPeriods ?? 0;
  const isQualified = (teacherId: string, subjectId: string): boolean =>
    teacherById.get(teacherId)?.qualifiedSubjectIds.includes(subjectId) ?? false;

  const totalCells = (matrix?.classes.length ?? 0) * (matrix?.subjects.length ?? 0);
  const assignedCells = [...draft.values()].filter(Boolean).length;
  const changedCount = [...draft.entries()].filter(
    ([key, teacherId]) => baseline.get(key) !== teacherId,
  ).length;
  const dirty = changedCount > 0;

  // Sync server assignments into the draft whenever fresh data arrives and
  // there are no unsaved edits to protect (render-phase state adjustment).
  if (academicYearId && gradeLevelId && matrix && matrix !== syncedData && !dirty) {
    setSyncedData(matrix);
    const cells = new Map<string, string | null>();
    for (const cls of matrix.classes) {
      for (const subject of matrix.subjects) {
        cells.set(cellKey(cls.id, subject.subjectId), null);
      }
    }
    for (const assignment of matrix.assignments) {
      cells.set(cellKey(assignment.classId, assignment.subjectId), assignment.teacherId);
    }
    setDraft(new Map(cells));
    setBaseline(new Map(cells));
  }

  const warnings = useMemo(() => {
    if (!matrix) return [] as string[];
    const list: string[] = [];
    for (const cls of matrix.classes) {
      for (const subject of matrix.subjects) {
        const teacherId = draft.get(cellKey(cls.id, subject.subjectId));
        if (!teacherId) continue;
        if (!isQualified(teacherId, subject.subjectId)) {
          list.push(
            t('matrix.warningUnqualified', {
              teacher: localizedName(
                locale,
                teacherById.get(teacherId)?.name,
                teacherById.get(teacherId)?.nameAr,
              ),
              subject: localizedName(locale, subject.name, subject.nameAr),
              class: localizedName(locale, cls.name, cls.nameAr),
            }),
          );
        }
      }
    }
    for (const teacher of matrix.teachers) {
      const load = effectiveLoad(teacher.teacherId);
      if (maxLoad > 0 && load > maxLoad) {
        list.push(
          t('matrix.warningOverloaded', {
            teacher: localizedName(locale, teacher.name, teacher.nameAr),
            load,
            max: maxLoad,
          }),
        );
      }
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matrix, draft, locale]);

  const handleSelectionChange = (next: { academicYearId: string; gradeLevelId: string }) => {
    if (dirty && (next.academicYearId !== academicYearId || next.gradeLevelId !== gradeLevelId)) {
      setPendingSelection(next);
      return;
    }
    setSyncedData(null);
    setDraft(new Map());
    setBaseline(new Map());
    setServerWarnings([]);
    setAcademicYearId(next.academicYearId);
    setGradeLevelId(next.gradeLevelId);
  };

  const fillColumn = (subjectId: string) => {
    if (!matrix) return;
    const sourceTeacher = matrix.classes
      .map((cls) => draft.get(cellKey(cls.id, subjectId)))
      .find(Boolean);
    if (!sourceTeacher) return;
    setDraft((cells) => {
      const next = new Map(cells);
      for (const cls of matrix.classes) next.set(cellKey(cls.id, subjectId), sourceTeacher);
      return next;
    });
  };

  const handleSave = async () => {
    if (!matrix) return;
    setConfirmWarnings(false);
    // Only changed cells are sent: the bulk endpoint upserts/removes
    // per cell and preserves stored periods/assistants we do not send.
    const cells: Array<{ classId: string; subjectId: string; teacherId: string | null }> =
      [];
    for (const cls of matrix.classes) {
      for (const subject of matrix.subjects) {
        const key = cellKey(cls.id, subject.subjectId);
        const teacherId = draft.get(key) ?? null;
        if (baseline.get(key) !== teacherId) {
          cells.push({ classId: cls.id, subjectId: subject.subjectId, teacherId });
        }
      }
    }
    if (cells.length === 0) return;
    try {
      const result = await saveMutation.mutateAsync({
        academicYearId,
        gradeLevelId,
        cells,
      });
      toast.success(t('matrix.saveSuccess'));
      // Server warnings are advisory and never block the save; keep
      // them visible until the next save/selection change.
      setServerWarnings(result.warnings);
      if (result.warnings.length > 0) {
        toast.warning(t('matrix.serverWarnings', { count: result.warnings.length }));
      }
      setBaseline(new Map(draft));
      await matrixQuery.refetch();
    } catch {
      toast.error(t('matrix.saveError'));
    }
  };

  /** Localize a server warning by code, resolving names from the matrix. */
  const formatServerWarning = (warning: AssignmentWarning): string => {
    const teacher = warning.teacherId
      ? localizedName(
          locale,
          teacherById.get(warning.teacherId)?.name,
          teacherById.get(warning.teacherId)?.nameAr,
        )
      : '';
    const subject = warning.subjectId
      ? localizedName(
          locale,
          matrix?.subjects.find((s) => s.subjectId === warning.subjectId)?.name,
          matrix?.subjects.find((s) => s.subjectId === warning.subjectId)?.nameAr,
        )
      : '';
    const cls = warning.classId
      ? localizedName(
          locale,
          matrix?.classes.find((c) => c.id === warning.classId)?.name,
          matrix?.classes.find((c) => c.id === warning.classId)?.nameAr,
        )
      : '';
    switch (warning.code) {
      case 'UNQUALIFIED_TEACHER':
        return teacher && subject && cls
          ? t('matrix.warningUnqualified', { teacher, subject, class: cls })
          : (warning.message ?? warning.code);
      case 'TEACHER_OVERLOAD':
        return teacher
          ? t('matrix.warningOverloaded', {
              teacher,
              load: warning.weeklyLoad ?? effectiveLoad(warning.teacherId ?? ''),
              max: warning.maxWeeklyPeriods ?? maxLoad,
            })
          : (warning.message ?? warning.code);
      case 'SUBJECT_NOT_IN_CURRICULUM':
        return cls
          ? t('matrix.warningSubjectNotInCurriculum', { class: cls })
          : (warning.message ?? warning.code);
      case 'MISSING_ASSIGNMENT':
        return subject && cls
          ? t('matrix.warningMissingAssignment', { subject, class: cls })
          : (warning.message ?? warning.code);
      default:
        return warning.message ?? warning.code;
    }
  };

  const teacherOptions = (subjectId: string) => {
    const teachers = [...(matrix?.teachers ?? [])].sort((a, b) => {
      const qualifiedDiff =
        Number(isQualified(b.teacherId, subjectId)) -
        Number(isQualified(a.teacherId, subjectId));
      if (qualifiedDiff !== 0) return qualifiedDiff;
      return effectiveLoad(a.teacherId) - effectiveLoad(b.teacherId);
    });
    return teachers.map((teacher) => {
      const qualified = isQualified(teacher.teacherId, subjectId);
      const name = localizedName(locale, teacher.name, teacher.nameAr);
      return {
        value: teacher.teacherId,
        label: `${name} · ${qualified ? `✓ ${t('matrix.qualified')}` : t('matrix.unqualified')} · ${t('matrix.load', { count: effectiveLoad(teacher.teacherId) })}`,
      };
    });
  };

  const isLoading = !academicYearId || !gradeLevelId || matrixQuery.isLoading;
  const draftLoadByTeacher = useMemo(() => {
    const map = new Map<string, number>();
    for (const teacher of matrix?.teachers ?? []) {
      map.set(teacher.teacherId, effectiveLoad(teacher.teacherId));
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matrix, draft]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5">
        <YearGradeSelectors
          academicYearId={academicYearId}
          gradeLevelId={gradeLevelId}
          onChange={handleSelectionChange}
        />
        {matrix && matrix.extraAssignments.length > 0 ? (
          <p className="mt-3 flex items-start gap-2 text-sm text-warning-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {t('matrix.extraAssignmentsNotice', { count: matrix.extraAssignments.length })}
          </p>
        ) : null}
        {matrix && matrix.assignments.some((a) => a.legacyUndated && a.teacherId) ? (
          <p className="mt-3 flex items-start gap-2 text-sm text-text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            {t('matrix.legacyNotice', {
              count: matrix.assignments.filter((a) => a.legacyUndated && a.teacherId).length,
            })}
          </p>
        ) : null}
        {matrix && matrix.teachers.some((teacher) => teacher.unknownPeriods > 0) ? (
          <p className="mt-3 flex items-start gap-2 text-sm text-text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            {t('matrix.unknownPeriodsNotice', {
              count: matrix.teachers.filter((teacher) => teacher.unknownPeriods > 0).length,
            })}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-text-primary">
          <span className="text-base font-bold">
            {t('matrix.assignedSummary', { assigned: assignedCells, total: totalCells })}
          </span>
          {totalCells - assignedCells > 0 ? (
            <span className="font-semibold text-warning-600">
              {t('matrix.unassignedCount', { count: totalCells - assignedCells })}
            </span>
          ) : null}
          <span className={dirty ? 'font-semibold text-warning-600' : 'text-success-600'}>
            {dirty ? t('common.unsavedChanges', { count: changedCount }) : t('common.allSaved')}
          </span>
        </div>
        <Button
          onClick={() =>
            warnings.length > 0 ? setConfirmWarnings(true) : void handleSave()
          }
          disabled={!dirty || saveMutation.isPending}
          isLoading={saveMutation.isPending}
          startIcon={<Save className="h-5 w-5" aria-hidden />}
          className="w-full sm:w-auto"
        >
          {saveMutation.isPending ? t('common.saving') : t('common.save')}
        </Button>
      </div>

      {warnings.length > 0 ? (
        <div className="rounded-2xl border border-warning-200 bg-warning-50 p-4">
          <p className="flex items-center gap-2 font-bold text-warning-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            {t('matrix.warningsTitle')} ({warnings.length})
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-warning-700">
            {warnings.slice(0, 8).map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {serverWarnings.length > 0 ? (
        <div className="rounded-2xl border border-warning-200 bg-warning-50 p-4">
          <p className="flex items-center gap-2 font-bold text-warning-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            {t('matrix.serverWarningsTitle')} ({serverWarnings.length})
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-warning-700">
            {serverWarnings.slice(0, 8).map((warning, index) => (
              <li key={`${warning.code}-${index}`}>{formatServerWarning(warning)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {matrixQuery.isError ? (
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-center">
          <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-error-600" aria-hidden />
          <p className="mb-4 text-sm text-error-700">{t('common.loadError')}</p>
          <Button variant="outline" onClick={() => void matrixQuery.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : isLoading || !matrix ? (
        <div className="space-y-2" aria-label={t('common.loading')}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      ) : matrix.subjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden />
          <h3 className="mb-1 text-base font-bold text-text-primary">
            {t('matrix.emptyCurriculumTitle')}
          </h3>
          <p className="mx-auto mb-4 max-w-md text-sm text-text-muted">
            {t('matrix.emptyCurriculumDescription')}
          </p>
          <Link href={`/${locale}/admin/academics/curriculum`}>
            <Button>{t('matrix.goToCurriculum')}</Button>
          </Link>
        </div>
      ) : matrix.classes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden />
          <h3 className="mb-1 text-base font-bold text-text-primary">
            {t('matrix.emptyClassesTitle')}
          </h3>
          <p className="mx-auto mb-4 max-w-md text-sm text-text-muted">
            {t('matrix.emptyClassesDescription')}
          </p>
          <Link href={`/${locale}/admin/classes`}>
            <Button>{t('matrix.goToClasses')}</Button>
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-primary shadow-theme-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-light bg-surface-tertiary">
                <th className="sticky start-0 z-10 bg-surface-tertiary px-4 py-3 text-start font-semibold text-text-muted">
                  {t('matrix.class')}
                </th>
                {matrix.subjects.map((subject) => {
                  const hasSource = matrix.classes.some((cls) =>
                    draft.get(cellKey(cls.id, subject.subjectId)),
                  );
                  return (
                    <th
                      key={subject.subjectId}
                      className="min-w-52 px-3 py-3 text-start font-semibold text-text-primary"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>
                          {localizedName(locale, subject.name, subject.nameAr)}
                          <span className="block text-xs font-normal text-text-muted">
                            {subject.weeklyPeriods} {t('common.periodsPerWeek')}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => fillColumn(subject.subjectId)}
                          disabled={!hasSource}
                          title={t('matrix.fillColumn')}
                          aria-label={`${t('matrix.fillColumn')} — ${localizedName(locale, subject.name, subject.nameAr)}`}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-primary transition-colors hover:bg-surface-primary disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <CopyCheck className="h-5 w-5" aria-hidden />
                        </button>
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {matrix.classes.map((cls) => (
                <tr key={cls.id} className="border-b border-border-light last:border-0">
                  <th className="sticky start-0 z-10 bg-surface-primary px-4 py-2 text-start font-bold text-text-primary">
                    {localizedName(locale, cls.name, cls.nameAr)}
                  </th>
                  {matrix.subjects.map((subject) => {
                    const key = cellKey(cls.id, subject.subjectId);
                    const teacherId = draft.get(key) ?? '';
                    const unqualified =
                      teacherId !== '' && !isQualified(teacherId, subject.subjectId);
                    const overloaded =
                      teacherId !== '' && maxLoad > 0 && effectiveLoad(teacherId) > maxLoad;
                    const cellWarning = unqualified
                      ? t('matrix.cellWarningUnqualified')
                      : overloaded
                        ? t('matrix.cellWarningOverloaded')
                        : undefined;
                    return (
                      <td key={subject.subjectId} className="px-3 py-2">
                        <div className="relative">
                          <select
                            value={teacherId}
                            onChange={(e) =>
                              setDraft((cells) => {
                                const next = new Map(cells);
                                next.set(key, e.target.value || null);
                                return next;
                              })
                            }
                            aria-label={`${localizedName(locale, cls.name, cls.nameAr)} — ${localizedName(locale, subject.name, subject.nameAr)}`}
                            title={cellWarning}
                            className={`h-11 w-full appearance-none rounded-xl border bg-surface-primary px-3 pe-9 text-sm focus:outline-none focus:ring-2 ${
                              unqualified || overloaded
                                ? 'border-warning-400 text-warning-700 focus:border-warning-500 focus:ring-warning-500/20'
                                : teacherId
                                  ? 'border-border-light text-text-primary focus:border-primary focus:ring-primary/20'
                                  : 'border-dashed border-border-light text-text-muted focus:border-primary focus:ring-primary/20'
                            }`}
                          >
                            <option value="">{t('matrix.unassigned')}</option>
                            {teacherOptions(subject.subjectId).map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {cellWarning ? (
                            <AlertTriangle
                              className="pointer-events-none absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warning-600"
                              aria-hidden
                            />
                          ) : null}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CompletenessPanel
        academicYearId={academicYearId}
        gradeLevelId={gradeLevelId}
        classes={matrix?.classes ?? []}
        teachers={matrix?.teachers ?? []}
        draftLoadByTeacher={draftLoadByTeacher}
      />

      <ConfirmModal
        isOpen={confirmWarnings}
        onClose={() => setConfirmWarnings(false)}
        onConfirm={() => void handleSave()}
        title={t('matrix.saveWithWarningsTitle')}
        message={t('matrix.saveWithWarningsMessage', { count: warnings.length })}
        confirmText={t('matrix.saveAnyway')}
        variant="warning"
        isLoading={saveMutation.isPending}
      />
      <ConfirmModal
        isOpen={pendingSelection !== null}
        onClose={() => setPendingSelection(null)}
        onConfirm={() => {
          if (!pendingSelection) return;
          setSyncedData(null);
          setDraft(new Map());
          setBaseline(new Map());
          setServerWarnings([]);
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
