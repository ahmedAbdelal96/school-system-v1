'use client';

/**
 * Teacher grade matrix: students × policy components for one
 * class/subject/term. Context is prefilled from the last class/subject
 * used on this device, else today's lesson. Empty means not entered
 * (visually distinct from a real zero), absence is explicit, the draft
 * autosaves with a visible status, and submitting warns by name about
 * every missing cell before confirming.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
} from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Loader2,
  Search,
  Send,
  UserX,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { assessmentApi } from '@/lib/api/assessment';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { useMyCurrentLesson } from '@/lib/api/hooks/use-timetables';
import type { MatrixEntryPayload, PolicyComponent } from '@/types/assessment';
import {
  cardClass,
  EmptyState,
  ErrorState,
  fmtNumber,
  fmtPercent,
  LoadingSkeleton,
  localizedName,
  statusKind,
  SubjectCombobox,
  useAssessmentErrorMessage,
  useYearTermGrade,
  YearTermGradeSelectors,
} from './shared';

interface Cell {
  /** Raw text so an empty cell stays empty (never a default zero). */
  text: string;
  isAbsent: boolean;
  status?: string;
}

type CellMap = Record<string, Cell>;
const cellKey = (studentId: string, componentId: string) =>
  `${studentId}|${componentId}`;

const componentIdOf = (component: PolicyComponent, index: number) =>
  component.id ?? `component-${index}`;

export default function GradeMatrixEntry() {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const queryClient = useQueryClient();
  const errorMessage = useAssessmentErrorMessage();
  const context = useYearTermGrade(false);

  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [subjectLabel, setSubjectLabel] = useState('');
  const [contextSource, setContextSource] = useState<
    'last-used' | 'today-lesson' | 'manual' | null
  >(null);
  const [search, setSearch] = useState('');
  const [cells, setCells] = useState<CellMap>({});
  const [baseline, setBaseline] = useState<CellMap>({});
  const [syncedKey, setSyncedKey] = useState('');
  const [reloadAfter, setReloadAfter] = useState(0);
  const [saveState, setSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [missingConfirm, setMissingConfirm] = useState<Array<{
    studentName: string;
    componentName: string;
  }> | null>(null);

  const classesQuery = useTeacherClasses();
  const subjectsQuery = useMyTeacherSubjects();
  const lessonQuery = useMyCurrentLesson();
  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const prefilledRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const queuedSaveRef = useRef(false);

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const mySubjects = useMemo(() => subjectsQuery.data ?? [], [subjectsQuery.data]);

  // Prefill class/subject: last used on this device, else today's lesson.
  useEffect(() => {
    if (prefilledRef.current) return;
    if (classesQuery.isLoading || subjectsQuery.isLoading || lessonQuery.isLoading) {
      return;
    }
    prefilledRef.current = true;
    const subjectIds = mySubjects.map(
      (item) => item.subjects?.id || item.subjectId,
    );
    try {
      const raw = window.localStorage.getItem('assessment-matrix-last');
      const last = raw
        ? (JSON.parse(raw) as { classId?: string; subjectId?: string })
        : null;
      if (
        last?.classId &&
        last?.subjectId &&
        classes.some((item) => item.id === last.classId) &&
        subjectIds.includes(last.subjectId)
      ) {
        startTransition(() => {
          setClassId(last.classId as string);
          setSubjectId(last.subjectId as string);
          setContextSource('last-used');
        });
        return;
      }
    } catch {
      // Local remembering is a convenience only.
    }
    const lesson = lessonQuery.data?.lesson;
    if (
      lesson?.classId &&
      lesson?.subjectId &&
      classes.some((item) => item.id === lesson.classId) &&
      subjectIds.includes(lesson.subjectId)
    ) {
      startTransition(() => {
        setClassId(lesson.classId as string);
        setSubjectId(lesson.subjectId as string);
        setContextSource('today-lesson');
      });
    }
  }, [
    classes,
    mySubjects,
    classesQuery.isLoading,
    subjectsQuery.isLoading,
    lessonQuery.isLoading,
    lessonQuery.data,
  ]);

  useEffect(() => {
    if (!classId || !subjectId) return;
    try {
      window.localStorage.setItem(
        'assessment-matrix-last',
        JSON.stringify({ classId, subjectId }),
      );
    } catch {
      // Local remembering is a convenience only.
    }
  }, [classId, subjectId]);

  const matrixContext = {
    classId,
    subjectId,
    academicYearId: context.academicYearId,
    termId: context.termId,
  };
  const contextReady = Boolean(
    classId && subjectId && context.academicYearId && context.termId,
  );
  const matrixKey = ['assessment', 'matrix', matrixContext] as const;
  const matrixQuery = useQuery({
    queryKey: matrixKey,
    queryFn: () => assessmentApi.getMatrix(matrixContext),
    enabled: contextReady,
  });
  const matrix = matrixQuery.data;
  const components = useMemo(() => matrix?.components ?? [], [matrix]);
  const students = useMemo(() => matrix?.students ?? [], [matrix]);

  const syncKey = `${classId}|${subjectId}|${context.academicYearId}|${context.termId}`;
  const dirtyCells = useMemo(() => {
    const dirty: Array<{ studentId: string; componentId: string; cell: Cell }> = [];
    for (const [key, cell] of Object.entries(cells)) {
      const base = baseline[key];
      if (!base || base.text !== cell.text || base.isAbsent !== cell.isAbsent) {
        const [studentId, componentId] = key.split('|');
        dirty.push({ studentId, componentId, cell });
      }
    }
    return dirty;
  }, [cells, baseline]);
  const dirty = dirtyCells.length > 0;

  // Load server grades into the grid when a fresh matrix arrives and there
  // are no unsaved edits to protect.
  const needsSync =
    syncedKey !== syncKey ||
    (reloadAfter > 0 && matrixQuery.dataUpdatedAt > reloadAfter);
  if (matrix && needsSync && !dirty) {
    setSyncedKey(syncKey);
    if (reloadAfter > 0) setReloadAfter(0);
    const next: CellMap = {};
    for (const student of matrix.students) {
      components.forEach((component, index) => {
        next[cellKey(student.id, componentIdOf(component, index))] = {
          text: '',
          isAbsent: false,
        };
      });
    }
    for (const grade of matrix.grades) {
      next[cellKey(grade.studentId, grade.componentId)] = {
        text:
          grade.score === null || grade.score === undefined
            ? ''
            : String(grade.score),
        isAbsent: grade.isAbsent,
        status: grade.status,
      };
    }
    setCells(next);
    setBaseline(next);
    setSaveState('idle');
  }

  const locked = useMemo(
    () =>
      Object.values(cells).some((cell) =>
        ['approved', 'published', 'locked'].includes(statusKind(cell.status)),
      ),
    [cells],
  );

  const cellError = useCallback(
    (cell: Cell, component: PolicyComponent): string | null => {
      if (cell.isAbsent || cell.text.trim() === '') return null;
      const value = Number(cell.text);
      if (!Number.isFinite(value) || value < 0 || value > component.maxScore) {
        return t('matrix.invalidScore', { max: fmtNumber(component.maxScore) });
      }
      return null;
    },
    [t],
  );
  const hasCellErrors = useMemo(
    () =>
      students.some((student) =>
        components.some((component, index) => {
          const cell = cells[cellKey(student.id, componentIdOf(component, index))];
          return cell ? cellError(cell, component) !== null : false;
        }),
      ),
    [students, components, cells, cellError],
  );

  // ------------------------------------------------------------- autosave
  const saveDraft = useCallback(async () => {
    if (!contextReady || hasCellErrors) return;
    if (savingRef.current) {
      queuedSaveRef.current = true;
      return;
    }
    const entries: MatrixEntryPayload[] = dirtyCells.map(
      ({ studentId, componentId, cell }) => ({
        studentId,
        componentId,
        score: cell.isAbsent || cell.text.trim() === '' ? null : Number(cell.text),
        isAbsent: cell.isAbsent,
      }),
    );
    if (entries.length === 0) return;
    savingRef.current = true;
    setSaveState('saving');
    try {
      await assessmentApi.saveMatrix(matrixContext, entries);
      setBaseline((current) => {
        const next = { ...current };
        for (const entry of entries) {
          const key = cellKey(entry.studentId, entry.componentId);
          next[key] = {
            text: entry.score === null ? '' : String(entry.score),
            isAbsent: entry.isAbsent,
            status: next[key]?.status,
          };
        }
        return next;
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    } finally {
      savingRef.current = false;
      if (queuedSaveRef.current) {
        queuedSaveRef.current = false;
        void saveDraft();
      }
    }
    // matrixContext/dirtyCells are read fresh through closure deps below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextReady, hasCellErrors, dirtyCells, classId, subjectId, context.academicYearId, context.termId]);

  useEffect(() => {
    if (!dirty || locked) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => void saveDraft(), 900);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [dirty, locked, saveDraft]);

  const submitMutation = useMutation({
    mutationFn: async (force: boolean) => {
      // Flush the draft first so the server judges the same numbers.
      while (savingRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (dirty) await saveDraft();
      return assessmentApi.submitMatrix(matrixContext, force);
    },
    onSuccess: async (result) => {
      if (!result.submitted && result.missingCount > 0) {
        setMissingConfirm(result.missing);
        return;
      }
      setMissingConfirm(null);
      toast.success(t('matrix.submitSuccess'));
      setReloadAfter(Date.now());
      await queryClient.invalidateQueries({ queryKey: ['assessment', 'matrix'] });
    },
    onError: (error) => toast.error(errorMessage(error) || t('matrix.submitError')),
  });

  const localMissing = useMemo(() => {
    const missing: Array<{ studentName: string; componentName: string }> = [];
    for (const student of students) {
      components.forEach((component, index) => {
        const cell = cells[cellKey(student.id, componentIdOf(component, index))];
        if (!cell || (!cell.isAbsent && cell.text.trim() === '')) {
          missing.push({
            studentName: student.name,
            componentName: localizedName(locale, component.name, component.nameAr),
          });
        }
      });
    }
    return missing;
  }, [students, components, cells, locale]);

  const handleSubmit = () => {
    if (hasCellErrors) {
      toast.error(t('matrix.invalidScore', { max: '' }));
      return;
    }
    if (localMissing.length > 0) {
      setMissingConfirm(localMissing);
      return;
    }
    submitMutation.mutate(false);
  };

  // ------------------------------------------------------------ live stats
  const passPercent = matrix?.policy?.passPercent ?? 50;
  const liveStats = useMemo(
    () =>
      components.map((component, index) => {
        const componentId = componentIdOf(component, index);
        const scores: number[] = [];
        let missing = 0;
        let absent = 0;
        for (const student of students) {
          const cell = cells[cellKey(student.id, componentId)];
          if (!cell || (!cell.isAbsent && cell.text.trim() === '')) {
            missing += 1;
          } else if (cell.isAbsent) {
            absent += 1;
          } else {
            const value = Number(cell.text);
            if (Number.isFinite(value)) scores.push(value);
          }
        }
        const passLine = (component.maxScore * passPercent) / 100;
        const server = matrix?.stats.perComponent.find(
          (stat) => stat.componentId === componentId,
        );
        return {
          component,
          componentId,
          average:
            scores.length > 0
              ? scores.reduce((sum, value) => sum + value, 0) / scores.length
              : (server?.average ?? null),
          highest: scores.length > 0 ? Math.max(...scores) : (server?.highest ?? null),
          lowest: scores.length > 0 ? Math.min(...scores) : (server?.lowest ?? null),
          passRate:
            scores.length > 0
              ? (scores.filter((value) => value >= passLine).length / scores.length) * 100
              : (server?.passRatePercent ?? null),
          missing,
          absent,
        };
      }),
    [components, students, cells, passPercent, matrix],
  );
  const totalCells = students.length * components.length;
  const enteredCells = totalCells - localMissing.length;

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(query) ||
        (student.code ?? '').toLowerCase().includes(query),
    );
  }, [students, search]);

  const updateCell = (studentId: string, componentId: string, patch: Partial<Cell>) =>
    setCells((current) => ({
      ...current,
      [cellKey(studentId, componentId)]: {
        ...(current[cellKey(studentId, componentId)] ?? {
          text: '',
          isAbsent: false,
        }),
        ...patch,
      },
    }));

  const focusCell = (row: number, col: number) => {
    const student = filteredStudents[row];
    const component = components[col];
    if (!student || !component) return;
    const el =
      cellRefs.current[cellKey(student.id, componentIdOf(component, col))];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    row: number,
    col: number,
    studentId: string,
    componentId: string,
  ) => {
    const maxRow = filteredStudents.length - 1;
    const maxCol = components.length - 1;
    if (event.key === 'Enter') {
      event.preventDefault();
      focusCell(event.shiftKey ? Math.max(row - 1, 0) : Math.min(row + 1, maxRow), col);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusCell(Math.min(row + 1, maxRow), col);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusCell(Math.max(row - 1, 0), col);
    } else if (event.key === 'ArrowLeft') {
      // In RTL, left moves to the next component visually.
      event.preventDefault();
      focusCell(row, isAr ? Math.min(col + 1, maxCol) : Math.max(col - 1, 0));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusCell(row, isAr ? Math.max(col - 1, 0) : Math.min(col + 1, maxCol));
    } else if (
      event.key === 'F2' ||
      ((event.key.toLowerCase() === 'a' || event.key === 'غ') &&
        (event.currentTarget.value === '' || event.currentTarget.selectionStart === 0))
    ) {
      event.preventDefault();
      const cell = cells[cellKey(studentId, componentId)];
      updateCell(studentId, componentId, {
        isAbsent: !cell?.isAbsent,
        text: cell?.isAbsent ? cell.text : '',
      });
      focusCell(Math.min(row + 1, maxRow), col);
    }
  };

  const classLabel =
    classes.find((item) => item.id === classId) &&
    localizedName(
      locale,
      classes.find((item) => item.id === classId)?.name,
      classes.find((item) => item.id === classId)?.nameAr,
    );
  const resolvedSubjectLabel =
    subjectLabel ||
    (() => {
      const match = mySubjects.find(
        (item) => (item.subjects?.id || item.subjectId) === subjectId,
      );
      return match
        ? localizedName(locale, match.subjects?.name, match.subjects?.nameAr)
        : '';
    })();

  return (
    <div className="space-y-5">
      <div className={cardClass}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <YearTermGradeSelectors context={context} showGrade={false} />
          <div className="w-full sm:w-64">
            <label className="form-label">{t('common.class')}</label>
            <SearchableCombobox
              value={classId}
              options={classes.map((item) => ({
                value: item.id,
                label: localizedName(locale, item.name, item.nameAr),
              }))}
              placeholder={t('common.selectClass')}
              searchPlaceholder={t('common.searchClass')}
              emptyText={t('common.noClasses')}
              loadingText={t('common.loading')}
              loading={classesQuery.isLoading}
              onChange={(value) => {
                setClassId(value);
                setContextSource('manual');
                setSyncedKey('');
              }}
            />
          </div>
          <SubjectCombobox
            value={subjectId}
            valueLabel={resolvedSubjectLabel || undefined}
            onChange={(value, label) => {
              setSubjectId(value);
              setSubjectLabel(label ?? '');
              setContextSource('manual');
              setSyncedKey('');
            }}
          />
        </div>
      </div>

      {classId && subjectId ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-3 text-warning-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold">
              {t('matrix.contextBanner', {
                className: classLabel ?? '',
                subjectName: resolvedSubjectLabel,
                termName: context.termLabel,
                yearName: context.yearLabel,
              })}
            </p>
            <p className="text-warning-800">
              {contextSource === 'last-used'
                ? t('matrix.contextLastUsed')
                : contextSource === 'today-lesson'
                  ? t('matrix.contextTodayLesson')
                  : t('matrix.contextCheck')}
            </p>
          </div>
        </div>
      ) : null}

      {!contextReady ? (
        <EmptyState
          title={t('matrix.title')}
          description={t('matrix.chooseClassSubject')}
        />
      ) : matrixQuery.isError ? (
        <ErrorState error={matrixQuery.error} onRetry={() => void matrixQuery.refetch()} />
      ) : matrixQuery.isLoading || !matrix ? (
        <LoadingSkeleton />
      ) : components.length === 0 ? (
        <EmptyState
          title={t('matrix.noPolicyTitle')}
          description={t('matrix.noPolicyDescription')}
        />
      ) : students.length === 0 ? (
        <EmptyState title={t('matrix.title')} description={t('matrix.noStudents')} />
      ) : (
        <>
          {/* Live stats + autosave status + submit */}
          <div className={cardClass}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex flex-wrap gap-2">
                {liveStats.map((stat) => (
                  <div
                    key={stat.componentId}
                    className="min-w-36 rounded-xl bg-surface-tertiary px-3 py-2 text-sm"
                  >
                    <p className="font-bold text-text-primary">
                      {localizedName(locale, stat.component.name, stat.component.nameAr)}
                      <span className="ms-1 font-normal text-text-muted">
                        / {fmtNumber(stat.component.maxScore)}
                      </span>
                    </p>
                    <p className="text-text-muted">
                      {t('matrix.statsAverage')}: {fmtNumber(stat.average)} •{' '}
                      {t('matrix.statsHighest')}: {fmtNumber(stat.highest)} •{' '}
                      {t('matrix.statsLowest')}: {fmtNumber(stat.lowest)}
                    </p>
                    <p className="text-text-muted">
                      {t('matrix.statsPassRate')}: {fmtPercent(stat.passRate)} •{' '}
                      {t('matrix.statsMissing')}: {stat.missing} •{' '}
                      {t('matrix.statsAbsent')}: {stat.absent}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <p
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    saveState === 'error'
                      ? 'text-error-600'
                      : saveState === 'saving'
                        ? 'text-warning-600'
                        : 'text-success-600'
                  }`}
                  role="status"
                >
                  {saveState === 'saving' ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : saveState === 'error' ? (
                    <CloudOff className="h-4 w-4" aria-hidden />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                  )}
                  {saveState === 'saving'
                    ? t('matrix.autosaveSaving')
                    : saveState === 'error'
                      ? t('matrix.autosaveError')
                      : saveState === 'saved'
                        ? t('matrix.autosaveSaved')
                        : t('matrix.autosaveIdle')}
                </p>
                <p className="text-sm text-text-muted">
                  {t('matrix.enteredOf', { entered: enteredCells, total: totalCells })}
                </p>
                <div className="flex gap-2">
                  {saveState === 'error' ? (
                    <Button variant="outline" onClick={() => void saveDraft()}>
                      {t('matrix.retrySave')}
                    </Button>
                  ) : null}
                  <Button
                    onClick={handleSubmit}
                    disabled={locked || submitMutation.isPending}
                    isLoading={submitMutation.isPending}
                    startIcon={<Send className="h-4 w-4" aria-hidden />}
                  >
                    {t('matrix.submit')}
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-text-muted">{t('matrix.shortcuts')}</p>
            {locked ? (
              <p className="mt-2 text-sm font-semibold text-warning-700">
                {t('matrix.lockedNotice')}
              </p>
            ) : null}
          </div>

          <div className={cardClass}>
            <div className="relative mb-3 max-w-md">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                aria-hidden
              />
              <input
                className="h-11 w-full rounded-xl border border-border-light bg-surface-primary ps-9 pe-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder={t('matrix.searchStudent')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border-light bg-surface-tertiary text-text-muted">
                    <th className="sticky start-0 z-10 bg-surface-tertiary px-4 py-3 text-start font-semibold">
                      {t('matrix.student')}
                    </th>
                    {components.map((component, index) => (
                      <th
                        key={componentIdOf(component, index)}
                        className="px-3 py-3 text-center font-semibold"
                      >
                        {localizedName(locale, component.name, component.nameAr)}
                        <span className="block text-xs font-normal">
                          / {fmtNumber(component.maxScore)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, row) => (
                    <tr key={student.id} className="border-b border-border-light/60">
                      <td className="sticky start-0 z-10 bg-surface-primary px-4 py-2">
                        <span className="block font-medium text-text-primary">
                          {student.name}
                        </span>
                        {student.code ? (
                          <span className="block text-xs text-text-muted">
                            {t('matrix.code')}: {student.code}
                          </span>
                        ) : null}
                      </td>
                      {components.map((component, col) => {
                        const componentId = componentIdOf(component, col);
                        const key = cellKey(student.id, componentId);
                        const cell = cells[key] ?? { text: '', isAbsent: false };
                        const error = cellError(cell, component);
                        const isEmpty = !cell.isAbsent && cell.text.trim() === '';
                        const isZero = !cell.isAbsent && cell.text.trim() === '0';
                        return (
                          <td key={componentId} className="px-2 py-1.5">
                            <div className="flex items-center gap-1">
                              <input
                                ref={(el) => {
                                  cellRefs.current[key] = el;
                                }}
                                aria-label={`${student.name} — ${localizedName(locale, component.name, component.nameAr)}`}
                                inputMode="decimal"
                                disabled={locked}
                                placeholder={cell.isAbsent ? t('matrix.absent') : '—'}
                                title={
                                  error ??
                                  (isEmpty
                                    ? t('matrix.notEntered')
                                    : cell.isAbsent
                                      ? t('matrix.absent')
                                      : undefined)
                                }
                                className={`h-11 w-20 rounded-xl border px-2 text-center text-sm focus:outline-none focus:ring-2 ${
                                  error
                                    ? 'border-error-500 bg-error-50 text-error-700 focus:ring-error-500/20'
                                    : cell.isAbsent
                                      ? 'border-warning-300 bg-warning-50 font-bold text-warning-800 focus:ring-warning-500/20'
                                      : isEmpty
                                        ? 'border-dashed border-border-strong bg-surface-tertiary/60 text-text-muted focus:ring-primary/20'
                                        : isZero
                                          ? 'border-error-200 bg-error-50/60 font-bold text-error-700 focus:ring-primary/20'
                                          : 'border-border-light bg-surface-primary text-text-primary focus:ring-primary/20'
                                } disabled:cursor-not-allowed disabled:opacity-60`}
                                value={cell.isAbsent ? '' : cell.text}
                                onChange={(event) =>
                                  updateCell(student.id, componentId, {
                                    text: event.target.value.replace(/[^\d.]/g, ''),
                                    isAbsent: false,
                                  })
                                }
                                onKeyDown={(event) =>
                                  handleKeyDown(event, row, col, student.id, componentId)
                                }
                                onFocus={(event) => event.currentTarget.select()}
                              />
                              <button
                                type="button"
                                disabled={locked}
                                aria-label={
                                  cell.isAbsent
                                    ? t('matrix.unmarkAbsent')
                                    : t('matrix.markAbsent')
                                }
                                title={
                                  cell.isAbsent
                                    ? t('matrix.unmarkAbsent')
                                    : t('matrix.markAbsent')
                                }
                                className={`inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                  cell.isAbsent
                                    ? 'bg-warning-500 text-white'
                                    : 'text-text-muted hover:bg-warning-50 hover:text-warning-700'
                                }`}
                                onClick={() =>
                                  updateCell(student.id, componentId, {
                                    isAbsent: !cell.isAbsent,
                                    text: cell.isAbsent ? cell.text : '',
                                  })
                                }
                              >
                                {cell.isAbsent ? (
                                  t('matrix.absentShort')
                                ) : (
                                  <UserX className="h-4 w-4" aria-hidden />
                                )}
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Missing-cells warning before submit, by name */}
      <Modal
        isOpen={missingConfirm !== null}
        onClose={() => setMissingConfirm(null)}
        className="max-w-lg p-6"
      >
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-text-primary">
            <AlertTriangle className="h-5 w-5 text-warning-600" aria-hidden />
            {t('matrix.missingTitle')}
          </h3>
          <p className="mb-3 text-sm text-text-muted">
            {t('matrix.missingMessage', { count: missingConfirm?.length ?? 0 })}
          </p>
          <ul className="mb-5 max-h-64 list-inside list-disc space-y-1 overflow-auto text-sm text-text-primary">
            {(missingConfirm ?? []).slice(0, 30).map((item, index) => (
              <li key={index}>
                {item.studentName} — {item.componentName}
              </li>
            ))}
            {(missingConfirm?.length ?? 0) > 30 ? (
              <li>{t('matrix.missingMore', { count: (missingConfirm?.length ?? 0) - 30 })}</li>
            ) : null}
          </ul>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setMissingConfirm(null)}>
              {t('matrix.backToEntry')}
            </Button>
            <Button
              isLoading={submitMutation.isPending}
              onClick={() => submitMutation.mutate(true)}
            >
              {t('matrix.submitAnyway')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
