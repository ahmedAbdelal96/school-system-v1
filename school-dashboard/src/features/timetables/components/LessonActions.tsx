'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { toast } from 'sonner';
import {
  Pencil,
  Copy,
  Trash2,
  UserRoundSearch,
  Loader2,
  AlertTriangle,
  CalendarDays,
  Check,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import Label from '@/components/form/Label';
import { timetablesApi } from '@/lib/api/timetables';
import {
  useUpdateTimetable,
  useDeleteTimetable,
  useBulkCreateTimetable,
  useSubstituteCandidates,
  useCreateSubstitution,
  useCancelSubstitution,
} from '@/lib/api/hooks/use-timetables';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import type { DatedSubstitution, TimetableEntity } from '@/types/timetable';
import {
  WEEK_DAYS,
  formatLessonTime,
  lessonTimeRange,
  nextOccurrenceInputValue,
  weekdayOfInputValue,
  formatDateLong,
  describeConflicts,
} from '../utils/lesson-actions';

type Mode = 'menu' | 'edit' | 'copy' | 'delete' | 'substitute' | 'cancelSub';

interface LessonActionsProps {
  lesson: TimetableEntity;
  /** Upcoming dated cover for this lesson, if any (badge source). */
  substitution?: DatedSubstitution;
  schoolId?: string;
  onClose: () => void;
}

/**
 * All actions for one timetable cell, from the board itself:
 * edit / copy / delete / absence substitute / cancel substitute.
 * Substitute journey: cell click (1) -> "بديل غياب" (2) -> candidate (3)
 * -> confirm (4). The date defaults to the lesson's next occurrence.
 */
export function LessonActions({ lesson, substitution, schoolId, onClose }: LessonActionsProps) {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const [mode, setMode] = useState<Mode>('menu');
  const [busy, setBusy] = useState(false);
  const [conflictLines, setConflictLines] = useState<string[]>([]);

  const subjectName = lesson.subjectName || t('grid.subject');
  const className = lesson.className || t('grid.class');
  const teacherName = lesson.teacherName || t('grid.teacher');
  const dayLabel = t(`grid.days.${lesson.dayOfWeek}`);
  const timeRange = lessonTimeRange(lesson);

  const updateMutation = useUpdateTimetable();
  const deleteMutation = useDeleteTimetable();
  const bulkMutation = useBulkCreateTimetable();
  const createSubstitution = useCreateSubstitution();
  const cancelSubstitution = useCancelSubstitution();

  // ---- edit state ----
  const [edit, setEdit] = useState({
    subjectId: lesson.subjectId,
    teacherId: lesson.teacherId ?? '',
    dayOfWeek: lesson.dayOfWeek,
    startTime: formatLessonTime(lesson.startTime),
    endTime: formatLessonTime(lesson.endTime),
    periodNumber: lesson.periodNumber ? String(lesson.periodNumber) : '',
    location: lesson.location ?? '',
  });
  const { data: subjectsData } = useSubjectList({ schoolId, limit: 100 } as any);
  const { data: teachersData } = useTeacherList({ schoolId, limit: 100 } as any);
  const { data: classesData } = useClassList({ schoolId, limit: 100 } as any);

  const subjectOptions = useMemo(
    () =>
      (subjectsData?.data ?? []).map((s: any) => ({
        value: s.id,
        label: isRTL && s.nameAr ? s.nameAr : s.name,
      })),
    [subjectsData, isRTL],
  );
  const teacherOptions = useMemo(
    () =>
      (teachersData?.data ?? []).map((teacher: any) => ({
        value: teacher.userId,
        label:
          isRTL && teacher.users?.nameAr
            ? teacher.users.nameAr
            : teacher.users?.fullName || teacher.userId,
      })),
    [teachersData, isRTL],
  );
  const classOptions = useMemo(
    () => [
      { value: lesson.classId, label: t('actions.copySameClass', { className }) },
      ...(classesData?.data ?? [])
        .filter((c: any) => c.id !== lesson.classId)
        .map((c: any) => ({
          value: c.id,
          label: isRTL && c.nameAr ? c.nameAr : c.name,
        })),
    ],
    [classesData, isRTL, lesson.classId, className, t],
  );
  const dayOptions = WEEK_DAYS.map((day) => ({ value: day, label: t(`grid.days.${day}`) }));

  const saveEdit = async () => {
    setBusy(true);
    setConflictLines([]);
    try {
      const check = await timetablesApi.checkConflicts({
        schoolId: lesson.schoolId,
        academicYearId: lesson.academicYearId ?? undefined,
        termId: lesson.termId ?? undefined,
        classId: lesson.classId,
        teacherId: edit.teacherId || undefined,
        location: edit.location || undefined,
        dayOfWeek: edit.dayOfWeek,
        startTime: edit.startTime,
        endTime: edit.endTime,
        excludeId: lesson.id,
      });
      if (check.data.hasConflict) {
        setConflictLines(
          describeConflicts(t, check.data.conflicts, {
            className,
            teacherName,
            location: edit.location,
          }),
        );
        return;
      }
      await updateMutation.mutateAsync({
        id: lesson.id,
        data: {
          subjectId: edit.subjectId,
          teacherId: edit.teacherId || undefined,
          dayOfWeek: edit.dayOfWeek,
          startTime: edit.startTime,
          endTime: edit.endTime,
          periodNumber: edit.periodNumber ? Number(edit.periodNumber) : undefined,
          location: edit.location || undefined,
        },
      });
      onClose();
    } catch (error: any) {
      if (!error?.response) toast.error(t('conflicts.checkFailed'));
      // Mutation hook already toasts server errors for the PATCH itself.
    } finally {
      setBusy(false);
    }
  };

  // ---- copy state ----
  const [copyDays, setCopyDays] = useState<string[]>([]);
  const [copyClassId, setCopyClassId] = useState(lesson.classId);
  const toggleCopyDay = (day: string) =>
    setCopyDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));

  const saveCopy = async () => {
    if (copyDays.length === 0) {
      toast.error(t('actions.copyNoDay'));
      return;
    }
    setBusy(true);
    try {
      const res = await bulkMutation.mutateAsync({
        schoolId: lesson.schoolId,
        academicYearId: lesson.academicYearId ?? undefined,
        entries: copyDays.map((day) => ({
          schoolId: lesson.schoolId,
          academicYearId: lesson.academicYearId ?? undefined,
          termId: lesson.termId ?? undefined,
          classId: copyClassId,
          subjectId: lesson.subjectId,
          teacherId: lesson.teacherId ?? undefined,
          dayOfWeek: day,
          startTime: formatLessonTime(lesson.startTime),
          endTime: formatLessonTime(lesson.endTime),
          periodNumber: lesson.periodNumber ?? undefined,
          location: lesson.location ?? undefined,
        })),
      });
      const { created, total, errors } = res.data;
      if (errors && errors.length > 0 && created > 0) {
        const failedDays = errors
          .map((e) => t(`grid.days.${copyDays[e.index]}`))
          .join(isRTL ? '، ' : ', ');
        toast.warning(
          t('actions.copyPartial', { created, total, details: failedDays }),
        );
      } else if (created > 0) {
        toast.success(t('actions.copySuccess', { count: created }));
      }
      onClose();
    } catch {
      // Bulk hook toasts the error; dialog stays open for correction.
    } finally {
      setBusy(false);
    }
  };

  // ---- substitute state ----
  const [subDate, setSubDate] = useState(() => nextOccurrenceInputValue(lesson.dayOfWeek));
  const [selectedCandidate, setSelectedCandidate] = useState<string>('');
  const [subReason, setSubReason] = useState('');
  const dateWeekday = weekdayOfInputValue(subDate);
  const dateMismatch = !!dateWeekday && dateWeekday !== lesson.dayOfWeek;

  const candidatesQuery = useSubstituteCandidates(
    lesson,
    subDate,
    mode === 'substitute' && !dateMismatch,
  );

  const confirmSubstitute = async () => {
    const candidate = (candidatesQuery.data ?? []).find(
      (c) => c.teacherId === selectedCandidate,
    );
    if (!candidate) return;
    setBusy(true);
    try {
      await createSubstitution.mutateAsync({
        lessonId: lesson.id,
        data: {
          substituteTeacherId: candidate.teacherId,
          date: subDate,
          reason: subReason.trim() || undefined,
        },
      });
      toast.success(
        t('substitute.success', {
          teacher: candidate.teacherName,
          original: teacherName,
          date: formatDateLong(subDate, locale),
        }),
      );
      onClose();
    } catch {
      toast.error(t('substitute.error'));
    } finally {
      setBusy(false);
    }
  };

  const confirmCancelSubstitution = async () => {
    if (!substitution) return;
    setBusy(true);
    try {
      await cancelSubstitution.mutateAsync(substitution);
      toast.success(
        t('substitute.cancelSuccess', { date: formatDateLong(substitution.date, locale) }),
      );
      onClose();
    } catch {
      toast.error(t('substitute.cancelError'));
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border-light bg-surface-primary px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/25';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-surface-primary text-text-primary">
        {mode === 'menu' && (
          <>
            <DialogHeader>
              <DialogTitle>
                {subjectName} — {className}
              </DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('substitute.lessonLine', {
                  className,
                  day: dayLabel,
                  time: timeRange,
                  teacher: teacherName,
                })}
                {lesson.location ? ` • ${lesson.location}` : ''}
              </DialogDescription>
            </DialogHeader>

            {substitution && (
              <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
                <p className="font-semibold">{t('substitute.existingTitle')}</p>
                <p className="mt-1">
                  {t('substitute.existingLine', {
                    teacher: substitution.substituteTeacherName || '—',
                    date: formatDateLong(substitution.date, locale),
                    original: teacherName,
                  })}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => setMode('cancelSub')}
                >
                  {t('substitute.cancelSubstitute')}
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="primary"
                startIcon={<UserRoundSearch className="h-4 w-4" />}
                onClick={() => setMode('substitute')}
              >
                {t('actions.substitute')}
              </Button>
              <Button
                variant="outline"
                startIcon={<Pencil className="h-4 w-4" />}
                onClick={() => setMode('edit')}
              >
                {t('actions.edit')}
              </Button>
              <Button
                variant="outline"
                startIcon={<Copy className="h-4 w-4" />}
                onClick={() => setMode('copy')}
              >
                {t('actions.copy')}
              </Button>
              <Button
                variant="destructive"
                startIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => setMode('delete')}
              >
                {t('actions.delete')}
              </Button>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>
                {t('actions.close')}
              </Button>
            </DialogFooter>
          </>
        )}

        {mode === 'edit' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('actions.editTitle')}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {className} • {dayLabel} • {timeRange}
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t('form.subject')}</Label>
                <Select
                  options={subjectOptions}
                  value={edit.subjectId}
                  onChange={(v) => setEdit({ ...edit, subjectId: v })}
                  placeholder={t('form.placeholders.selectSubject')}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('form.teacher')}</Label>
                <Select
                  options={teacherOptions}
                  value={edit.teacherId}
                  onChange={(v) => setEdit({ ...edit, teacherId: v })}
                  placeholder={t('form.placeholders.selectTeacher')}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('form.dayOfWeek')}</Label>
                <Select
                  options={dayOptions}
                  value={edit.dayOfWeek}
                  onChange={(v) => setEdit({ ...edit, dayOfWeek: v })}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('form.periodNumber')}</Label>
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={edit.periodNumber}
                  onChange={(e) => setEdit({ ...edit, periodNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('form.startTime')}</Label>
                <input
                  type="time"
                  className={inputClass}
                  value={edit.startTime}
                  onChange={(e) => setEdit({ ...edit, startTime: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('form.endTime')}</Label>
                <input
                  type="time"
                  className={inputClass}
                  value={edit.endTime}
                  onChange={(e) => setEdit({ ...edit, endTime: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>{t('form.location')}</Label>
                <input
                  type="text"
                  className={inputClass}
                  value={edit.location}
                  placeholder={t('form.placeholders.enterLocation')}
                  onChange={(e) => setEdit({ ...edit, location: e.target.value })}
                />
              </div>
            </div>
            {conflictLines.length > 0 && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-error-300 bg-error-50 p-3 text-sm text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4" /> {t('conflicts.title')}
                </p>
                <ul className="mt-2 list-disc space-y-1 ps-5">
                  {conflictLines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('menu')} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button onClick={saveEdit} isLoading={busy} disabled={busy}>
                {t('actions.save')}
              </Button>
            </DialogFooter>
          </>
        )}

        {mode === 'copy' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('actions.copyTitle')}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('actions.copyDescription', { subject: subjectName, time: timeRange })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('actions.copyDays')}</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEK_DAYS.map((day) => {
                    const active = copyDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCopyDay(day)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary text-white'
                            : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                        }`}
                      >
                        {t(`grid.days.${day}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <Label>{t('actions.copyClass')}</Label>
                <Select
                  options={classOptions}
                  value={copyClassId}
                  onChange={setCopyClassId}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('menu')} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button onClick={saveCopy} isLoading={busy} disabled={busy}>
                {t('actions.copySubmit')}
              </Button>
            </DialogFooter>
          </>
        )}

        {mode === 'delete' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('actions.deleteTitle')}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('actions.deleteDescription', {
                  subject: subjectName,
                  className,
                  day: dayLabel,
                  time: timeRange,
                })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('menu')} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button
                variant="destructive"
                isLoading={busy}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await deleteMutation.mutateAsync(lesson.id);
                    onClose();
                  } catch {
                    setBusy(false);
                  }
                }}
              >
                {t('actions.deleteConfirm')}
              </Button>
            </DialogFooter>
          </>
        )}

        {mode === 'substitute' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('substitute.title', { subject: subjectName })}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('substitute.lessonLine', {
                  className,
                  day: dayLabel,
                  time: timeRange,
                  teacher: teacherName,
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="substitute-date">{t('substitute.dateLabel')}</Label>
                <input
                  id="substitute-date"
                  type="date"
                  className={inputClass}
                  value={subDate}
                  onChange={(e) => {
                    setSubDate(e.target.value);
                    setSelectedCandidate('');
                  }}
                />
                <p className="flex items-center gap-1 text-xs text-text-secondary">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatDateLong(subDate, locale)} — {t('substitute.dateHint')}
                </p>
                {dateMismatch && dateWeekday && (
                  <p role="alert" className="text-sm font-medium text-error-600">
                    {t('substitute.dateWeekdayMismatch', {
                      actualDay: t(`grid.days.${dateWeekday}`),
                      lessonDay: dayLabel,
                    })}
                  </p>
                )}
              </div>

              {!dateMismatch && (
                <div className="space-y-2">
                  <Label>{t('substitute.candidatesTitle')}</Label>
                  {candidatesQuery.isLoading ? (
                    <p className="flex items-center gap-2 py-4 text-sm text-text-secondary">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('substitute.loadingCandidates')}
                    </p>
                  ) : candidatesQuery.isError ? (
                    <div className="rounded-xl border border-error-300 bg-error-50 p-3 text-sm text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100">
                      <p>{t('substitute.candidatesError')}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => candidatesQuery.refetch()}
                      >
                        {t('actions.retry')}
                      </Button>
                    </div>
                  ) : (candidatesQuery.data ?? []).length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border-light p-4 text-sm text-text-secondary">
                      {t('substitute.noCandidates')}
                    </p>
                  ) : (
                    <ul className="max-h-64 space-y-2 overflow-y-auto">
                      {(candidatesQuery.data ?? []).map((candidate) => {
                        const selected = selectedCandidate === candidate.teacherId;
                        return (
                          <li key={candidate.teacherId}>
                            <button
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setSelectedCandidate(candidate.teacherId)}
                              className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start text-sm transition-colors ${
                                selected
                                  ? 'border-primary bg-primary/10 text-text-primary'
                                  : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                              }`}
                            >
                              <span>
                                <span className="font-semibold">{candidate.teacherName}</span>
                                <span className="block text-xs text-text-secondary">
                                  {[
                                    candidate.subjectMatch
                                      ? t('substitute.subjectMatch')
                                      : null,
                                    candidate.periodsThatDay !== undefined
                                      ? t('substitute.periodsThatDay', {
                                          count: candidate.periodsThatDay,
                                        })
                                      : null,
                                    candidate.weeklyLoad !== undefined
                                      ? t('substitute.weeklyLoad', {
                                          count: candidate.weeklyLoad,
                                        })
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </span>
                              </span>
                              {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="substitute-reason">{t('substitute.reasonLabel')}</Label>
                <input
                  id="substitute-reason"
                  type="text"
                  className={inputClass}
                  value={subReason}
                  placeholder={t('substitute.reasonPlaceholder')}
                  onChange={(e) => setSubReason(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('menu')} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button
                onClick={confirmSubstitute}
                isLoading={busy}
                disabled={busy || !selectedCandidate || dateMismatch}
              >
                {t('substitute.confirm')}
              </Button>
            </DialogFooter>
          </>
        )}

        {mode === 'cancelSub' && substitution && (
          <>
            <DialogHeader>
              <DialogTitle>{t('substitute.cancelTitle')}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('substitute.cancelDescription', {
                  teacher: substitution.substituteTeacherName || '—',
                  date: formatDateLong(substitution.date, locale),
                  original: teacherName,
                })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('menu')} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={confirmCancelSubstitution}
                isLoading={busy}
                disabled={busy}
              >
                {t('substitute.cancelConfirm')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
