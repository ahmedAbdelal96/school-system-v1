'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ExamTable } from './ExamTable';
import { useTeacherExamList } from '@/lib/api/hooks/use-exams';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import Button from '@/components/ui/button/Button';
import { Plus } from 'lucide-react';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import { ExamQueryDto, ExamType } from '@/types/exam';
import { EXAM_TYPE_OPTIONS } from '../constants';

export function TeacherExamListClient() {
  const t = useTranslations('exams');
  const tCommon = useTranslations('common');
  const router = useRouter();

  const [filters, setFilters] = useState<ExamQueryDto>({
    page: 1,
    limit: 10,
    sortBy: 'examDate',
    sortOrder: 'asc',
  });

  const { data, isLoading, error } = useTeacherExamList(filters);
  const { data: subjectsData } = useMyTeacherSubjects();
  const { data: classesData } = useTeacherClasses();
  const { data: countersSummary } = useModuleCounters('exams');

  const exams = data?.data || [];
  const meta = data?.meta;
  const subjects = subjectsData || [];
  const classes = classesData || [];
  const counters = countersSummary?.counters;
  const totalFallback = meta?.total || exams.length;
  const upcomingFallback = exams.filter((item) => new Date(item.examDate) >= new Date()).length;
  const completedFallback = exams.filter((item) => new Date(item.examDate) < new Date()).length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalExams'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'upcoming',
      label: tCommon('kpis.upcoming'),
      value: getCounterValue(counters, 'upcoming', upcomingFallback),
      tone: 'warning' as const,
    },
    {
      key: 'completed',
      label: tCommon('kpis.completed'),
      value: getCounterValue(counters, 'completed', completedFallback),
      tone: 'success' as const,
    },
    {
      key: 'view',
      label: tCommon('kpis.currentView'),
      value: exams.length,
      tone: 'info' as const,
    },
  ];

  const handleFilterPatch = (patch: Partial<ExamQueryDto>, resetPage = true) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: resetPage ? 1 : (patch.page ?? prev.page),
    }));
  };

  const resetFilters = () => {
    setFilters({
      page: 1,
      limit: filters.limit ?? 10,
      sortBy: 'examDate',
      sortOrder: 'asc',
    });
  };

  const examTypeOptions = useMemo(
    () => [
      { value: 'all', label: t('workspace.allTypes') },
      ...EXAM_TYPE_OPTIONS.map((option) => ({
        value: option.value,
        label: t(`workspace.examType.${option.value}`),
      })),
    ],
    [t],
  );

  const pageSizeValue = String(filters.limit ?? 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('teacher.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('teacher.subtitle')}</p>
        </div>
        <Button onClick={() => router.push('/teacher/exams/new')}>
          <Plus className="w-4 h-4 mr-2" />
          {t('actions.addNew')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              value={filters.search || ''}
              placeholder={t('workspace.searchPlaceholder')}
              onChange={(event) => handleFilterPatch({ search: event.target.value || undefined })}
            />
          </div>

          <Select
            label={t('table.type')}
            value={filters.examType || 'all'}
            onChange={(value) =>
              handleFilterPatch({
                examType: value === 'all' ? undefined : (value as ExamType),
              })
            }
            options={examTypeOptions}
          />

          <Select
            label={t('table.subject')}
            value={filters.subjectId || 'all'}
            onChange={(value) =>
              handleFilterPatch({
                subjectId: value === 'all' ? undefined : value,
              })
            }
            options={[
              { value: 'all', label: t('workspace.allSubjects') },
              ...subjects.map((subject: any) => ({
                value: subject.subjects?.id || subject.subjectId,
                label: subject.subjects?.nameAr || subject.subjects?.name,
              })),
            ]}
          />

          <Select
            label={t('table.class')}
            value={filters.classId || 'all'}
            onChange={(value) =>
              handleFilterPatch({
                classId: value === 'all' ? undefined : value,
              })
            }
            options={[
              { value: 'all', label: t('workspace.allClasses') },
              ...classes.map((schoolClass: any) => ({
                value: schoolClass.id,
                label: schoolClass.nameAr || schoolClass.name,
              })),
            ]}
          />

          <div className="form-field">
            <label className="form-label">{t('workspace.fromDate')}</label>
            <Input
              type="date"
              value={filters.fromDate || ''}
              onChange={(event) =>
                handleFilterPatch({
                  fromDate: event.target.value || undefined,
                })
              }
            />
          </div>

          <div className="form-field">
            <label className="form-label">{t('workspace.toDate')}</label>
            <Input
              type="date"
              value={filters.toDate || ''}
              onChange={(event) =>
                handleFilterPatch({
                  toDate: event.target.value || undefined,
                })
              }
            />
          </div>

          <Select
            label={t('workspace.scheduleScope')}
            value={filters.upcomingOnly ? 'upcoming' : 'all'}
            onChange={(value) =>
              handleFilterPatch({
                upcomingOnly: value === 'upcoming' ? true : undefined,
              })
            }
            options={[
              { value: 'all', label: t('workspace.allSchedule') },
              { value: 'upcoming', label: t('workspace.upcomingOnly') },
            ]}
          />

          <Select
            label={t('workspace.sortBy')}
            value={filters.sortBy || 'examDate'}
            onChange={(value) =>
              handleFilterPatch({
                sortBy: value as ExamQueryDto['sortBy'],
              })
            }
            options={[
              { value: 'examDate', label: t('workspace.sort.examDate') },
              { value: 'name', label: t('workspace.sort.name') },
              { value: 'createdAt', label: t('workspace.sort.createdAt') },
              { value: 'totalMarks', label: t('workspace.sort.totalMarks') },
            ]}
          />

          <Select
            label={t('workspace.sortOrder')}
            value={filters.sortOrder || 'asc'}
            onChange={(value) =>
              handleFilterPatch({
                sortOrder: value as ExamQueryDto['sortOrder'],
              })
            }
            options={[
              { value: 'asc', label: t('workspace.order.asc') },
              { value: 'desc', label: t('workspace.order.desc') },
            ]}
          />

          <Select
            label={t('workspace.pageSize')}
            value={pageSizeValue}
            onChange={(value) => handleFilterPatch({ limit: Number(value) || 10 })}
            options={[
              { value: '10', label: '10' },
              { value: '25', label: '25' },
              { value: '50', label: '50' },
            ]}
          />

          <div className="flex items-end">
            <Button variant="outline" onClick={resetFilters}>
              {t('workspace.reset')}
            </Button>
          </div>
        </div>
      </section>

      {error ? (
        <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger-700">
          {tCommon('errors.generic')}
        </div>
      ) : (
        <ExamTable
          data={exams}
          loading={isLoading}
          pagination={meta}
          onPageChange={(page) => handleFilterPatch({ page }, false)}
          onPageSizeChange={(limit) => handleFilterPatch({ limit })}
          basePath="/teacher/exams"
          isAdmin={false}
          allowEdit
          allowDelete={false}
        />
      )}
    </div>
  );
}
