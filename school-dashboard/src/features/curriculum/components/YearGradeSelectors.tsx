'use client';

import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Select from '@/components/form/Select';
import {
  useAcademicYearList,
  useCurrentAcademicYear,
} from '@/lib/api/hooks/use-academic-years';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';

export function localizedName(
  locale: string,
  name?: string | null,
  nameAr?: string | null,
): string {
  if (locale.startsWith('ar')) return nameAr || name || '';
  return name || nameAr || '';
}

interface YearGradeSelectorsProps {
  academicYearId: string;
  gradeLevelId: string;
  onChange: (next: { academicYearId: string; gradeLevelId: string }) => void;
  /** Return false to veto a change (e.g. unsaved-changes confirm). */
  onBeforeChange?: () => boolean;
}

/**
 * Year + grade pickers shared by curriculum / matrix screens.
 * Auto-selects the current academic year and the first grade so the
 * admin lands on editable data with zero clicks.
 */
export default function YearGradeSelectors({
  academicYearId,
  gradeLevelId,
  onChange,
  onBeforeChange,
}: YearGradeSelectorsProps) {
  const t = useTranslations('curriculum');
  const locale = useLocale();
  const yearsQuery = useAcademicYearList({ limit: 100 });
  const currentYearQuery = useCurrentAcademicYear();
  const gradesQuery = useGradeLevelList({ limit: 100 });

  // Latest selection, so the two auto-select effects merge instead of
  // overwriting each other with a stale closure value.
  const selectionRef = useRef({ academicYearId, gradeLevelId });
  selectionRef.current = { academicYearId, gradeLevelId };

  const years = yearsQuery.data?.data ?? [];
  const grades = [...(gradesQuery.data?.data ?? [])].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  );

  useEffect(() => {
    if (academicYearId || years.length === 0) return;
    const currentId = currentYearQuery.data?.id;
    const preferred =
      years.find((y) => y.id === currentId) ??
      years.find((y) => y.status === 'active') ??
      years[0];
    if (preferred) onChange({ ...selectionRef.current, academicYearId: preferred.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years.length, currentYearQuery.data?.id, academicYearId]);

  useEffect(() => {
    if (gradeLevelId || grades.length === 0) return;
    onChange({ ...selectionRef.current, gradeLevelId: grades[0].id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grades.length, gradeLevelId]);

  const guard = (next: { academicYearId: string; gradeLevelId: string }) => {
    if (onBeforeChange && !onBeforeChange()) return;
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="w-full sm:w-64">
        <Select
          label={t('common.academicYear')}
          options={years.map((y) => ({
            value: y.id,
            label: localizedName(locale, y.name, y.nameAr),
          }))}
          value={academicYearId}
          onChange={(value) => guard({ academicYearId: value, gradeLevelId })}
          placeholder={t('common.selectYear')}
          disabled={yearsQuery.isLoading || years.length === 0}
        />
      </div>
      <div className="w-full sm:w-64">
        <Select
          label={t('common.gradeLevel')}
          options={grades.map((g) => ({
            value: g.id,
            label: localizedName(locale, g.name, g.nameAr),
          }))}
          value={gradeLevelId}
          onChange={(value) => guard({ academicYearId, gradeLevelId: value })}
          placeholder={t('common.selectGrade')}
          disabled={gradesQuery.isLoading || grades.length === 0}
        />
      </div>
      {!yearsQuery.isLoading && years.length === 0 ? (
        <p className="text-sm text-warning-600">{t('common.noYears')}</p>
      ) : null}
      {!gradesQuery.isLoading && grades.length === 0 ? (
        <p className="text-sm text-warning-600">{t('common.noGrades')}</p>
      ) : null}
    </div>
  );
}
