'use client';

import React, { useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { useTeacherHomework, useUpdateTeacherHomework } from '@/lib/api/hooks/use-homework';
import { homeworkApi } from '@/lib/api/homework';
import { HomeworkForm } from '@/features/homework/components/HomeworkForm';
import type { HomeworkFormData } from '@/features/homework/utils/validation';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function EditHomeworkPage() {
  const t = useTranslations('homework');
  const locale = useLocale();
  const router = useRouter();
  const params = useParams();
  const homeworkId = params.id as string;

  const {
    data: homeworkResponse,
    isLoading: homeworkLoading,
    isError: homeworkError,
  } = useTeacherHomework(homeworkId);
  const { data: classes, isLoading: classesLoading, isError: classesError } = useTeacherClasses();
  const {
    data: teacherSubjects,
    isLoading: subjectsLoading,
    isError: subjectsError,
  } = useMyTeacherSubjects();
  const { mutateAsync: updateHomework, isPending } = useUpdateTeacherHomework();
  const [attachmentError, setAttachmentError] = React.useState(false);
  const [savingFile, setSavingFile] = React.useState(false);

  const homework = homeworkResponse?.data;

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

  const handleSubmit = async (data: HomeworkFormData, file?: File) => {
    setAttachmentError(false);
    try {
      setSavingFile(true);
      const { classId, subjectId, ...changes } = data; void classId; void subjectId;
      await updateHomework({ id: homeworkId, data: { ...changes, attachmentUrl: file ? undefined : data.attachmentUrl || undefined, totalMarks: data.totalMarks ?? undefined } });
      if (file) await homeworkApi.uploadTeacherAttachment(homeworkId, file);
      router.push(`/${locale}/teacher/homework`);
    } catch { setAttachmentError(true); } finally { setSavingFile(false); }
  };

  if (homeworkLoading || classesLoading || subjectsLoading) {
    return (
      <div className="container mx-auto max-w-4xl p-6">
        <Skeleton className="mb-4 h-10 w-56" />
        <Skeleton className="h-[32rem] rounded-2xl" />
      </div>
    );
  }

  if (homeworkError || classesError || subjectsError || !homework) {
    return (
      <div className="container mx-auto max-w-4xl p-6">
        <Card>
          <CardContent className="py-12 text-center text-sm text-error-700">
            {locale === 'ar'
              ? 'تعذر تحميل الواجب أو التحقق من ملكيته.'
              : 'Failed to load the homework assignment or verify ownership.'}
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
                ? 'لا توجد فصول أو مواد مسندة إليك لتعديل هذا الواجب.'
                : 'No assigned classes or subjects are available to edit this homework.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-text-primary">{t('titles.edit')}</h1>
        <p className="mt-1 text-text-muted">
          {locale === 'ar'
            ? 'حدّث تفاصيل الواجب فقط ضمن نطاق الفصول والمواد المسندة إليك.'
            : 'Update homework only within your assigned classes and subjects.'}
        </p>
      </div>

      {attachmentError && <p role="alert" className="mb-4 text-error-600">{locale === 'ar' ? 'تعذر حفظ التعديلات أو المرفق. حاول مرة أخرى.' : 'Could not save changes or the attachment. Try again.'}</p>}
      <HomeworkForm
        title={t('titles.edit')}
        initialData={homework}
        onSubmit={handleSubmit}
        isLoading={isPending || savingFile}
        classes={classOptions}
        subjects={subjectOptions}
        locale={locale}
      />
    </div>
  );
}
