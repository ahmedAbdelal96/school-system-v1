'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { LessonBoard } from './LessonBoard';
import Button from '@/components/ui/button/Button';
import { useClassTimetable } from '@/lib/api/hooks/use-timetables';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveClassLabel, searchClassOptions } from '@/lib/api/entity-lookups';
import { Loader2, Calendar } from 'lucide-react';

export function ClassTimetable() {
  const t = useTranslations('timetables');
  const isAr = useLocale().startsWith('ar');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const { data: me } = useMe();
  
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');


  // Fetch academic years
  const { data: academicYearsData } = useAllAcademicYears();

  // Fetch academic terms when academic year changes
  const { data: termsData } = useAcademicTerms(selectedAcademicYearId);

  // Fetch timetable data
  const { data: timetableData, isLoading: isLoadingTimetable, isError: isTimetableError, refetch: refetchTimetable } = useClassTimetable(
    selectedClassId,
    selectedAcademicYearId,
    selectedTermId
  );

  const academicYearOptions = [
    { value: '', label: t('filters.academicYear') },
    ...(academicYearsData?.data?.map((ay) => ({
      value: ay.id,
      label: isRTL && ay.nameAr ? ay.nameAr : ay.name,
    })) || []),
  ];

  const termOptions = [
    { value: '', label: t('filters.term') },
    ...(termsData?.map((term: any) => ({
      value: term.id,
      label: isRTL && term.nameAr ? term.nameAr : term.name,
    })) || []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4">
        <div className="w-full md:w-72">
          <AsyncFilterCombobox
            value={selectedClassId}
            placeholder={t('filters.selectClass')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchClassOptions(search, isAr, { schoolId: me?.user?.schoolId })}
            resolveLabel={(id) => resolveClassLabel(id, isAr)}
            onChange={setSelectedClassId}
          />
        </div>
        <div className="w-full md:w-72">
          <Select
            options={academicYearOptions}
            onChange={(val) => {
              setSelectedAcademicYearId(val);
              setSelectedTermId(''); // Reset term when year changes
            }}
            value={selectedAcademicYearId}
            placeholder={t('filters.academicYear')}
          />
        </div>
        <div className="w-full md:w-72">
          <Select
            options={termOptions}
            onChange={setSelectedTermId}
            value={selectedTermId}
            placeholder={t('filters.term')}
            disabled={!selectedAcademicYearId}
          />
        </div>
      </div>

      {isLoadingTimetable ? (
        <div className="flex flex-col items-center justify-center p-20 gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-text-secondary">{t('form.loading')}</p>
        </div>
      ) : isTimetableError ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-error-300 bg-error-50 p-16 text-center dark:border-error-700 dark:bg-error-950">
          <p className="text-sm font-medium text-error-800 dark:text-error-100">{t('board.loadError')}</p>
          <Button variant="outline" onClick={() => refetchTimetable()}>
            {t('actions.retry')}
          </Button>
        </div>
      ) : selectedClassId ? (
        <LessonBoard data={timetableData || []} type="class" schoolId={me?.user?.schoolId} />
      ) : (
        <div className="flex flex-col items-center justify-center p-20 bg-surface-secondary rounded-xl border border-dashed border-border-light text-text-muted gap-4">
          <Calendar className="w-16 h-16 opacity-20" />
          <p>{t('filters.selectClass')}</p>
        </div>
      )}
    </div>
  );
}
