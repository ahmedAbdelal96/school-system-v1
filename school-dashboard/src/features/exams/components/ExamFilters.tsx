'use client';

import { useTranslations } from 'next-intl';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { ExamQueryDto, ExamType } from '@/types/exam';
import { EXAM_TYPE_OPTIONS } from '../constants';

interface ExamFiltersProps {
  filters: ExamQueryDto;
  onFilterChange: (filters: ExamQueryDto) => void;
}

export function ExamFilters({ filters, onFilterChange }: ExamFiltersProps) {
  const t = useTranslations('exams');

  const { data: subjectsData } = useSubjectList({ limit: 100 });
  const { data: classesData } = useClassList({ limit: 100 });

  const subjects = subjectsData?.data || [];
  const classes = classesData?.data || [];

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({ ...filters, search: e.target.value, page: 1 });
  };

  const handleTypeChange = (value: string) => {
    onFilterChange({ ...filters, examType: value as ExamType, page: 1 });
  };

  const handleSubjectChange = (value: string) => {
    onFilterChange({ ...filters, subjectId: value === 'all' ? undefined : value, page: 1 });
  };

  const handleClassChange = (value: string) => {
    onFilterChange({ ...filters, classId: value === 'all' ? undefined : value, page: 1 });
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

      <Select 
        value={filters.subjectId || 'all'} 
        onChange={handleSubjectChange}
        placeholder={t('form.subjectPlaceholder')}
        options={[
            { label: 'All Subjects', value: 'all' },
            ...subjects.map((subject: any) => ({ label: subject.name, value: subject.id }))
        ]}
      />

      <Select 
        value={filters.classId || 'all'} 
        onChange={handleClassChange}
        placeholder={t('form.classPlaceholder')}
        options={[
            { label: 'All Classes', value: 'all' },
            ...classes.map((cls: any) => ({ label: cls.name, value: cls.id }))
        ]}
      />
    </div>
  );
}
