'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Calendar, MousePointerClick } from 'lucide-react';
import { TimetableGrid } from './TimetableGrid';
import { LessonActions } from './LessonActions';
import { useSubstitutions } from '@/lib/api/hooks/use-timetables';
import type { DatedSubstitution, TimetableEntity } from '@/types/timetable';
import { todayInputValue } from '../utils/lesson-actions';

interface LessonBoardProps {
  data: TimetableEntity[];
  type: 'class' | 'teacher';
  schoolId?: string;
}

/**
 * Weekly board with cell actions. Upcoming dated substitutes (next 30 days)
 * render as badges on top of the original lessons, which always stay visible.
 */
export function LessonBoard({ data, type, schoolId }: LessonBoardProps) {
  const t = useTranslations('timetables');
  const [selected, setSelected] = useState<TimetableEntity | null>(null);

  const { from, to } = useMemo(() => {
    const start = new Date();
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 30);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
    return { from: todayInputValue(), to: fmt(end) };
  }, []);

  const { data: substitutions } = useSubstitutions(from, to);

  const substitutionsByLessonId = useMemo(() => {
    const map: Record<string, DatedSubstitution> = {};
    for (const sub of substitutions ?? []) {
      // Keep the soonest upcoming cover per lesson.
      if (!map[sub.timetableId] || sub.date < map[sub.timetableId].date) {
        map[sub.timetableId] = sub;
      }
    }
    return map;
  }, [substitutions]);

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-light bg-surface-secondary p-16 text-center">
        <Calendar className="h-14 w-14 text-text-muted opacity-40" />
        <p className="font-semibold text-text-primary">{t('board.emptyTitle')}</p>
        <p className="max-w-md text-sm text-text-secondary">{t('board.emptyDescription')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-text-secondary">
        <MousePointerClick className="h-4 w-4 shrink-0" />
        {t('actions.hint')}
      </p>
      <TimetableGrid
        data={data}
        type={type}
        substitutionsByLessonId={substitutionsByLessonId}
        onLessonClick={setSelected}
      />
      {selected && (
        <LessonActions
          lesson={selected}
          substitution={substitutionsByLessonId[selected.id]}
          schoolId={schoolId}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
