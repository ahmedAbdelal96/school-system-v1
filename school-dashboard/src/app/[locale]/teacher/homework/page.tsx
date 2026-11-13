'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { useDeleteTeacherHomework, useTeacherHomeworkList, useTeacherHomeworkStats } from '@/lib/api/hooks/use-homework';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import Select from '@/components/form/Select';
import Input from '@/components/ui/input';
import Button from '@/components/ui/button/Button';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import HomeworkTable from '@/features/homework/components/HomeworkTable';
import { PlusIcon } from '@/icons';

type HomeworkSortBy = 'createdAt' | 'dueDate' | 'title' | 'totalMarks';
type HomeworkSortOrder = 'asc' | 'desc';

export default function TeacherHomeworkPage() {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [status, setStatus] = useState('');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const [dueDateTo, setDueDateTo] = useState('');
  const [sortBy, setSortBy] = useState<HomeworkSortBy>('dueDate');
  const [sortOrder, setSortOrder] = useState<HomeworkSortOrder>('asc');

  const query = useMemo(
    () => ({
      page,
      limit,
      search: search || undefined,
      classId: classId || undefined,
      subjectId: subjectId || undefined,
      status: (status as 'active' | 'overdue' | 'completed') || undefined,
      dueDateFrom: dueDateFrom ? `${dueDateFrom}T00:00:00.000Z` : undefined,
      dueDateTo: dueDateTo ? `${dueDateTo}T23:59:59.999Z` : undefined,
      sortBy,
      sortOrder,
    }),
    [classId, dueDateFrom, dueDateTo, limit, page, search, sortBy, sortOrder, status, subjectId],
  );

  const {
    data: homeworkResponse,
    isLoading: isHomeworkLoading,
    isError: isHomeworkError,
  } = useTeacherHomeworkList(query);
  const { data: statsResponse, isLoading: isStatsLoading } = useTeacherHomeworkStats();
  const { data: classesData } = useTeacherClasses();
  const { data: teacherSubjects } = useMyTeacherSubjects();
  const deleteMutation = useDeleteTeacherHomework();

  const homeworkData = homeworkResponse?.data;
  const homeworkList = homeworkData?.data || [];
  const teacherStats = statsResponse?.data;
  const teacherClasses = classesData ?? [];

  const classOptions = useMemo(
    () => [
      { value: '', label: t('workspace.all') },
      ...teacherClasses.map((item) => ({
        value: item.id,
        label: locale === 'ar' && item.nameAr ? item.nameAr : item.name,
      })),
    ],
    [locale, teacherClasses, t],
  );

  const subjectOptions = useMemo(() => {
    const uniqueSubjects = new Map<string, { value: string; label: string }>();

    (teacherSubjects ?? []).forEach((assignment) => {
      const subject = assignment.subjects;
      if (!subject || uniqueSubjects.has(subject.id)) return;

      uniqueSubjects.set(subject.id, {
        value: subject.id,
        label: locale === 'ar' && subject.nameAr ? subject.nameAr : subject.name,
      });
    });

    return [{ value: '', label: t('workspace.all') }, ...Array.from(uniqueSubjects.values())];
  }, [locale, t, teacherSubjects]);

  const summary = teacherStats ?? {
    totalHomework: 0,
    activeHomework: 0,
    overdueHomework: 0,
    completedHomework: 0,
    totalSubmissions: 0,
    gradedSubmissions: 0,
    pendingGrading: 0,
    lateSubmissions: 0,
    averageCompletionRate: 0,
  };

  const kpis = [
    { key: 'total', label: t('stats.totalHomework'), value: summary.totalHomework, tone: 'default' as const },
    { key: 'active', label: t('workspace.status.active'), value: summary.activeHomework, tone: 'warning' as const },
    { key: 'overdue', label: t('workspace.status.overdue'), value: summary.overdueHomework, tone: 'destructive' as const },
    { key: 'completed', label: t('workspace.status.completed'), value: summary.completedHomework, tone: 'success' as const },
  ];

  const handleDelete = async (id: string) => {
    if (confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setClassId('');
    setSubjectId('');
    setStatus('');
    setDueDateFrom('');
    setDueDateTo('');
    setSortBy('dueDate');
    setSortOrder('asc');
    setPage(1);
  };

  if (isHomeworkError) {
    return (
      <div className="space-y-6 p-6">
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-700">
          {locale === 'ar'
            ? 'تعذر تحميل واجباتك الحالية. حاول مرة أخرى.'
            : 'Failed to load your homework workspace. Please try again.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('titles.list')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('workspace.teacherDescription')}</p>
        </div>
        <Button onClick={() => router.push(`/${locale}/teacher/homework/new`)} startIcon={<PlusIcon className="h-5 w-5" />}>
          {t('actions.create')}
        </Button>
      </div>

      <ListKpiBar items={kpis} loading={isHomeworkLoading || isStatsLoading} />

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-4">
          <div className="form-field">
            <label className="form-label">{tCommon('actions.search')}</label>
            <Input
              value={search}
              placeholder={t('workspace.searchPlaceholder')}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            label={t('fields.class')}
            value={classId}
            onChange={(value) => {
              setClassId(value);
              setPage(1);
            }}
            options={classOptions}
          />

          <Select
            label={t('fields.subject')}
            value={subjectId}
            onChange={(value) => {
              setSubjectId(value);
              setPage(1);
            }}
            options={subjectOptions}
          />

          <Select
            label={t('fields.status')}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: '', label: t('workspace.all') },
              { value: 'active', label: t('workspace.status.active') },
              { value: 'overdue', label: t('workspace.status.overdue') },
              { value: 'completed', label: t('workspace.status.completed') },
            ]}
          />

          <div className="form-field">
            <label className="form-label">{t('workspace.dueDateFrom')}</label>
            <Input
              type="date"
              value={dueDateFrom}
              onChange={(e) => {
                setDueDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-field">
            <label className="form-label">{t('workspace.dueDateTo')}</label>
            <Input
              type="date"
              value={dueDateTo}
              onChange={(e) => {
                setDueDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as HomeworkSortBy);
              setPage(1);
            }}
            options={[
              { value: 'dueDate', label: t('workspace.sort.dueDate') },
              { value: 'createdAt', label: t('workspace.sort.createdAt') },
              { value: 'title', label: t('workspace.sort.title') },
              { value: 'totalMarks', label: t('workspace.sort.totalMarks') },
            ]}
          />

          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t('workspace.order')}
              value={sortOrder}
              onChange={(value) => {
                setSortOrder(value as HomeworkSortOrder);
                setPage(1);
              }}
              options={[
                { value: 'asc', label: t('workspace.asc') },
                { value: 'desc', label: t('workspace.desc') },
              ]}
            />
            <div className="flex items-end">
              <Button variant="outline" onClick={resetFilters}>
                {t('workspace.reset')}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <HomeworkTable
        data={homeworkList}
        isLoading={isHomeworkLoading}
        role="teacher"
        locale={locale}
        pagination={
          homeworkData
            ? {
                page: homeworkData.page,
                limit: homeworkData.limit,
                total: homeworkData.total,
                totalPages: homeworkData.totalPages,
              }
            : undefined
        }
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
