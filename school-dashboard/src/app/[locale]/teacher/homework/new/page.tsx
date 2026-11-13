'use client';

import React, { useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCreateTeacherHomework } from '@/lib/api/hooks/use-homework';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { HomeworkForm } from '@/features/homework/components/HomeworkForm';
import type { HomeworkFormData } from '@/features/homework/utils/validation';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function CreateHomeworkPage() {
  const t = useTranslations('homework');
  const locale = useLocale();
  const router = useRouter();

  const { data: classes, isLoading: classesLoading, isError: classesError } = useTeacherClasses();
  const {
    data: teacherSubjects,
    isLoading: subjectsLoading,
    isError: subjectsError,
  } = useMyTeacherSubjects();
  const { mutate: createHomework, isPending } = useCreateTeacherHomework();

  const classOptions = useMemo(
    () =>
      (classes ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr ?? undefined,
      })),
    [classes],
  );

  const subjectOptions = useMemo(() => {
    const uniqueSubjects = new Map<string, { id: string; name: string; nameAr?: string }>();

    (teacherSubjects ?? []).forEach((assignment) => {
      const subject = assignment.subjects;
      if (!subject || uniqueSubjects.has(subject.id)) return;

      uniqueSubjects.set(subject.id, {
        id: subject.id,
        name: subject.name,
        nameAr: subject.nameAr ?? undefined,
      });
    });

    return Array.from(uniqueSubjects.values());
  }, [teacherSubjects]);

  const handleSubmit = (data: HomeworkFormData) => {
    const payload = {
      ...data,
      totalMarks: data.totalMarks ?? undefined,
    };

    createHomework(payload, {
      onSuccess: () => {
        router.push(`/${locale}/teacher/homework`);
      },
    });
  };

  if (classesLoading || subjectsLoading) {
    return (
      <div className="container mx-auto max-w-4xl p-6">
        <Skeleton className="mb-4 h-10 w-56" />
        <Skeleton className="h-[32rem] rounded-2xl" />
      </div>
    );
  }

  if (classesError || subjectsError) {
    return (
      <div className="container mx-auto max-w-4xl p-6">
        <Card>
          <CardContent className="py-12 text-center text-sm text-error-700">
            {locale === 'ar'
              ? 'تعذر تحميل الفصول أو المواد المرتبطة بحسابك.'
              : 'Failed to load your assigned classes or subjects.'}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (classOptions.length === 0 || subjectOptions.length === 0) {
    return (
      <div className="container mx-auto max-w-4xl p-6">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-text-primary font-medium">
              {locale === 'ar'
                ? 'لا توجد فصول أو مواد مسندة إليك بعد.'
                : 'No assigned classes or subjects are available yet.'}
            </p>
            <p className="mt-2 text-sm text-text-secondary">
              {locale === 'ar'
                ? 'يجب ربط حسابك بالفصول والمواد المناسبة قبل إنشاء واجب.'
                : 'Your account needs assigned classes and subjects before creating homework.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-text-primary">{t('titles.create')}</h1>
        <p className="mt-1 text-text-muted">
          {locale === 'ar'
            ? 'أنشئ واجبًا جديدًا فقط ضمن الفصول والمواد المسندة إليك.'
            : 'Create homework only for your assigned classes and subjects.'}
        </p>
      </div>

      <HomeworkForm
        title={t('titles.create')}
        onSubmit={handleSubmit}
        isLoading={isPending}
        classes={classOptions}
        subjects={subjectOptions}
        locale={locale}
      />
    </div>
  );
}
