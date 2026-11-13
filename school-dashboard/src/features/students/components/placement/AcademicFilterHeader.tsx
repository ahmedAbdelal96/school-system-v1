'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import NativeSelect from '@/components/ui/native-select';

interface AcademicYearItem {
  id: string;
  name: string;
  nameAr?: string;
  status?: string;
}

interface GradeLevelItem {
  id: string;
  name: string;
  nameAr?: string;
}

interface AcademicFilterHeaderProps {
  years: AcademicYearItem[];
  grades: GradeLevelItem[];
  selectedYearId: string;
  selectedGradeId: string;
  onYearChange: (yearId: string) => void;
  onGradeChange: (gradeId: string) => void;
  isYearsLoading?: boolean;
  isGradesLoading?: boolean;
  labels?: {
    yearLabel?: string;
    gradeLabel?: string;
    selectYearPlaceholder?: string;
    selectGradePlaceholder?: string;
  };
}

export function AcademicFilterHeader({
  years,
  grades,
  selectedYearId,
  selectedGradeId,
  onYearChange,
  onGradeChange,
  isYearsLoading = false,
  isGradesLoading = false,
  labels = {},
}: AcademicFilterHeaderProps) {
  const locale = useLocale();

  const {
    yearLabel = 'Academic Year',
    gradeLabel = 'Grade Level',
    selectYearPlaceholder = 'Select Academic Year…',
    selectGradePlaceholder = 'Select Grade Level…',
  } = labels;

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 md:p-5 shadow-theme-xs mb-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-primary">
            {yearLabel} <span className="text-error-600">*</span>
          </label>
          <NativeSelect
            value={selectedYearId}
            onChange={(e) => onYearChange(e.target.value)}
            disabled={isYearsLoading}
          >
            <option value="">{selectYearPlaceholder}</option>
            {years.map((year) => (
              <option key={year.id} value={year.id}>
                {locale === 'ar' && year.nameAr ? year.nameAr : year.name}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-primary">
            {gradeLabel} <span className="text-error-600">*</span>
          </label>
          <NativeSelect
            value={selectedGradeId}
            onChange={(e) => onGradeChange(e.target.value)}
            disabled={!selectedYearId || isGradesLoading}
          >
            <option value="">{selectGradePlaceholder}</option>
            {grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {locale === 'ar' && grade.nameAr ? grade.nameAr : grade.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
    </div>
  );
}

export default AcademicFilterHeader;
