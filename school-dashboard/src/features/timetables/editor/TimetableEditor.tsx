'use client';

/**
 * Grid timetable editor (محرر الجدول الشبكي) for one section.
 *
 * Journey with curriculum + teaching assignments ready: pick the
 * section (year/term are prefilled) → click a cell → click a subject
 * (teacher + remaining periods shown, teacher/room conflicts are
 * checked instantly before anything is saved) → save draft →
 * approve → publish. "Generate" fills the draft in one click;
 * copy-day and copy-section cover the sibling-section case.
 *
 * Lifecycle alignment with the backend: the working version is the
 * draft when one exists, otherwise the approved version. An approved
 * version is locked server-side, so saving an edit to it first
 * copies it into a fresh draft (copyFromVersionId) and saves there;
 * approve/publish then act on that copy. Publishing an untouched
 * approved version publishes it directly — what is published is
 * always exactly what was approved, with no extra clicks.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Copy,
  History,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { timetableEditorApi } from '@/lib/api/timetable-editor';
import {
  timetableEditorKeys,
  useDayStructures,
  useTimetableEditor,
  useTimetableVersions,
} from '@/lib/api/hooks/use-timetable-editor';
import { useClassList } from '@/lib/api/hooks/use-classes';
import {
  WEEK_DAYS,
  type DayOfWeekName,
  type EditorAssignment,
  type EditorEntry,
  type OccupiedSlot,
  type TimetableVersion,
} from '@/types/timetable-editor';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  PickerCombobox,
  ScheduleGrid,
  YearTermSectionSelectors,
  entryKey,
  localizedName,
  serverMessage,
  type ScheduleSelection,
} from './shared';

const toMinutes = (hhmm?: string) => {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};

type ViewMode = 'draft' | 'published' | 'version';

export default function TimetableEditor() {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [selection, setSelection] = useState<ScheduleSelection>({
    academicYearId: '',
    termId: '',
    sectionId: '',
  });
  const [viewMode, setViewMode] = useState<ViewMode>('draft');
  const [historical, setHistorical] = useState<TimetableVersion | null>(null);
  const [entries, setEntries] = useState<Map<string, EditorEntry>>(new Map());
  const [baseline, setBaseline] = useState('');
  const [syncedKey, setSyncedKey] = useState('');
  const [picker, setPicker] = useState<{
    day: DayOfWeekName;
    periodOrder: number;
  } | null>(null);
  const [pickerRoomId, setPickerRoomId] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [stampAssignmentId, setStampAssignmentId] = useState('');
  const [conflictMessage, setConflictMessage] = useState('');
  const [copyDayFrom, setCopyDayFrom] = useState<DayOfWeekName | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [showCopySection, setShowCopySection] = useState(false);
  const [sourceSectionId, setSourceSectionId] = useState('');
  const [draftStructureId, setDraftStructureId] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    'generate' | 'publish' | null
  >(null);
  const [busy, setBusy] = useState(false);

  const query = {
    sectionId: selection.sectionId,
    academicYearId: selection.academicYearId,
    termId: selection.termId || undefined,
  };
  const editorQuery = useTimetableEditor(query);
  const structuresQuery = useDayStructures();
  const versionsQuery = useTimetableVersions(query, showVersions);
  const classesQuery = useClassList({ limit: 100 } as never);

  const data = editorQuery.data;
  // Working version: the editable draft, or the locked approved
  // version when no draft exists (edits to it are copied into a new
  // draft on save — see ensureEditableDraft).
  const draft = data?.draft ?? data?.approved ?? null;
  const published = data?.published ?? null;
  const dayStructure =
    data?.dayStructure ??
    (structuresQuery.data ?? []).find(
      (s) => s.id === (draft?.dayStructureId ?? published?.dayStructureId),
    ) ??
    null;

  const signature = (map: Map<string, EditorEntry>) =>
    [...map.values()]
      .map(
        (e) =>
          `${e.dayOfWeek}:${e.periodOrder}:${e.teachingAssignmentId}:${e.roomId ?? ''}`,
      )
      .sort()
      .join('|');
  const dirty = signature(entries) !== baseline;

  // Sync the editable grid from the server draft whenever fresh data
  // arrives for a new selection/version and there are no unsaved
  // edits to protect (render-phase adjustment, as in the matrix).
  const syncKey = data
    ? `${selection.sectionId}:${selection.academicYearId}:${selection.termId}:${draft?.id ?? ''}:${draft?.updatedAt ?? ''}:${published?.id ?? ''}`
    : '';
  if (data && syncKey !== syncedKey && !dirty) {
    setSyncedKey(syncKey);
    const source = draft?.entries ?? published?.entries ?? [];
    const map = new Map<string, EditorEntry>();
    for (const entry of source)
      map.set(entryKey(entry.dayOfWeek, entry.periodOrder), entry);
    setEntries(map);
    setBaseline(signature(map));
    setViewMode(draft ? 'draft' : 'published');
    setHistorical(null);
    setPicker(null);
    setCopyDayFrom(null);
  }

  const assignmentById = useMemo(
    () => new Map((data?.assignments ?? []).map((a) => [a.id, a])),
    [data],
  );

  /** Live completeness from the grid itself (missing / extra). */
  const completeness = useMemo(() => {
    const placed = new Map<string, number>();
    for (const entry of entries.values())
      placed.set(
        entry.teachingAssignmentId,
        (placed.get(entry.teachingAssignmentId) ?? 0) + 1,
      );
    return (data?.assignments ?? []).map((assignment) => {
      const serverRow = (data?.completeness ?? []).find(
        (row) =>
          row.teachingAssignmentId === assignment.id ||
          (assignment.subjectId && row.subjectId === assignment.subjectId),
      );
      const required =
        assignment.requiredPeriods ?? serverRow?.requiredPeriods ?? null;
      const scheduled = placed.get(assignment.id) ?? 0;
      return {
        assignment,
        required,
        scheduled,
        missing: required === null ? 0 : Math.max(0, required - scheduled),
        extra: required === null ? 0 : Math.max(0, scheduled - required),
        unknownRequired: required === null,
      };
    });
  }, [data, entries]);

  const totals = completeness.reduce(
    (acc, row) => ({
      required: acc.required + (row.required ?? 0),
      scheduled: acc.scheduled + row.scheduled,
      missing: acc.missing + row.missing,
      extra: acc.extra + row.extra,
      unknownRequired:
        acc.unknownRequired + (row.unknownRequired ? 1 : 0),
    }),
    { required: 0, scheduled: 0, missing: 0, extra: 0, unknownRequired: 0 },
  );
  const unassignedSubjects = data?.unassignedSubjects ?? [];
  const unassignedPeriods = unassignedSubjects.reduce(
    (sum, subject) => sum + (subject.requiredPeriods ?? 0),
    0,
  );

  /**
   * Live teacher load: server-computed elsewhere count + what is
   * placed on this grid right now (unsaved edits included).
   */
  const teacherLoads = useMemo(() => {
    const placedByTeacher = new Map<string, number>();
    for (const entry of entries.values()) {
      const teacherId = assignmentById.get(entry.teachingAssignmentId)?.teacherId;
      if (teacherId)
        placedByTeacher.set(teacherId, (placedByTeacher.get(teacherId) ?? 0) + 1);
    }
    return (data?.teacherLoads ?? []).map((load) => {
      const here = placedByTeacher.get(load.teacherId) ?? 0;
      const weeklyLoad = here + load.scheduledElsewhere;
      return {
        ...load,
        scheduledInThisSection: here,
        weeklyLoad,
        overLimit: weeklyLoad > load.maxWeeklyPeriods,
      };
    });
  }, [data, entries, assignmentById]);

  const periodTimes = (periodOrder: number) =>
    dayStructure?.periods.find((p) => p.order === periodOrder);

  /**
   * Instant conflict check, before saving: is this teacher (or room)
   * already teaching another section in this slot? Dated
   * substitutions are warnings on the backend, not hard blocks, so
   * they never block placement here either — the server warning is
   * shown after saving.
   */
  const findConflict = (
    assignment: EditorAssignment,
    day: DayOfWeekName,
    periodOrder: number,
    roomId?: string,
  ): { slot: OccupiedSlot; kind: 'teacher' | 'room' } | null => {
    const period = periodTimes(periodOrder);
    const start = toMinutes(period?.startTime);
    const end = toMinutes(period?.endTime);
    for (const slot of data?.occupiedSlots ?? []) {
      if (slot.dayOfWeek !== day) continue;
      if (slot.source === 'substitution') continue;
      const sameSlot =
        slot.periodOrder !== undefined
          ? slot.periodOrder === periodOrder
          : start !== null &&
            end !== null &&
            toMinutes(slot.startTime) !== null &&
            (toMinutes(slot.startTime) as number) < end &&
            start < (toMinutes(slot.endTime) as number);
      if (!sameSlot) continue;
      if (assignment.teacherId && slot.teacherId === assignment.teacherId)
        return { slot, kind: 'teacher' };
      if (roomId && slot.roomId && slot.roomId === roomId)
        return { slot, kind: 'room' };
    }
    return null;
  };

  const conflictText = (
    assignment: EditorAssignment,
    conflict: { slot: OccupiedSlot; kind: 'teacher' | 'room' },
    day: DayOfWeekName,
    periodOrder: number,
  ) =>
    conflict.kind === 'room'
      ? t('editor.conflictRoom', {
          room: conflict.slot.roomName ?? '',
          section: conflict.slot.sectionName ?? t('editor.anotherSection'),
          day: t(`grid.days.${day}`),
          period: periodOrder,
        })
      : t('editor.conflictTeacher', {
          teacher: assignment.teacherName ?? '',
          section: conflict.slot.sectionName ?? t('editor.anotherSection'),
          day: t(`grid.days.${day}`),
          period: periodOrder,
        });

  const placeAt = (
    assignment: EditorAssignment,
    day: DayOfWeekName,
    periodOrder: number,
    roomId?: string,
  ): boolean => {
    const conflict = findConflict(assignment, day, periodOrder, roomId);
    if (conflict) {
      const message = conflictText(assignment, conflict, day, periodOrder);
      setConflictMessage(message);
      toast.error(message);
      return false;
    }
    const room = (data?.rooms ?? []).find((r) => r.id === roomId);
    setEntries((prev) => {
      const next = new Map(prev);
      next.set(entryKey(day, periodOrder), {
        dayOfWeek: day,
        periodOrder,
        teachingAssignmentId: assignment.id,
        roomId: roomId || null,
        roomName: room ? localizedName(locale, room.name, room.nameAr) : null,
      });
      return next;
    });
    setConflictMessage('');
    return true;
  };

  const place = (assignment: EditorAssignment) => {
    if (!picker) return;
    if (placeAt(assignment, picker.day, picker.periodOrder, pickerRoomId || undefined))
      setPicker(null);
  };

  const clearCell = () => {
    if (!picker) return;
    setEntries((prev) => {
      const next = new Map(prev);
      next.delete(entryKey(picker.day, picker.periodOrder));
      return next;
    });
    setPicker(null);
  };

  const copyDay = (targetDay: DayOfWeekName) => {
    if (!copyDayFrom || copyDayFrom === targetDay) return;
    let placedCount = 0;
    let skipped = 0;
    setEntries((prev) => {
      const next = new Map(prev);
      for (const key of [...next.keys()])
        if (key.startsWith(`${targetDay}:`)) next.delete(key);
      for (const entry of prev.values()) {
        if (entry.dayOfWeek !== copyDayFrom) continue;
        const assignment = assignmentById.get(entry.teachingAssignmentId);
        if (
          assignment &&
          findConflict(
            assignment,
            targetDay,
            entry.periodOrder,
            entry.roomId ?? undefined,
          )
        ) {
          skipped += 1;
          continue;
        }
        next.set(entryKey(targetDay, entry.periodOrder), {
          ...entry,
          dayOfWeek: targetDay,
        });
        placedCount += 1;
      }
      return next;
    });
    setCopyDayFrom(null);
    toast.success(
      skipped > 0
        ? t('editor.copyDayPartial', { placed: placedCount, skipped })
        : t('editor.copyDayDone', { count: placedCount }),
    );
  };

  const copySection = async () => {
    if (!sourceSectionId) return;
    setBusy(true);
    try {
      const source = await timetableEditorApi.getEditor({
        sectionId: sourceSectionId,
        academicYearId: selection.academicYearId,
        termId: selection.termId || undefined,
      });
      const sourceEntries =
        source.draft?.entries ??
        source.approved?.entries ??
        source.published?.entries ??
        [];
      const sourceAssignmentById = new Map(
        source.assignments.map((a) => [a.id, a]),
      );
      const targetBySubject = new Map(
        (data?.assignments ?? [])
          .filter((a) => a.subjectId)
          .map((a) => [a.subjectId as string, a]),
      );
      const next = new Map<string, EditorEntry>();
      let unmatched = 0;
      let skipped = 0;
      for (const entry of sourceEntries) {
        const subjectId = sourceAssignmentById.get(
          entry.teachingAssignmentId,
        )?.subjectId;
        const target = subjectId ? targetBySubject.get(subjectId) : undefined;
        if (!target) {
          unmatched += 1;
          continue;
        }
        if (findConflict(target, entry.dayOfWeek, entry.periodOrder)) {
          skipped += 1;
          continue;
        }
        next.set(entryKey(entry.dayOfWeek, entry.periodOrder), {
          dayOfWeek: entry.dayOfWeek,
          periodOrder: entry.periodOrder,
          teachingAssignmentId: target.id,
          roomId: entry.roomId ?? null,
          roomName: entry.roomName ?? null,
        });
      }
      setEntries(next);
      setShowCopySection(false);
      toast.success(
        t('editor.copySectionDone', {
          placed: next.size,
          skipped,
          unmatched,
        }),
      );
    } catch (error) {
      toast.error(serverMessage(error) ?? t('editor.copySectionError'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: timetableEditorKeys.editor(query),
    });
    await queryClient.invalidateQueries({
      queryKey: timetableEditorKeys.versions(query),
    });
    setSyncedKey('');
  };

  /** Surface backend notices (substitution warnings, skips, …). */
  const showNotices = (version: TimetableVersion | null) => {
    if (!version) return;
    for (const warning of version.warnings ?? [])
      toast.warning(warning.message);
    for (const conflict of version.conflicts ?? [])
      toast.warning(conflict.message);
    if ((version.skippedEntries ?? []).length > 0) {
      toast.warning(
        t('editor.skippedEntries', {
          count: version.skippedEntries?.length ?? 0,
          reason: version.skippedEntries?.[0]?.reason ?? '',
        }),
      );
    }
    if ((version.unscheduled ?? []).length > 0) {
      toast.warning(
        t('editor.unscheduledEntries', {
          count: version.unscheduled?.length ?? 0,
          reason: version.unscheduled?.[0]?.reason ?? '',
        }),
      );
    }
  };

  const saveEntries = async (versionId: string) => {
    const saved = await timetableEditorApi.saveEntries(
      versionId,
      [...entries.values()].map((entry) => ({
        dayOfWeek: entry.dayOfWeek,
        periodOrder: entry.periodOrder,
        teachingAssignmentId: entry.teachingAssignmentId,
        roomId: entry.roomId ?? undefined,
      })),
    );
    setBaseline(signature(entries));
    showNotices(saved);
  };

  /**
   * The version edits may be written to. A draft is edited in place;
   * an approved version is locked, so the first save copies it into
   * a fresh draft (same grid, remapped by the backend) and edits go
   * there — the approved version itself is never mutated, and
   * approving the copy archives the stale approval server-side.
   */
  const ensureEditableDraft = async (): Promise<string> => {
    if (!draft) throw new Error('no working version');
    if (draft.status === 'draft') return draft.id;
    const copied = await timetableEditorApi.createDraft({
      ...query,
      dayStructureId: draft.dayStructureId ?? dayStructure?.id ?? '',
      copyFromVersionId: draft.id,
    });
    if (!copied) throw new Error('draft copy failed');
    showNotices(copied);
    return copied.id;
  };

  const runAction = async (action: 'save' | 'generate' | 'approve' | 'publish') => {
    if (!draft) return;
    setBusy(true);
    try {
      if (action === 'save') {
        const versionId = await ensureEditableDraft();
        await saveEntries(versionId);
        toast.success(t('editor.draftSaved'));
        if (versionId !== draft.id) await refresh();
      } else if (action === 'generate') {
        const versionId = await ensureEditableDraft();
        if (dirty) await saveEntries(versionId);
        const generated = await timetableEditorApi.generate(versionId);
        toast.success(
          generated?.generatedEntries
            ? t('editor.generatedCount', { count: generated.generatedEntries })
            : t('editor.generated'),
        );
        showNotices(generated);
        setBaseline('');
        await refresh();
      } else if (action === 'approve') {
        const versionId = await ensureEditableDraft();
        if (dirty) await saveEntries(versionId);
        const approved = await timetableEditorApi.approve(versionId);
        toast.success(t('editor.approved'));
        showNotices(approved);
        await refresh();
      } else if (!dirty && draft.status === 'approved') {
        // Publish exactly the approved grid, untouched.
        const publishedVersion = await timetableEditorApi.publish(draft.id);
        toast.success(t('editor.published'));
        showNotices(publishedVersion);
        await refresh();
      } else {
        const versionId = await ensureEditableDraft();
        if (dirty) await saveEntries(versionId);
        // Re-approve the edited copy, so what is published is
        // exactly what was approved.
        await timetableEditorApi.approve(versionId);
        const publishedVersion = await timetableEditorApi.publish(versionId);
        toast.success(t('editor.published'));
        showNotices(publishedVersion);
        await refresh();
      }
    } catch (error) {
      toast.error(serverMessage(error) ?? t('editor.actionError'));
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  const startDraft = async () => {
    const structureId =
      draftStructureId ||
      dayStructure?.id ||
      published?.dayStructureId ||
      structuresQuery.data?.[0]?.id ||
      '';
    if (!structureId) return;
    setBusy(true);
    try {
      const created = await timetableEditorApi.createDraft({
        ...query,
        dayStructureId: structureId,
      });
      toast.success(t('editor.draftStarted'));
      showNotices(created);
      await refresh();
    } catch (error) {
      toast.error(serverMessage(error) ?? t('editor.actionError'));
    } finally {
      setBusy(false);
    }
  };

  const guardSelection = () =>
    !dirty || window.confirm(t('editor.discardConfirm'));

  const readOnly = viewMode !== 'draft' || !draft;
  const shownEntries =
    viewMode === 'version' && historical
      ? historical.entries
      : viewMode === 'published'
        ? (published?.entries ?? [])
        : [...entries.values()];

  const cellContent = (entry?: EditorEntry) => {
    if (!entry) return null;
    const assignment = assignmentById.get(entry.teachingAssignmentId);
    const subject =
      localizedName(
        locale,
        assignment?.subjectName ?? entry.subjectName,
        assignment?.subjectNameAr ?? entry.subjectNameAr,
      ) || t('editor.unknownSubject');
    const teacher = assignment?.teacherName ?? entry.teacherName;
    return (
      <>
        <span className="block font-bold text-text-primary">{subject}</span>
        {teacher ? (
          <span className="block text-xs text-text-secondary">{teacher}</span>
        ) : null}
        {entry.roomName ? (
          <span className="block text-xs text-text-muted">{entry.roomName}</span>
        ) : null}
      </>
    );
  };

  const structures = structuresQuery.data ?? [];
  const gridStructure =
    viewMode === 'version' && historical
      ? (structures.find((s) => s.id === historical.dayStructureId) ??
        dayStructure)
      : viewMode === 'published' && published
        ? (structures.find((s) => s.id === published.dayStructureId) ??
          dayStructure)
        : dayStructure;
  const otherSections = (classesQuery.data?.data ?? []).filter(
    (cls) => cls.id !== selection.sectionId,
  );

  return (
    <div className="space-y-4">
      <YearTermSectionSelectors
        selection={selection}
        onChange={(next) => {
          setSelection(next);
          setSyncedKey('');
          setEntries(new Map());
          setBaseline('');
        }}
        onBeforeChange={guardSelection}
      />

      {!selection.sectionId ? (
        <EmptyPanel
          title={t('editor.pickSectionTitle')}
          description={t('editor.pickSectionDescription')}
        />
      ) : editorQuery.isLoading ? (
        <LoadingPanel label={t('editor.loading')} />
      ) : editorQuery.isError ? (
        <ErrorPanel
          title={t('editor.loadError')}
          retryLabel={t('actions.retry')}
          onRetry={() => editorQuery.refetch()}
        />
      ) : !draft && !published ? (
        structures.length === 0 && !structuresQuery.isLoading ? (
          <EmptyPanel
            title={t('editor.noStructureTitle')}
            description={t('editor.noStructureDescription')}
          >
            <Link href={`/${locale}/admin/timetables/day-structures`}>
              <Button>{t('editor.goDayStructures')}</Button>
            </Link>
          </EmptyPanel>
        ) : (
          <EmptyPanel
            title={t('editor.noDraftTitle')}
            description={t('editor.noDraftDescription')}
          >
            <div className="flex flex-wrap items-end justify-center gap-3">
              <div className="w-64 text-start">
                <PickerCombobox
                  label={t('editor.dayStructure')}
                  value={draftStructureId || dayStructure?.id || structures[0]?.id || ''}
                  options={structures.map((structure) => ({
                    value: structure.id,
                    label: localizedName(locale, structure.name, structure.nameAr),
                  }))}
                  placeholder={t('editor.dayStructure')}
                  onChange={setDraftStructureId}
                />
              </div>
              <Button onClick={startDraft} disabled={busy} isLoading={busy}>
                <Plus className="h-4 w-4" />
                {t('editor.startDraft')}
              </Button>
            </div>
            {(data?.assignments ?? []).length === 0 ? (
              <p className="max-w-md text-sm text-warning-600">
                {t('editor.noAssignments')}{' '}
                <Link
                  className="font-semibold underline"
                  href={`/${locale}/admin/academics/teaching-assignments`}
                >
                  {t('editor.goAssignments')}
                </Link>
              </p>
            ) : null}
          </EmptyPanel>
        )
      ) : (
        <>
          {/* Toolbar: version tabs + actions */}
          <div className="flex flex-wrap items-center gap-2">
            {draft ? (
              <Button
                variant={viewMode === 'draft' ? 'primary' : 'outline'}
                onClick={() => setViewMode('draft')}
              >
                {draft.status === 'approved'
                  ? t('editor.approvedDraft')
                  : t('editor.draft')}
                {dirty ? ` • ${t('editor.unsaved')}` : ''}
              </Button>
            ) : null}
            {published ? (
              <Button
                variant={viewMode === 'published' ? 'primary' : 'outline'}
                onClick={() => setViewMode('published')}
              >
                {t('editor.publishedVersion')}
              </Button>
            ) : null}
            {viewMode === 'version' && historical ? (
              <Button variant="outline" onClick={() => setViewMode(draft ? 'draft' : 'published')}>
                <X className="h-4 w-4" />
                {t('editor.backToCurrent')}
              </Button>
            ) : null}

            <div className="ms-auto flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setShowVersions((v) => !v)}>
                <History className="h-4 w-4" />
                {t('editor.versionHistory')}
              </Button>
              {draft && viewMode === 'draft' ? (
                <>
                  <Button variant="outline" onClick={() => setShowCopySection(true)}>
                    <Copy className="h-4 w-4" />
                    {t('editor.copySection')}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      entries.size > 0
                        ? setConfirmAction('generate')
                        : runAction('generate')
                    }
                  >
                    <Sparkles className="h-4 w-4" />
                    {t('editor.generate')}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !dirty}
                    onClick={() => runAction('save')}
                  >
                    <Save className="h-4 w-4" />
                    {t('editor.saveDraft')}
                  </Button>
                  {draft.status !== 'approved' || dirty ? (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => runAction('approve')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {t('editor.approve')}
                    </Button>
                  ) : null}
                  <Button
                    disabled={busy}
                    isLoading={busy}
                    onClick={() => setConfirmAction('publish')}
                  >
                    <Send className="h-4 w-4" />
                    {t('editor.publish')}
                  </Button>
                </>
              ) : null}
              {!draft && published ? (
                <Button onClick={startDraft} disabled={busy} isLoading={busy}>
                  <Plus className="h-4 w-4" />
                  {t('editor.startNewDraft')}
                </Button>
              ) : null}
            </div>
          </div>

          {viewMode === 'published' ? (
            <p className="rounded-xl border border-border-light bg-surface-secondary px-4 py-2 text-sm text-text-secondary">
              {t('editor.publishedReadOnly')}
            </p>
          ) : null}
          {viewMode === 'draft' && draft?.status === 'approved' ? (
            <p className="rounded-xl border border-border-light bg-surface-secondary px-4 py-2 text-sm text-text-secondary">
              {t('editor.approvedLockedHint')}
            </p>
          ) : null}
          {viewMode === 'version' && historical ? (
            <p className="rounded-xl border border-border-light bg-surface-secondary px-4 py-2 text-sm text-text-secondary">
              {t('editor.viewingVersion', {
                version: historical.versionNumber ?? '',
                status: t(`editor.status.${historical.status}`, {
                  defaultValue: historical.status,
                }),
              })}
            </p>
          ) : null}

          {/* Completeness bar — always visible while editing */}
          {viewMode === 'draft' &&
          (completeness.length > 0 || unassignedSubjects.length > 0) ? (
            <div className="sticky top-0 z-20 rounded-2xl border border-border-light bg-white/95 p-3 shadow-sm backdrop-blur dark:bg-gray-900/95">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-text-primary">
                  {t('editor.completeness', {
                    scheduled: totals.scheduled,
                    required: totals.required,
                  })}
                </span>
                {totals.missing > 0 ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    {t('editor.missingTotal', { count: totals.missing })}
                  </span>
                ) : null}
                {totals.extra > 0 ? (
                  <span className="rounded-full bg-error-100 px-2.5 py-1 text-xs font-semibold text-error-800 dark:bg-error-950 dark:text-error-200">
                    {t('editor.extraTotal', { count: totals.extra })}
                  </span>
                ) : null}
                {unassignedSubjects.length > 0 ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    {t('editor.unassignedTitle')}: {unassignedPeriods}
                  </span>
                ) : null}
                {totals.missing === 0 &&
                totals.extra === 0 &&
                totals.required > 0 &&
                totals.unknownRequired === 0 &&
                unassignedSubjects.length === 0 ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    {t('editor.complete')}
                  </span>
                ) : null}
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-surface-secondary"
                role="progressbar"
                aria-valuenow={totals.scheduled}
                aria-valuemax={totals.required}
              >
                <div
                  className={`h-full rounded-full ${totals.extra > 0 ? 'bg-error-500' : 'bg-primary'}`}
                  style={{
                    width: `${totals.required ? Math.min(100, (totals.scheduled / totals.required) * 100) : 0}%`,
                  }}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {completeness.map(
                  ({ assignment, required, scheduled, missing, extra, unknownRequired }) => (
                  <button
                    type="button"
                    key={assignment.id}
                    aria-pressed={stampAssignmentId === assignment.id}
                    title={t('editor.stampHint', {
                      subject: localizedName(locale, assignment.subjectName, assignment.subjectNameAr),
                    })}
                    onClick={() =>
                      setStampAssignmentId((current) =>
                        current === assignment.id ? '' : assignment.id,
                      )
                    }
                    className={`min-h-8 rounded-full px-2.5 py-1 text-xs font-medium ring-offset-1 ${
                      stampAssignmentId === assignment.id ? 'ring-2 ring-primary' : ''
                    } ${
                      extra > 0
                        ? 'bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-200'
                        : missing > 0
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'
                    }`}
                  >
                    {localizedName(locale, assignment.subjectName, assignment.subjectNameAr)}{' '}
                    {unknownRequired
                      ? `${scheduled} • ${t('editor.unknownRequired')}`
                      : `${scheduled}/${required}`}
                    {missing > 0 ? ` • ${t('editor.missing', { count: missing })}` : ''}
                    {extra > 0 ? ` • ${t('editor.extra', { count: extra })}` : ''}
                  </button>
                  ),
                )}
              </div>
              {unassignedSubjects.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    {t('editor.unassignedTitle')}:
                  </span>
                  {unassignedSubjects.map((subject) => (
                    <span
                      key={subject.subjectId ?? subject.subjectName}
                      title={t('editor.unassignedHint')}
                      className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                    >
                      {t('editor.unassignedChip', {
                        subject: localizedName(
                          locale,
                          subject.subjectName,
                          subject.subjectNameAr,
                        ),
                        count: subject.requiredPeriods ?? 0,
                      })}
                    </span>
                  ))}
                  <Link
                    className="text-xs font-semibold text-primary underline"
                    href={`/${locale}/admin/academics/teaching-assignments`}
                  >
                    {t('editor.goAssignments')}
                  </Link>
                </div>
              ) : null}
              {teacherLoads.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-text-secondary">
                    {t('editor.teacherLoadTitle')}:
                  </span>
                  {teacherLoads.map((load) => (
                    <span
                      key={load.teacherId}
                      title={t('editor.teacherLoadDetail', {
                        here: load.scheduledInThisSection,
                        elsewhere: load.scheduledElsewhere,
                      })}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        load.overLimit
                          ? 'bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-200'
                          : 'bg-surface-secondary text-text-secondary'
                      }`}
                    >
                      {load.teacherName ?? ''}{' '}
                      {t('editor.teacherLoad', {
                        load: load.weeklyLoad,
                        max: load.maxWeeklyPeriods,
                      })}
                      {load.overLimit
                        ? ` • ${t('editor.teacherOverLimit')}`
                        : ''}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {stampAssignmentId && assignmentById.get(stampAssignmentId) ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-primary/40 bg-primary/5 p-3">
              <span className="text-sm font-semibold text-text-primary">
                {t('editor.stampHint', {
                  subject: localizedName(
                    locale,
                    assignmentById.get(stampAssignmentId)?.subjectName,
                    assignmentById.get(stampAssignmentId)?.subjectNameAr,
                  ),
                })}
              </span>
              <Button variant="outline" onClick={() => setStampAssignmentId('')}>
                {t('editor.stampStop')}
              </Button>
            </div>
          ) : null}

          {copyDayFrom ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-primary/40 bg-primary/5 p-3">
              <span className="text-sm font-semibold text-text-primary">
                {t('editor.copyDayTo', { day: t(`grid.days.${copyDayFrom}`) })}
              </span>
              {(dayStructure?.workingDays ?? WEEK_DAYS)
                .filter((day) => day !== copyDayFrom)
                .map((day) => (
                  <Button key={day} variant="outline" onClick={() => copyDay(day)}>
                    {t(`grid.days.${day}`)}
                  </Button>
                ))}
              <Button variant="ghost" onClick={() => setCopyDayFrom(null)}>
                {t('actions.cancel')}
              </Button>
            </div>
          ) : null}

          <ScheduleGrid
            dayStructure={gridStructure}
            entries={shownEntries}
            renderDayHeader={
              !readOnly
                ? (day) => (
                    <button
                      type="button"
                      className="ms-2 inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-text-secondary hover:bg-surface-tertiary"
                      onClick={() => setCopyDayFrom(day)}
                      aria-label={t('editor.copyDay', { day: t(`grid.days.${day}`) })}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {t('editor.copyDayShort')}
                    </button>
                  )
                : undefined
            }
            renderCell={(day, periodOrder, entry) =>
              readOnly ? (
                <div className="min-h-14 rounded-xl bg-surface-secondary px-2.5 py-2">
                  {cellContent(entry) ?? (
                    <span className="text-xs text-text-muted">—</span>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className={`min-h-14 w-full rounded-xl px-2.5 py-2 text-start transition ${
                    entry
                      ? 'bg-primary/10 hover:bg-primary/20'
                      : 'border border-dashed border-border-light text-text-muted hover:border-primary hover:text-primary'
                  }`}
                  onClick={() => {
                    const stamp = stampAssignmentId
                      ? assignmentById.get(stampAssignmentId)
                      : undefined;
                    if (stamp) {
                      placeAt(stamp, day, periodOrder, entry?.roomId ?? undefined);
                      return;
                    }
                    setPicker({ day, periodOrder });
                    setPickerRoomId(entry?.roomId ?? '');
                    setPickerSearch('');
                    setConflictMessage('');
                  }}
                  aria-label={t('editor.cellLabel', {
                    day: t(`grid.days.${day}`),
                    period: periodOrder,
                  })}
                >
                  {cellContent(entry) ?? (
                    <span className="flex items-center gap-1 text-xs">
                      <Plus className="h-3.5 w-3.5" />
                      {t('editor.addLesson')}
                    </span>
                  )}
                </button>
              )
            }
          />

          {showVersions ? (
            <section className="rounded-2xl border border-border-light bg-white p-4 shadow-sm dark:bg-gray-900">
              <h3 className="mb-3 font-bold text-text-primary">
                {t('editor.versionHistory')}
              </h3>
              {versionsQuery.isLoading ? (
                <p className="text-sm text-text-secondary">{t('editor.loading')}</p>
              ) : versionsQuery.isError ? (
                <div className="flex items-center gap-3">
                  <p className="text-sm text-error-700">{t('editor.versionsError')}</p>
                  <Button variant="outline" onClick={() => versionsQuery.refetch()}>
                    {t('actions.retry')}
                  </Button>
                </div>
              ) : (versionsQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-text-secondary">{t('editor.noVersions')}</p>
              ) : (
                <ul className="divide-y divide-border-light">
                  {(versionsQuery.data ?? []).map((version) => (
                    <li
                      key={version.id}
                      className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-text-primary">
                        {version.versionNumber
                          ? t('editor.versionNumber', { version: version.versionNumber })
                          : t('editor.version')}
                      </span>
                      <span className="rounded-full bg-surface-secondary px-2.5 py-1 text-xs font-medium text-text-secondary">
                        {t(`editor.status.${version.status}`, {
                          defaultValue: version.status,
                        })}
                      </span>
                      <span className="text-text-muted">
                        {version.publishedAt
                          ? t('editor.publishedAt', {
                              date: new Date(version.publishedAt).toLocaleDateString(locale),
                            })
                          : version.createdAt
                            ? new Date(version.createdAt).toLocaleDateString(locale)
                            : ''}
                      </span>
                      {version.entries.length > 0 ? (
                        <Button
                          variant="outline"
                          className="ms-auto"
                          onClick={() => {
                            setHistorical(version);
                            setViewMode('version');
                          }}
                        >
                          {t('editor.viewVersion')}
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </>
      )}

      {/* Cell picker: assigned subjects with teacher + remaining */}
      {picker ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('editor.pickSubject')}
          onClick={() => setPicker(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-gray-900 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-bold text-text-primary">
                {t('editor.pickSubjectFor', {
                  day: t(`grid.days.${picker.day}`),
                  period: picker.periodOrder,
                })}
              </h3>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-secondary"
                onClick={() => setPicker(null)}
                aria-label={t('actions.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {conflictMessage ? (
              <p className="mb-3 rounded-xl border border-error-300 bg-error-50 p-3 text-sm font-medium text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100">
                {conflictMessage}
              </p>
            ) : null}

            {(data?.rooms ?? []).length > 0 ? (
              <div className="mb-3">
                <PickerCombobox
                  label={t('editor.room')}
                  value={pickerRoomId}
                  options={[
                    { value: '', label: t('editor.noRoom') },
                    ...(data?.rooms ?? []).map((room) => ({
                      value: room.id,
                      label: localizedName(locale, room.name, room.nameAr),
                    })),
                  ]}
                  placeholder={t('editor.noRoom')}
                  onChange={setPickerRoomId}
                />
              </div>
            ) : null}

            {(data?.assignments ?? []).length === 0 ? (
              <p className="text-sm text-warning-600">
                {t('editor.noAssignments')}{' '}
                <Link
                  className="font-semibold underline"
                  href={`/${locale}/admin/academics/teaching-assignments`}
                >
                  {t('editor.goAssignments')}
                </Link>
              </p>
            ) : (
              <>
              <input
                className="mb-3 h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={t('editor.searchSubject')}
                aria-label={t('editor.searchSubject')}
              />
              <ul className="space-y-2">
                {[...completeness]
                  .filter(({ assignment }) => {
                    const needle = pickerSearch.trim().toLowerCase();
                    if (!needle) return true;
                    const haystack = `${assignment.subjectName ?? ''} ${assignment.subjectNameAr ?? ''} ${assignment.teacherName ?? ''}`.toLowerCase();
                    return haystack.includes(needle);
                  })
                  .sort((a, b) => b.missing - a.missing)
                  .map(({ assignment, required, scheduled, missing, extra, unknownRequired }) => {
                    const current =
                      entries.get(entryKey(picker.day, picker.periodOrder))
                        ?.teachingAssignmentId === assignment.id;
                    return (
                      <li key={assignment.id}>
                        <button
                          type="button"
                          onClick={() => place(assignment)}
                          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-start transition ${
                            current
                              ? 'border-primary bg-primary/10'
                              : 'border-border-light hover:border-primary hover:bg-primary/5'
                          }`}
                        >
                          <span>
                            <span className="block font-bold text-text-primary">
                              {localizedName(
                                locale,
                                assignment.subjectName,
                                assignment.subjectNameAr,
                              )}
                            </span>
                            <span className="block text-xs text-text-secondary">
                              {assignment.teacherName ?? t('editor.noTeacher')}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              extra > 0
                                ? 'bg-error-100 text-error-800 dark:bg-error-950 dark:text-error-200'
                                : missing > 0
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            }`}
                          >
                            {unknownRequired
                              ? t('editor.unknownRequired')
                              : extra > 0
                                ? t('editor.extra', { count: extra })
                                : missing > 0
                                  ? t('editor.remaining', { count: missing })
                                  : t('editor.complete')}
                            {unknownRequired
                              ? ` • ${scheduled}`
                              : ` • ${scheduled}/${required}`}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
              </>
            )}

            {entries.has(entryKey(picker.day, picker.periodOrder)) ? (
              <Button variant="destructive" className="mt-4 w-full" onClick={clearCell}>
                <Trash2 className="h-4 w-4" />
                {t('editor.clearCell')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Copy from another section */}
      {showCopySection ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('editor.copySection')}
          onClick={() => setShowCopySection(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl dark:bg-gray-900 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-2 font-bold text-text-primary">
              {t('editor.copySection')}
            </h3>
            <p className="mb-4 text-sm text-text-secondary">
              {t('editor.copySectionDescription')}
            </p>
            <PickerCombobox
              label={t('editor.sourceSection')}
              value={sourceSectionId}
              options={otherSections.map((cls) => ({
                value: cls.id,
                label: [
                  localizedName(locale, cls.gradeLevels?.name, cls.gradeLevels?.nameAr),
                  localizedName(locale, cls.name, cls.nameAr),
                ]
                  .filter(Boolean)
                  .join(' — '),
              }))}
              placeholder={t('editor.selectSection')}
              onChange={setSourceSectionId}
            />
            <div className="mt-5 flex gap-2">
              <Button
                onClick={copySection}
                disabled={!sourceSectionId || busy}
                isLoading={busy}
              >
                {t('editor.copySectionApply')}
              </Button>
              <Button variant="outline" onClick={() => setShowCopySection(false)}>
                {t('actions.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        isOpen={confirmAction === 'generate'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => runAction('generate')}
        title={t('editor.generateConfirmTitle')}
        message={t('editor.generateConfirmMessage')}
        confirmText={t('editor.generate')}
        cancelText={t('actions.cancel')}
        isLoading={busy}
        variant="warning"
      />
      <ConfirmModal
        isOpen={confirmAction === 'publish'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => runAction('publish')}
        title={t('editor.publishConfirmTitle')}
        message={
          totals.missing > 0
            ? t('editor.publishConfirmMissing', { count: totals.missing })
            : t('editor.publishConfirmMessage')
        }
        confirmText={t('editor.publish')}
        cancelText={t('actions.cancel')}
        isLoading={busy}
        variant="warning"
      />
    </div>
  );
}
