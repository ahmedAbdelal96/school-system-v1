'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  useCreateExam,
  useUpdateExam,
  useCreateTeacherExam,
  useUpdateTeacherExam,
} from '@/lib/api/hooks/use-exams';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { createExamSchema, type CreateExamFormData } from '../utils/validation';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import {
  resolveClassLabel,
  resolveSubjectLabel,
  searchClassOptions,
  searchSubjectOptions,
} from '@/lib/api/entity-lookups';
import TextArea from '@/components/form/input/TextArea';
import { Loader2 } from 'lucide-react';
import { EXAM_TYPE_OPTIONS } from '../constants';
import { ExamEntity, ExamType } from '@/types/exam';
import type { UpdateExamDto } from '@/types/exam';

interface ExamFormProps {
  mode: 'create' | 'edit';
  initialData?: ExamEntity;
  redirectPath?: string;
  scope?: 'admin' | 'teacher';
}

export function ExamForm({
  mode,
  initialData,
  redirectPath = '/admin/exams',
  scope = 'admin',
}: ExamFormProps) {
  const t = useTranslations('exams');
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();

  const createMutation = useCreateExam();
  const updateMutation = useUpdateExam();
  const createTeacherMutation = useCreateTeacherExam();
  const updateTeacherMutation = useUpdateTeacherExam();

  const { data: teacherSubjectsData } = useMyTeacherSubjects({ enabled: scope === 'teacher' });
  const { data: teacherClassesData } = useTeacherClasses({ enabled: scope === 'teacher' });

  const subjects = teacherSubjectsData || [];
  const classes = teacherClassesData || [];
  const teacherAssignmentsReady =
    scope !== 'teacher' || (teacherSubjectsData !== undefined && teacherClassesData !== undefined);
  const hasTeacherAssignments =
    scope !== 'teacher' || ((teacherSubjectsData?.length ?? 0) > 0 && (teacherClassesData?.length ?? 0) > 0);

  const defaultValues: Partial<CreateExamFormData> = initialData
    ? {
        name: initialData.name,
        nameAr: initialData.nameAr || '',
        examType: initialData.examType,
        subjectId: initialData.subjectId,
        classId: initialData.classId,
        academicYearId: initialData.academicYearId,
        examDate: initialData.examDate ? new Date(initialData.examDate).toISOString().split('T')[0] : '',
        startTime: initialData.startTime ? new Date(initialData.startTime).toTimeString().slice(0, 8) : '',
        endTime: initialData.endTime ? new Date(initialData.endTime).toTimeString().slice(0, 8) : '',
        duration: initialData.duration,
        totalMarks: initialData.totalMarks,
        passingMarks: initialData.passingMarks,
        room: initialData.room || '',
        instructions: initialData.instructions || '',
        gradingScaleId: initialData.gradingScaleId || '',
      }
    : {
        duration: 60,
        totalMarks: 100,
        passingMarks: 50,
      };

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateExamFormData>({
    resolver: zodResolver(createExamSchema(t)),
    defaultValues,
  });

  const onSubmit = async (data: CreateExamFormData) => {
    const normalizeTime = (value: string): string => {
      const [h = '00', m = '00', s = '00'] = value.split(':');
      return `${h.padStart(2, '0')}:${m.padStart(2, '0')}:${s.padStart(2, '0')}`;
    };

    const payload: CreateExamFormData = {
      ...data,
      name: data.name.trim(),
      nameAr: data.nameAr?.trim() || '',
      room: data.room?.trim() || '',
      instructions: data.instructions?.trim() || '',
      academicYearId: data.academicYearId || undefined,
      gradingScaleId: data.gradingScaleId || undefined,
      startTime: normalizeTime(data.startTime),
      endTime: normalizeTime(data.endTime),
    };

    try {
      if (mode === 'create') {
        if (scope === 'teacher') {
          await createTeacherMutation.mutateAsync(payload);
        } else {
          await createMutation.mutateAsync(payload);
        }
      } else if (initialData?.id) {
        if (scope === 'teacher') {
          await updateTeacherMutation.mutateAsync({
            id: initialData.id,
            data: payload as unknown as UpdateExamDto,
          });
        } else {
          await updateMutation.mutateAsync({
            id: initialData.id,
            data: payload as unknown as UpdateExamDto,
          });
        }
      }
      router.push(redirectPath);
    } catch {
      // Error handled by mutation hooks
    }
  };

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    createTeacherMutation.isPending ||
    updateTeacherMutation.isPending;
  const examType = watch('examType');
  const subjectId = watch('subjectId');
  const classId = watch('classId');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      {scope === 'teacher' && teacherAssignmentsReady && !hasTeacherAssignments && (
        <div className="rounded-2xl border border-warning/20 bg-warning/5 p-4 text-sm text-warning-700">
          {t('messages.errorLoadingExam')}
        </div>
      )}
      <div className="form-page-header">
        <h1 className="form-page-title">{mode === 'create' ? t('form.create.title') : t('form.edit.title')}</h1>
        <p className="form-page-subtitle">{t('page.description')}</p>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.generalInfo')}</h3>
          <p className="form-section-description">{mode === 'create' ? t('form.create.title') : t('form.edit.title')}</p>
        </div>
        <div className="form-section-content space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              id="name"
              {...register('name')}
              label={t('form.name')}
              placeholder={t('form.namePlaceholder')}
              error={!!errors.name}
              hint={errors.name?.message}
              required
            />

            <Input
              id="nameAr"
              {...register('nameAr')}
              label={t('form.nameAr')}
              placeholder={t('form.nameArPlaceholder')}
              className="text-right"
              error={!!errors.nameAr}
              hint={errors.nameAr?.message}
            />

            <div className="form-field">
              <label className="form-label block">
                {t('form.type')} <span className="form-required">*</span>
              </label>
              <Select
                options={EXAM_TYPE_OPTIONS.map((opt) => ({ label: opt.label, value: opt.value }))}
                value={examType}
                onChange={(val) => setValue('examType', val as ExamType, { shouldValidate: true })}
                placeholder={t('form.typePlaceholder')}
                error={errors.examType?.message}
              />
              {errors.examType && <p className="form-error mt-1">{errors.examType.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-field">
              <label className="form-label block">
                {t('form.subject')} <span className="form-required">*</span>
              </label>
              {scope === 'teacher' ? (
                <Select
                  options={subjects.map((s: any) => ({
                    label: s.subjects?.name || s.name || '',
                    value: s.subjects?.id || s.id || s.subjectId,
                  }))}
                  value={subjectId}
                  onChange={(val) => setValue('subjectId', val, { shouldValidate: true })}
                  placeholder={t('form.subjectPlaceholder')}
                  error={errors.subjectId?.message}
                />
              ) : (
                <AsyncFilterCombobox
                  value={subjectId}
                  placeholder={t('form.subjectPlaceholder')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchSubjectOptions(search, isAr)}
                  resolveLabel={(id) => resolveSubjectLabel(id, isAr)}
                  onChange={(val) => setValue('subjectId', val, { shouldValidate: true })}
                  allowClear={false}
                />
              )}
              {errors.subjectId && <p className="form-error mt-1">{errors.subjectId.message}</p>}
            </div>

            <div className="form-field">
              <label className="form-label block">
                {t('form.class')} <span className="form-required">*</span>
              </label>
              {scope === 'teacher' ? (
                <Select
                  options={classes.map((c: any) => ({
                    label: c.nameAr || c.name || c.classes?.name || '',
                    value: c.id,
                  }))}
                  value={classId}
                  onChange={(val) => setValue('classId', val, { shouldValidate: true })}
                  placeholder={t('form.classPlaceholder')}
                  error={errors.classId?.message}
                />
              ) : (
                <AsyncFilterCombobox
                  value={classId}
                  placeholder={t('form.classPlaceholder')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchClassOptions(search, isAr)}
                  resolveLabel={(id) => resolveClassLabel(id, isAr)}
                  onChange={(val) => setValue('classId', val, { shouldValidate: true })}
                  allowClear={false}
                />
              )}
              {errors.classId && <p className="form-error mt-1">{errors.classId.message}</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.schedule')}</h3>
        </div>
        <div className="form-section-content space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              type="date"
              id="examDate"
              {...register('examDate')}
              label={t('form.date')}
              error={!!errors.examDate}
              hint={errors.examDate?.message}
              required
            />

            <Input
              id="room"
              {...register('room')}
              label={t('form.room')}
              placeholder={t('form.roomPlaceholder')}
              error={!!errors.room}
              hint={errors.room?.message}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input
              type="time"
              step="1"
              id="startTime"
              {...register('startTime')}
              label={t('form.startTime')}
              error={!!errors.startTime}
              hint={errors.startTime?.message}
              required
            />

            <Input
              type="time"
              step="1"
              id="endTime"
              {...register('endTime')}
              label={t('form.endTime')}
              error={!!errors.endTime}
              hint={errors.endTime?.message}
              required
            />

            <Input
              type="number"
              id="duration"
              {...register('duration')}
              label={t('form.duration')}
              error={!!errors.duration}
              hint={errors.duration?.message}
              required
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.grading')}</h3>
        </div>
        <div className="form-section-content space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              type="number"
              id="totalMarks"
              {...register('totalMarks')}
              label={t('form.totalMarks')}
              error={!!errors.totalMarks}
              hint={errors.totalMarks?.message}
              required
            />

            <Input
              type="number"
              id="passingMarks"
              {...register('passingMarks')}
              label={t('form.passingMarks')}
              error={!!errors.passingMarks}
              hint={errors.passingMarks?.message}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label block">{t('form.instructions')}</label>
            <Controller
              name="instructions"
              control={control}
              render={({ field }) => (
                <TextArea
                  placeholder={t('form.instructionsPlaceholder')}
                  className="h-24"
                  value={field.value || ''}
                  onChange={field.onChange}
                  error={!!errors.instructions}
                  hint={errors.instructions?.message}
                />
              )}
            />
          </div>
        </div>
      </div>

      <div className="form-actions">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isPending}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {mode === 'create' ? t('form.save') : t('form.update')}
        </Button>
      </div>
    </form>
  );
}
