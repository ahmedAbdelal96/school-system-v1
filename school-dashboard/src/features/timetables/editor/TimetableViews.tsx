'use client';

/**
 * Read-only timetable views (section / teacher / room) with print
 * and Excel export from the same screen. Data comes from
 * GET /timetables/views/* (published version); teacher and room
 * choices are the school's real records from GET /timetables/options
 * (UUIDs), picked from a searchable combobox — never typed names.
 */

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Button from '@/components/ui/button/Button';
import { ExcelButton, PrintButton } from '@/features/printing';
import { timetableEditorApi } from '@/lib/api/timetable-editor';
import { fetchAllClasses } from '@/lib/api/entity-lookups';
import { WEEK_DAYS } from '@/types/timetable-editor';
import {
  useTimetableOptions,
  useTimetableView,
} from '@/lib/api/hooks/use-timetable-editor';
import {
  useAcademicTerms,
  useAllAcademicYears,
} from '@/lib/api/hooks/use-academic-years';
import type { EditorEntry, TimetableViewData } from '@/types/timetable-editor';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  PickerCombobox,
  ScheduleGrid,
  YearTermSectionSelectors,
  entriesBySlot,
  entryKey,
  localizedName,
  type ScheduleSelection,
} from './shared';

type ViewKind = 'section' | 'teacher' | 'room';

export default function TimetableViews() {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const [kind, setKind] = useState<ViewKind>('section');
  const [selection, setSelection] = useState<ScheduleSelection>({
    academicYearId: '',
    termId: '',
    sectionId: '',
  });
  const [teacherId, setTeacherId] = useState('');
  const [roomId, setRoomId] = useState('');

  const yearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTerms(selection.academicYearId || undefined);
  // Real teacher/room records with UUIDs from the options endpoint;
  // the room view endpoint only accepts a room UUID.
  const optionsQuery = useTimetableOptions(
    selection.academicYearId || undefined,
    kind !== 'section',
  );
  const teacherOptions = optionsQuery.data?.teachers ?? [];
  const roomOptions = optionsQuery.data?.rooms ?? [];

  const entityId =
    kind === 'section' ? selection.sectionId : kind === 'teacher' ? teacherId : roomId;
  const viewQuery = useTimetableView(
    kind,
    entityId,
    selection.academicYearId,
    selection.termId,
  );
  const view = viewQuery.data;

  const title = (() => {
    // The backend title (exportData.title) names the exact entity;
    // it is Arabic, so other locales compose from the picked label.
    if (view?.title && locale.startsWith('ar')) return view.title;
    if (kind === 'teacher') {
      const name = teacherOptions.find((row) => row.id === teacherId)?.label;
      return name ? `${t('views.teacherTitle')} — ${name}` : t('views.teacherTitle');
    }
    if (kind === 'room') {
      const name = roomOptions.find((row) => row.id === roomId)?.label;
      return name ? `${t('views.roomTitle')} — ${name}` : t('views.roomTitle');
    }
    return view?.title ?? t('views.sectionTitle');
  })();

  const cellText = (entry: EditorEntry) => {
    const subject =
      localizedName(locale, entry.subjectName, entry.subjectNameAr) ||
      t('editor.unknownSubject');
    const parts = [subject];
    if (kind !== 'teacher' && entry.teacherName) parts.push(entry.teacherName);
    if (kind !== 'section' && entry.sectionName) parts.push(entry.sectionName);
    if (kind !== 'room' && entry.roomName) parts.push(entry.roomName);
    return parts.join(' • ');
  };

  const hasEntries = (view?.entries ?? []).length > 0;

  const yearName = (() => {
    const year = (yearsQuery.data?.data ?? []).find(
      (row) => row.id === selection.academicYearId,
    );
    return year ? localizedName(locale, year.name, year.nameAr) : '';
  })();
  const termName = (() => {
    const term = ((termsQuery.data?.data ?? []) as Array<{
      id: string;
      name: string;
      nameAr?: string | null;
    }>).find((row) => row.id === selection.termId);
    return term ? localizedName(locale, term.name, term.nameAr) : '';
  })();
  const contextLine = yearName
    ? termName
      ? t('views.academicYearTerm', { year: yearName, term: termName })
      : yearName
    : '';

  const gridFor = (data: TimetableViewData, viewKind: ViewKind) => (
    <ScheduleGrid
      dayStructure={data.dayStructure}
      entries={data.entries}
      renderCell={(_day, _period, entry) => (
        <div className="min-h-14 rounded-xl bg-gray-50 px-2.5 py-2">
          {entry ? (
            <>
              <span className="block font-bold text-gray-900">
                {localizedName(locale, entry.subjectName, entry.subjectNameAr) ||
                  t('editor.unknownSubject')}
              </span>
              {viewKind !== 'teacher' && entry.teacherName ? (
                <span className="block text-xs text-gray-600">{entry.teacherName}</span>
              ) : null}
              {viewKind !== 'section' && entry.sectionName ? (
                <span className="block text-xs text-gray-600">{entry.sectionName}</span>
              ) : null}
              {viewKind !== 'room' && entry.roomName ? (
                <span className="block text-xs text-gray-500">{entry.roomName}</span>
              ) : null}
            </>
          ) : (
            <span className="text-xs text-gray-400">—</span>
          )}
        </div>
      )}
    />
  );

  const excelSheets = () => {
    if (!view) return [];
    const days = view.dayStructure?.workingDays.length
      ? WEEK_DAYS.filter((d) => view.dayStructure?.workingDays.includes(d))
      : WEEK_DAYS.filter((d) => view.entries.some((e) => e.dayOfWeek === d));
    const periods = view.dayStructure?.periods.length
      ? view.dayStructure.periods
      : [...new Set(view.entries.map((e) => e.periodOrder))]
          .sort((a, b) => a - b)
          .map((order) => ({ order, startTime: '', endTime: '', label: null, isBreak: false }));
    const bySlot = entriesBySlot(view.entries);
    return [
      {
        name: title,
        title,
        contextLines: [contextLine],
        headers: ['', ...days.map((d) => t(`grid.days.${d}`))],
        rows: periods.map((period) => [
          `${period.label || (period.isBreak ? t('dayStructure.break') : `${t('grid.period')} ${period.order}`)}${
            period.startTime ? ` (${period.startTime}–${period.endTime})` : ''
          }`,
          ...days.map((day) => {
            if (period.isBreak) return period.label || t('dayStructure.break');
            const entry = bySlot.get(entryKey(day, period.order));
            return entry ? cellText(entry) : '';
          }),
        ]),
      },
    ];
  };

  /** Bulk: every section's published timetable, one page each. */
  const prepareAllSections = async () => {
    const classRows = (await fetchAllClasses()) as Array<Record<string, unknown>>;
    const sections = classRows
      .map((row) => ({
        id: String(row.id ?? ''),
        label:
          localizedName(
            locale,
            typeof row.name === 'string' ? row.name : undefined,
            typeof row.nameAr === 'string' ? row.nameAr : null,
          ) || String(row.id ?? ''),
      }))
      .filter((row) => row.id);
    const views: Array<{ label: string; data: TimetableViewData }> = [];
    for (let i = 0; i < sections.length; i += 5) {
      const chunk = sections.slice(i, i + 5);
      const results = await Promise.all(
        chunk.map(async (section) => {
          try {
            const data = await timetableEditorApi.getView(
              'section',
              section.id,
              selection.academicYearId,
              selection.termId,
            );
            return { label: section.label, data };
          } catch {
            return null;
          }
        }),
      );
      for (const result of results) {
        if (result && result.data.entries.length > 0) views.push(result);
      }
    }
    if (views.length === 0) throw new Error('no-published-timetables');
    const totalLessons = views.reduce((sum, item) => sum + item.data.entries.length, 0);
    return {
      overview: [
        { label: t('views.tabs.section'), value: String(views.length) },
        { label: t('grid.period'), value: String(totalLessons) },
      ],
      countLabel: `${views.length} • ${contextLine}`,
      content: (
        <div>
          {views.map((item, index) => (
            <div
              key={item.label}
              className={index < views.length - 1 ? 'printing-page-break' : ''}
            >
              <h3 className="mb-3 text-center text-lg font-extrabold text-gray-900">
                {t('views.sectionTitle')} — {item.label}
              </h3>
              {gridFor(item.data, 'section')}
            </div>
          ))}
        </div>
      ),
    };
  };

  return (
    <div className="space-y-4">

      <div className="flex flex-wrap gap-2 print:hidden" role="tablist">
        {(['section', 'teacher', 'room'] as ViewKind[]).map((value) => (
          <Button
            key={value}
            variant={kind === value ? 'primary' : 'outline'}
            onClick={() => setKind(value)}
            role="tab"
            aria-selected={kind === value}
          >
            {t(`views.tabs.${value}`)}
          </Button>
        ))}
        <div className="ms-auto flex flex-wrap gap-2">
          <PrintButton
            title={title}
            contextLines={[contextLine]}
            overview={
              view
                ? [{ label: t('grid.period'), value: String(view.entries.length) }]
                : []
            }
            documentType={`timetable-${kind}`}
            referenceId={entityId || undefined}
            defaultOrientation="landscape"
            showSignatures={false}
            disabled={!hasEntries}
            content={view ? gridFor(view, kind) : null}
          />
          <ExcelButton
            filename={title}
            sheets={excelSheets}
            label={t('views.exportExcel')}
            disabled={!hasEntries}
          />
          <PrintButton
            label={t('views.printAllSections')}
            title={t('views.printAllSections')}
            contextLines={[contextLine]}
            documentType="timetable-all-sections"
            defaultOrientation="landscape"
            showSignatures={false}
            disabled={!selection.academicYearId}
            prepare={prepareAllSections}
          />
        </div>
      </div>

      <YearTermSectionSelectors
        selection={selection}
        onChange={setSelection}
        showSection={kind === 'section'}
      />

      {kind === 'teacher' ? (
        <div className="w-full sm:w-72 print:hidden">
          <PickerCombobox
            label={t('grid.teacher')}
            options={teacherOptions.map((teacher) => ({
              value: teacher.id,
              label: teacher.label,
              description: teacher.sublabel ?? undefined,
            }))}
            value={teacherId}
            onChange={setTeacherId}
            placeholder={t('views.selectTeacher')}
            disabled={optionsQuery.isLoading || teacherOptions.length === 0}
          />
        </div>
      ) : null}
      {kind === 'room' ? (
        <div className="w-full sm:w-72 print:hidden">
          <PickerCombobox
            label={t('grid.room')}
            options={roomOptions.map((room) => ({
              value: room.id,
              label: room.label,
              description: room.sublabel ?? undefined,
            }))}
            value={roomId}
            onChange={setRoomId}
            placeholder={t('views.selectRoom')}
            disabled={optionsQuery.isLoading || roomOptions.length === 0}
          />
          {!optionsQuery.isLoading && roomOptions.length === 0 ? (
            <p className="mt-2 text-sm text-warning-600">{t('views.noRooms')}</p>
          ) : null}
        </div>
      ) : null}

      {!entityId ? (
        <EmptyPanel
          title={t(`views.pickTitle.${kind}`)}
          description={t('views.pickDescription')}
        />
      ) : viewQuery.isLoading ? (
        <LoadingPanel label={t('editor.loading')} />
      ) : viewQuery.isError ? (
        <ErrorPanel
          title={t('views.loadError')}
          retryLabel={t('actions.retry')}
          onRetry={() => viewQuery.refetch()}
        />
      ) : !hasEntries ? (
        <EmptyPanel
          title={t('views.emptyTitle')}
          description={t('views.emptyDescription')}
        />
      ) : (
        <div>
          <header className="mb-4 text-center">
            <h2 className="text-xl font-extrabold text-text-primary">{title}</h2>
            {contextLine ? (
              <p className="mt-1 text-sm text-text-secondary">{contextLine}</p>
            ) : null}
          </header>
          {view ? gridFor(view, kind) : null}
        </div>
      )}
    </div>
  );
}
