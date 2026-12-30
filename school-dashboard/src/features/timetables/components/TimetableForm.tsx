'use client';

import React from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { useCreateTimetable, useUpdateTimetable } from '@/lib/api/hooks/use-timetables';
import { createTimetableSchema, type CreateTimetableFormValues } from '../utils/validation';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveClassLabel, resolveSubjectLabel, searchClassOptions, searchSubjectOptions, searchTeacherOptions } from '@/lib/api/entity-lookups';
import type { TimetableEntity } from '@/types/timetable';

interface TimetableFormProps {
  mode: 'create' | 'edit';
  initialData?: TimetableEntity;
  basePath?: string;
}

const DAYS_OF_WEEK = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

export function TimetableForm({ mode, initialData, basePath = '' }: TimetableFormProps) {
  const t = useTranslations('timetables');
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();
  const schoolId = me?.user?.schoolId;

  // Mutations
  const createMutation = useCreateTimetable();
  const updateMutation = useUpdateTimetable();

  


  const { data: academicYearsData } = useAllAcademicYears();
  
  // Watch academicYearId to fetch terms
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
  } = useForm<CreateTimetableFormValues>({
    resolver: zodResolver(createTimetableSchema(t)),
    defaultValues: initialData ? {
      schoolId: initialData.schoolId,
      academicYearId: initialData.academicYearId || undefined,
      termId: initialData.termId || undefined,
      classId: initialData.classId,
      subjectId: initialData.subjectId,
      teacherId: initialData.teacherId || undefined,
      dayOfWeek: initialData.dayOfWeek,
      startTime: initialData.startTime,
      endTime: initialData.endTime,
      periodNumber: initialData.periodNumber || undefined,
      location: initialData.location || undefined,
    } : {
      schoolId: schoolId || '',
      academicYearId: '',
      termId: '',
      classId: '',
      subjectId: '',
      teacherId: '',
      dayOfWeek: 'Sunday',
      startTime: '08:00',
      endTime: '09:00',
      periodNumber: 1,
      location: '',
    },
  });

  const selectedAcademicYearId = watch('academicYearId');
  const { data: termsData } = useAcademicTerms(selectedAcademicYearId || '');

  React.useEffect(() => {
    if (mode === 'create' && academicYearsData?.data && !initialData) {
      const activeYear = academicYearsData.data.find(ay => ay.status === 'active');
      if (activeYear) {
        setValue('academicYearId', activeYear.id);
        setValue('schoolId', schoolId || '');
      }
    }
  }, [academicYearsData, schoolId, mode, initialData, setValue]);

  // Set active term automatically
  React.useEffect(() => {
    if (mode === 'create' && termsData && !initialData && !watch('termId')) {
      const activeTerm = termsData.find((term: any) => term.status === 'active');
      if (activeTerm) {
        setValue('termId', activeTerm.id);
      }
    }
  }, [termsData, mode, initialData, setValue, watch]);

  const onSubmit = async (data: CreateTimetableFormValues) => {
    try {
      // Ensure academicYearId is not an empty string (backend requirement)
      const payload = {
        ...data,
        academicYearId: data.academicYearId || undefined,
        termId: data.termId || undefined,
      };

      if (mode === 'create') {
        await createMutation.mutateAsync(payload);
      } else if (initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: payload,
        });
      }
      router.back();
    } catch (error) {
      console.error('Failed to save timetable:', error);
    }
  };

  // Prepare Options
  const academicYearOptions = academicYearsData?.data?.map(ay => ({ value: ay.id, label: locale === 'ar' && ay.nameAr ? ay.nameAr : ay.name })) || [];
  const termOptions = termsData?.map((term: any) => ({ 
    value: term.id, 
    label: locale === 'ar' && term.nameAr ? term.nameAr : term.name 
  })) || [];
  const dayOptions = DAYS_OF_WEEK.map(day => ({ value: day, label: t(`grid.days.${day}`) }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">{mode === 'create' ? t('form.title') : t('form.editTitle')}</h1>
        <p className="form-page-subtitle">{t('page.description')}</p>
      </div>

      <div className="form-section">
        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Academic Year Selection */}
          <div className="space-y-2">
            <Label htmlFor="academicYearId">{t('form.academicYear')} <span className="form-required">*</span></Label>
            <Controller
              control={control}
              name="academicYearId"
              render={({ field }) => (
                <Select
                  options={academicYearOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.placeholders.selectAcademicYear')}
                  className={errors.academicYearId ? 'border-error-500' : ''}
                />
              )}
            />
            {errors.academicYearId && <p className="form-error">{errors.academicYearId.message}</p>}
          </div>

          {/* Term Selection */}
          <div className="space-y-2">
            <Label htmlFor="termId">{t('form.term')}</Label>
            <Controller
              control={control}
              name="termId"
              render={({ field }) => (
                <Select
                  options={termOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.placeholders.selectTerm')}
                  disabled={!selectedAcademicYearId}
                />
              )}
            />
          </div>

          {/* Class Selection */}
          <div className="space-y-2">
            <Label htmlFor="classId">{t('form.class')} <span className="form-required">*</span></Label>
            <Controller
              control={control}
              name="classId"
              render={({ field }) => (
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.placeholders.selectClass')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchClassOptions(search, isAr, { schoolId })}
                  resolveLabel={(id) => resolveClassLabel(id, isAr)}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.classId && <p className="form-error">{errors.classId.message}</p>}
          </div>

          {/* Subject Selection */}
          <div className="space-y-2">
            <Label htmlFor="subjectId">{t('form.subject')} <span className="form-required">*</span></Label>
            <Controller
              control={control}
              name="subjectId"
              render={({ field }) => (
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.placeholders.selectSubject')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchSubjectOptions(search, isAr, { schoolId })}
                  resolveLabel={(id) => resolveSubjectLabel(id, isAr)}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.subjectId && <p className="form-error">{errors.subjectId.message}</p>}
          </div>

          {/* Teacher Selection */}
          <div className="space-y-2">
            <Label htmlFor="teacherId">{t('form.teacher')}</Label>
            <Controller
              control={control}
              name="teacherId"
              render={({ field }) => (
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.placeholders.selectTeacher')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchTeacherOptions(search, isAr, { schoolId, valueField: 'userId' })}
                  valueLabel={initialData?.teacherName}
                  onChange={field.onChange}
                />
              )}
            />
          </div>

          {/* Day of Week */}
          <div className="space-y-2">
            <Label htmlFor="dayOfWeek">{t('form.dayOfWeek')} <span className="form-required">*</span></Label>
            <Controller
              control={control}
              name="dayOfWeek"
              render={({ field }) => (
                <Select
                  options={dayOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.placeholders.selectDay')}
                />
              )}
            />
          </div>

          {/* Start Time */}
          <div className="space-y-2">
            <Label htmlFor="startTime">{t('form.startTime')} <span className="form-required">*</span></Label>
            <Input
              id="startTime"
              type="time"
              {...register('startTime')}
              error={!!errors.startTime}
              hint={errors.startTime?.message}
            />
          </div>

          {/* End Time */}
          <div className="space-y-2">
            <Label htmlFor="endTime">{t('form.endTime')} <span className="form-required">*</span></Label>
            <Input
              id="endTime"
              type="time"
              {...register('endTime')}
              error={!!errors.endTime}
              hint={errors.endTime?.message}
            />
          </div>

          {/* Period Number */}
          <div className="space-y-2">
            <Label htmlFor="periodNumber">{t('form.periodNumber')}</Label>
            <Input
              id="periodNumber"
              type="number"
              {...register('periodNumber', { valueAsNumber: true })}
              placeholder="e.g. 1"
            />
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label htmlFor="location">{t('form.location')}</Label>
            <Input
              id="location"
              {...register('location')}
              placeholder={t('form.placeholders.enterLocation')}
            />
          </div>
        </div>
      </div>

      <div className="form-actions">
        <Button variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting} isLoading={isSubmitting}>
          {t('form.submit')}
        </Button>
      </div>
    </form>
  );
}


