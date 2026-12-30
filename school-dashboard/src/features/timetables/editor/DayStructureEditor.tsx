'use client';

/**
 * Day-structure setup (هيكل اليوم): working days, periods, times and
 * breaks — prefilled with a ready Egypt/Gulf school day so creating
 * one is: open, adjust if needed, save. Structures can be copied
 * and edited; the grid editor consumes them.
 */

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Copy, DoorOpen, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import {
  useCopyDayStructure,
  useCreateDayStructure,
  useCreateRoom,
  useDayStructures,
  useDeleteRoom,
  useRooms,
  useUpdateDayStructure,
} from '@/lib/api/hooks/use-timetable-editor';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import {
  STAGE_VALUES,
  WEEK_DAYS,
  type DayOfWeekName,
  type DayStructure,
  type DayStructurePayload,
  type DayStructurePeriod,
} from '@/types/timetable-editor';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  PickerCombobox,
  localizedName,
  serverMessage,
} from './shared';

const inputClass =
  'h-11 rounded-xl border border-border-light bg-surface-primary px-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Ready-made school day: Sun–Thu, 7×45min from 08:00, break after 3rd. */
function presetPeriods(): DayStructurePeriod[] {
  const periods: DayStructurePeriod[] = [];
  let cursor = toMinutes('08:00');
  let order = 1;
  for (let i = 1; i <= 7; i += 1) {
    periods.push({
      order: order++,
      startTime: toHHMM(cursor),
      endTime: toHHMM(cursor + 45),
      label: null,
      isBreak: false,
    });
    cursor += 45;
    if (i === 3) {
      periods.push({
        order: order++,
        startTime: toHHMM(cursor),
        endTime: toHHMM(cursor + 20),
        label: null,
        isBreak: true,
      });
      cursor += 20;
    }
  }
  return periods;
}

interface FormState {
  id: string | null;
  name: string;
  stageId: string;
  workingDays: DayOfWeekName[];
  periods: DayStructurePeriod[];
}

const emptyForm = (defaultName: string): FormState => ({
  id: null,
  name: defaultName,
  stageId: '',
  workingDays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  periods: presetPeriods(),
});

export default function DayStructureEditor() {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const structuresQuery = useDayStructures();
  const gradesQuery = useGradeLevelList({ limit: 100 });
  const createMutation = useCreateDayStructure();
  const updateMutation = useUpdateDayStructure();
  const copyMutation = useCopyDayStructure();

  const [form, setForm] = useState<FormState>(() =>
    emptyForm(t('dayStructure.defaultName')),
  );
  const [errors, setErrors] = useState<string[]>([]);

  const structures = structuresQuery.data ?? [];
  // Stage options come from the school's own grade levels, restricted
  // to the backend StageType enum values it accepts for `stageId`
  // (labels are localized; the raw enum is never shown).
  const stages = useMemo(() => {
    const present = new Set<string>();
    for (const grade of gradesQuery.data?.data ?? []) {
      if (grade.stage) present.add(String(grade.stage));
    }
    if (form.stageId) present.add(form.stageId);
    return STAGE_VALUES.filter((stage) => present.has(stage));
  }, [gradesQuery.data, form.stageId]);

  const renumber = (periods: DayStructurePeriod[]) =>
    periods.map((p, i) => ({ ...p, order: i + 1 }));

  const updatePeriod = (index: number, patch: Partial<DayStructurePeriod>) =>
    setForm((prev) => ({
      ...prev,
      periods: prev.periods.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));

  const addPeriod = (isBreak: boolean) =>
    setForm((prev) => {
      const last = prev.periods[prev.periods.length - 1];
      const start = last ? toMinutes(last.endTime) : toMinutes('08:00');
      const duration = isBreak ? 20 : 45;
      return {
        ...prev,
        periods: renumber([
          ...prev.periods,
          {
            order: prev.periods.length + 1,
            startTime: toHHMM(start),
            endTime: toHHMM(start + duration),
            label: null,
            isBreak,
          },
        ]),
      };
    });

  const validate = (): string[] => {
    const list: string[] = [];
    if (!form.name.trim()) list.push(t('dayStructure.errorName'));
    if (form.workingDays.length === 0) list.push(t('dayStructure.errorDays'));
    if (!form.periods.some((p) => !p.isBreak))
      list.push(t('dayStructure.errorPeriods'));
    let previousEnd = -1;
    for (const period of form.periods) {
      const start = toMinutes(period.startTime);
      const end = toMinutes(period.endTime);
      if (!period.startTime || !period.endTime || end <= start) {
        list.push(t('dayStructure.errorTimes'));
        break;
      }
      if (start < previousEnd) {
        list.push(t('dayStructure.errorOverlap'));
        break;
      }
      previousEnd = end;
    }
    return [...new Set(list)];
  };

  const save = async () => {
    const validation = validate();
    setErrors(validation);
    if (validation.length > 0) return;
    const payload: DayStructurePayload = {
      name: form.name.trim(),
      // null (not undefined) so clearing the stage on update really
      // returns the structure to whole-school on the backend.
      stageId: form.stageId || null,
      workingDays: WEEK_DAYS.filter((d) => form.workingDays.includes(d)),
      periods: renumber(form.periods).map((p) => ({
        ...p,
        label: p.label?.trim() ? p.label.trim() : undefined,
      })),
    };
    try {
      if (form.id) {
        const updated = await updateMutation.mutateAsync({
          id: form.id,
          payload,
        });
        toast.success(t('dayStructure.updated'));
        if ((updated?.draftEntriesOutsideStructure ?? 0) > 0) {
          toast.warning(
            t('dayStructure.draftOutside', {
              count: updated?.draftEntriesOutsideStructure ?? 0,
            }),
          );
        }
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t('dayStructure.created'));
      }
      setForm(emptyForm(t('dayStructure.defaultName')));
    } catch (error) {
      toast.error(serverMessage(error) ?? t('dayStructure.saveError'));
    }
  };

  const edit = (structure: DayStructure) =>
    setForm({
      id: structure.id,
      name: localizedName(locale, structure.name, structure.nameAr),
      stageId: structure.stageId ?? '',
      workingDays: structure.workingDays,
      periods: structure.periods.map((p) => ({ ...p })),
    });

  const copy = async (structure: DayStructure) => {
    try {
      await copyMutation.mutateAsync(structure.id);
      toast.success(t('dayStructure.copied'));
    } catch (error) {
      toast.error(serverMessage(error) ?? t('dayStructure.copyError'));
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      {/* Existing structures */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-text-primary">
          {t('dayStructure.listTitle')}
        </h2>
        {structuresQuery.isLoading ? (
          <LoadingPanel label={t('editor.loading')} />
        ) : structuresQuery.isError ? (
          <ErrorPanel
            title={t('dayStructure.loadError')}
            retryLabel={t('actions.retry')}
            onRetry={() => structuresQuery.refetch()}
          />
        ) : structures.length === 0 ? (
          <EmptyPanel
            title={t('dayStructure.emptyTitle')}
            description={t('dayStructure.emptyDescription')}
          />
        ) : (
          structures.map((structure) => (
            <article
              key={structure.id}
              className="rounded-2xl border border-border-light bg-white p-4 shadow-sm dark:bg-gray-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-text-primary">
                    {localizedName(locale, structure.name, structure.nameAr)}
                  </h3>
                  <p className="mt-1 text-sm text-text-secondary">
                    {structure.workingDays
                      .map((day) => t(`grid.days.${day}`))
                      .join('، ')}
                  </p>
                  <p className="text-sm text-text-muted">
                    {t('dayStructure.summary', {
                      periods: structure.periods.filter((p) => !p.isBreak).length,
                      breaks: structure.periods.filter((p) => p.isBreak).length,
                    })}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => edit(structure)}>
                    <Pencil className="h-4 w-4" />
                    {t('actions.edit')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => copy(structure)}
                    disabled={copyMutation.isPending}
                  >
                    <Copy className="h-4 w-4" />
                    {t('dayStructure.copy')}
                  </Button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>


      {/* Create / edit form, prefilled */}
      <section className="rounded-2xl border border-border-light bg-white p-5 shadow-sm dark:bg-gray-900">
        <h2 className="mb-4 text-base font-bold text-text-primary">
          {form.id ? t('dayStructure.editTitle') : t('dayStructure.createTitle')}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="form-label">{t('dayStructure.name')}</span>
            <input
              className={`${inputClass} w-full`}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <PickerCombobox
            label={t('dayStructure.stage')}
            value={form.stageId}
            options={[
              { value: '', label: t('dayStructure.allStages') },
              ...stages.map((stage) => ({
                value: stage,
                label: t(`stages.${stage}`),
              })),
            ]}
            placeholder={t('dayStructure.allStages')}
            onChange={(value) => setForm({ ...form, stageId: value })}
          />
        </div>

        <div className="mt-4">
          <span className="form-label">{t('dayStructure.workingDays')}</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEK_DAYS.map((day) => {
              const active = form.workingDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setForm({
                      ...form,
                      workingDays: active
                        ? form.workingDays.filter((d) => d !== day)
                        : [...form.workingDays, day],
                    })
                  }
                  className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border-light bg-surface-secondary text-text-secondary'
                  }`}
                >
                  {t(`grid.days.${day}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-start text-text-secondary">
                <th className="py-2 pe-2 font-medium">{t('grid.period')}</th>
                <th className="py-2 pe-2 font-medium">{t('form.startTime')}</th>
                <th className="py-2 pe-2 font-medium">{t('form.endTime')}</th>
                <th className="py-2 pe-2 font-medium">{t('dayStructure.label')}</th>
                <th className="py-2 pe-2 font-medium">{t('dayStructure.break')}</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {form.periods.map((period, index) => (
                <tr
                  key={index}
                  className={period.isBreak ? 'bg-amber-50 dark:bg-amber-950/30' : ''}
                >
                  <td className="py-1.5 pe-2 font-semibold text-text-primary">
                    {period.order}
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      type="time"
                      className={inputClass}
                      value={period.startTime}
                      onChange={(e) =>
                        updatePeriod(index, { startTime: e.target.value })
                      }
                    />
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      type="time"
                      className={inputClass}
                      value={period.endTime}
                      onChange={(e) =>
                        updatePeriod(index, { endTime: e.target.value })
                      }
                    />
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      className={`${inputClass} w-full`}
                      value={period.label ?? ''}
                      placeholder={
                        period.isBreak
                          ? t('dayStructure.break')
                          : `${t('grid.period')} ${period.order}`
                      }
                      onChange={(e) =>
                        updatePeriod(index, { label: e.target.value })
                      }
                    />
                  </td>
                  <td className="py-1.5 pe-2">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      checked={period.isBreak}
                      onChange={(e) =>
                        updatePeriod(index, { isBreak: e.target.checked })
                      }
                      aria-label={t('dayStructure.break')}
                    />
                  </td>
                  <td className="py-1.5">
                    <button
                      type="button"
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50"
                      aria-label={t('actions.delete')}
                      onClick={() =>
                        setForm({
                          ...form,
                          periods: renumber(
                            form.periods.filter((_, i) => i !== index),
                          ),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => addPeriod(false)}>
            <Plus className="h-4 w-4" />
            {t('dayStructure.addPeriod')}
          </Button>
          <Button variant="outline" onClick={() => addPeriod(true)}>
            <Plus className="h-4 w-4" />
            {t('dayStructure.addBreak')}
          </Button>
        </div>

        {errors.length > 0 ? (
          <ul className="mt-4 space-y-1 rounded-xl border border-error-300 bg-error-50 p-3 text-sm text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={save} disabled={saving} isLoading={saving}>
            <Save className="h-4 w-4" />
            {form.id ? t('dayStructure.saveChanges') : t('dayStructure.create')}
          </Button>
          {form.id ? (
            <Button
              variant="outline"
              onClick={() => setForm(emptyForm(t('dayStructure.defaultName')))}
            >
              {t('dayStructure.newStructure')}
            </Button>
          ) : null}
        </div>
      </section>

      {/* Rooms & labs (القاعات) — picked in the grid editor */}
      <RoomsPanel />
    </div>
  );
}


/**
 * Rooms management: the real room records the grid editor and the
 * room timetable view pick from (UUIDs). Name + optional capacity,
 * one click to add; deletion is refused by the backend while a
 * published timetable uses the room, with its Arabic reason shown.
 */
function RoomsPanel() {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const roomsQuery = useRooms();
  const createRoom = useCreateRoom();
  const deleteRoom = useDeleteRoom();
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [nameError, setNameError] = useState(false);

  const rooms = roomsQuery.data ?? [];

  const add = async () => {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    const seats = Number(capacity);
    try {
      await createRoom.mutateAsync({
        name: name.trim(),
        capacity:
          capacity.trim() && Number.isFinite(seats) && seats > 0
            ? Math.floor(seats)
            : undefined,
      });
      toast.success(t('rooms.added'));
      setName('');
      setCapacity('');
    } catch (error) {
      toast.error(serverMessage(error) ?? t('rooms.saveError'));
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteRoom.mutateAsync(id);
      toast.success(t('rooms.deleted'));
    } catch (error) {
      toast.error(serverMessage(error) ?? t('rooms.deleteError'));
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border-light bg-white p-5 shadow-sm dark:bg-gray-900">
      <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
        <DoorOpen className="h-5 w-5 text-primary" />
        {t('rooms.title')}
      </h2>
      <p className="text-sm text-text-secondary">{t('rooms.description')}</p>

      {roomsQuery.isLoading ? (
        <LoadingPanel label={t('editor.loading')} />
      ) : roomsQuery.isError ? (
        <ErrorPanel
          title={t('rooms.loadError')}
          retryLabel={t('actions.retry')}
          onRetry={() => roomsQuery.refetch()}
        />
      ) : rooms.length === 0 ? (
        <p className="text-sm text-text-muted">{t('rooms.empty')}</p>
      ) : (
        <ul className="divide-y divide-border-light">
          {rooms.map((room) => (
            <li
              key={room.id}
              className="flex min-h-11 flex-wrap items-center gap-2 py-2 text-sm"
            >
              <span className="font-semibold text-text-primary">
                {localizedName(locale, room.name, room.nameAr)}
              </span>
              {room.capacity ? (
                <span className="rounded-full bg-surface-secondary px-2.5 py-1 text-xs text-text-secondary">
                  {t('rooms.capacityLabel', { count: room.capacity })}
                </span>
              ) : null}
              <button
                type="button"
                className="ms-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50"
                aria-label={t('rooms.delete')}
                disabled={deleteRoom.isPending}
                onClick={() => remove(room.id)}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <label className="block min-w-48 flex-1">
          <span className="form-label">{t('rooms.name')}</span>
          <input
            className={`${inputClass} w-full`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('rooms.namePlaceholder')}
          />
        </label>
        <label className="block w-32">
          <span className="form-label">{t('rooms.capacity')}</span>
          <input
            className={`${inputClass} w-full`}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            inputMode="numeric"
            type="number"
            min={1}
          />
        </label>
        <Button onClick={add} disabled={createRoom.isPending} isLoading={createRoom.isPending}>
          <Plus className="h-4 w-4" />
          {t('rooms.add')}
        </Button>
      </div>
      {nameError ? (
        <p className="text-sm text-error-700">{t('rooms.errorName')}</p>
      ) : null}
    </section>
  );
}
