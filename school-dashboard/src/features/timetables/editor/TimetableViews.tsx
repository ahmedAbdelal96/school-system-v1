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
import { toast } from 'sonner';
import { FileSpreadsheet, Printer } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import {
  useTimetableOptions,
  useTimetableView,
} from '@/lib/api/hooks/use-timetable-editor';
import {
  useAcademicTerms,
  useAcademicYearList,
} from '@/lib/api/hooks/use-academic-years';
import { useMe } from '@/lib/api/hooks/use-auth';
import type { EditorEntry } from '@/types/timetable-editor';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  PickerCombobox,
  ScheduleGrid,
  SchedulePrintStyles,
  YearTermSectionSelectors,
  exportScheduleToExcel,
  localizedName,
  printAreaClass,
  printScheduleArea,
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

  const yearsQuery = useAcademicYearList({ limit: 100 });
  const termsQuery = useAcademicTerms(selection.academicYearId || undefined);
  const meQuery = useMe();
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

  const exportExcel = async () => {
    if (!view) return;
    try {
      await exportScheduleToExcel({
        title,
        dayStructure: view.dayStructure,
        entries: view.entries,
        dayLabel: (day) => t(`grid.days.${day}`),
        periodLabel: (order, label, isBreak) =>
          label || (isBreak ? t('dayStructure.break') : `${t('grid.period')} ${order}`),
        cellText,
      });
    } catch {
      toast.error(t('views.exportError'));
    }
  };

  const hasEntries = (view?.entries ?? []).length > 0;

  // Print header: school (when the session carries it), title,
  // year/term — resolved from real data, omitted when unknown.
  const me = meQuery.data as
    | { user?: { schoolName?: string; schoolNameAr?: string; school?: { name?: string; nameAr?: string } } }
    | undefined;
  const schoolName = localizedName(
    locale,
    me?.user?.schoolName ?? me?.user?.school?.name,
    me?.user?.schoolNameAr ?? me?.user?.school?.nameAr,
  );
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

  return (
    <div className="space-y-4">
      <SchedulePrintStyles />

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
        <div className="ms-auto flex gap-2">
          <Button variant="outline" disabled={!hasEntries} onClick={printScheduleArea}>
            <Printer className="h-4 w-4" />
            {t('views.print')}
          </Button>
          <Button variant="outline" disabled={!hasEntries} onClick={exportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            {t('views.exportExcel')}
          </Button>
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
        <div className={printAreaClass}>
          <header className="mb-4 text-center">
            {schoolName ? (
              <p className="text-base font-bold text-text-primary">{schoolName}</p>
            ) : null}
            <h2 className="text-xl font-extrabold text-text-primary">{title}</h2>
            {yearName ? (
              <p className="mt-1 text-sm text-text-secondary">
                {termName
                  ? t('views.academicYearTerm', { year: yearName, term: termName })
                  : yearName}
              </p>
            ) : null}
            <p className="mt-1 hidden text-xs text-text-muted print:block">
              {t('views.printedOn', {
                date: new Date().toLocaleDateString(locale),
              })}
            </p>
          </header>
          <ScheduleGrid
            dayStructure={view?.dayStructure ?? null}
            entries={view?.entries ?? []}
            renderCell={(_day, _period, entry) => (
              <div className="min-h-14 rounded-xl bg-surface-secondary px-2.5 py-2">
                {entry ? (
                  <>
                    <span className="block font-bold text-text-primary">
                      {localizedName(locale, entry.subjectName, entry.subjectNameAr) ||
                        t('editor.unknownSubject')}
                    </span>
                    {kind !== 'teacher' && entry.teacherName ? (
                      <span className="block text-xs text-text-secondary">
                        {entry.teacherName}
                      </span>
                    ) : null}
                    {kind !== 'section' && entry.sectionName ? (
                      <span className="block text-xs text-text-secondary">
                        {entry.sectionName}
                      </span>
                    ) : null}
                    {kind !== 'room' && entry.roomName ? (
                      <span className="block text-xs text-text-muted">
                        {entry.roomName}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-xs text-text-muted">—</span>
                )}
              </div>
            )}
          />
        </div>
      )}
    </div>
  );
}
