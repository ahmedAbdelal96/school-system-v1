'use client';

import { useLocale, useTranslations } from 'next-intl';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import {
  resolveClassLabel,
  resolveSubjectLabel,
  searchClassOptions,
  searchSubjectOptions,
} from '@/lib/api/entity-lookups';
import { ExamQueryDto, ExamType } from '@/types/exam';
import { EXAM_TYPE_OPTIONS } from '../constants';

interface ExamFiltersProps {
  filters: ExamQueryDto;
  onFilterChange: (filters: ExamQueryDto) => void;
}

export function ExamFilters({ filters, onFilterChange }: ExamFiltersProps) {
  const t = useTranslations('exams');
  const isAr = useLocale().startsWith('ar');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({ ...filters, search: e.target.value, page: 1 });
  };

  const handleTypeChange = (value: string) => {
    onFilterChange({ ...filters, examType: value as ExamType, page: 1 });
  };

  const handleSubjectChange = (value: string) => {
    onFilterChange({ ...filters, subjectId: value === 'all' || !value ? undefined : value, page: 1 });
  };

  const handleClassChange = (value: string) => {
    onFilterChange({ ...filters, classId: value === 'all' || !value ? undefined : value, page: 1 });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <Input
        placeholder={t('table.name')}
        value={filters.search || ''}
        onChange={handleSearchChange}
        className="w-full"
      />

      <Select 
        value={filters.examType || ''} 
        onChange={handleTypeChange}
        placeholder={t('form.typePlaceholder')}
        options={[
          // { label: 'All', value: 'all' }, // TODO: "All" translation
          ...EXAM_TYPE_OPTIONS.map(opt => ({ label: opt.label, value: opt.value }))
        ]}
      />

      <AsyncFilterCombobox
        value={filters.subjectId || ''}
        onChange={handleSubjectChange}
        placeholder={t('form.subjectPlaceholder')}
        searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
        minChars={1}
        loadOptions={(search) => searchSubjectOptions(search, isAr)}
        resolveLabel={(id) => resolveSubjectLabel(id, isAr)}
      />

      <AsyncFilterCombobox
        value={filters.classId || ''}
        onChange={handleClassChange}
        placeholder={t('form.classPlaceholder')}
        searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
        minChars={1}
        loadOptions={(search) => searchClassOptions(search, isAr)}
        resolveLabel={(id) => resolveClassLabel(id, isAr)}
      />
    </div>
  );
}
