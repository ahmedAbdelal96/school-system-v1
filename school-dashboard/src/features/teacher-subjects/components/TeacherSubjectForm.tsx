'use client';

import { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateTeacherSubject, useUpdateTeacherSubject } from '@/lib/api/hooks/use-teacher-subjects';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { teacherSubjectSchema, type TeacherSubjectFormValues } from '../utils/validation';
import { TeacherSubjectWithRelations } from '@/types/teacher-subjects';
import Select from '@/components/form/Select';
import Input from '@/components/form/input/InputField';
import TextArea from '@/components/form/input/TextArea';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface TeacherSubjectFormProps {
  initialData?: TeacherSubjectWithRelations;
  isEdit?: boolean;
  basePath?: string;
}

export default function TeacherSubjectForm({ initialData, isEdit = false, basePath = '/admin' }: TeacherSubjectFormProps) {
  const t = useTranslations('teacherSubjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateTeacherSubject();
  const updateMutation = useUpdateTeacherSubject();

  // Fetch Lists
  const { data: subjectsData, isLoading: isLoadingSubjects } = useSubjectList({ 
    schoolId: me?.user?.schoolId,
    limit: 100 
  });

  const { data: teachersData, isLoading: isLoadingTeachers } = useTeacherList({ 
     page: 1,
     limit: 100
  });

  const form = useForm<TeacherSubjectFormValues>({
    resolver: zodResolver(teacherSubjectSchema(t)),
    defaultValues: {
      schoolId: me?.user?.schoolId || '',
      teacherId: initialData?.teacherId || '',
      subjectId: initialData?.subjectId || '',
      qualificationLevel: initialData?.qualificationLevel || '',
      yearsOfExperience: initialData?.yearsOfExperience || 0,
      notes: initialData?.notes || '',
      isActive: initialData?.isActive ?? true,
    },
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = form;

  // Watch schoolId
  useEffect(() => {
    if (me?.user?.schoolId) {
      setValue('schoolId', me.user.schoolId);
    }
  }, [me, setValue]);

  // Options
  const subjectOptions = useMemo(() => 
    subjectsData?.data.map(s => ({ value: s.id, label: s.name })) || [], 
  [subjectsData]);

  const teacherOptions = useMemo(() => 
    teachersData?.data.map(t => ({ value: t.id, label: t.users?.fullName || 'Unknown' })) || [], 
  [teachersData]);

  const onSubmit = async (data: TeacherSubjectFormValues) => {
    try {
      if (isEdit && initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            qualificationLevel: data.qualificationLevel || undefined,
            yearsOfExperience: data.yearsOfExperience,
            notes: data.notes || undefined,
            isActive: data.isActive,
          },
        });
      } else {
        await createMutation.mutateAsync(data);
      }
      router.push(`/${locale}${basePath}/academics/teacher-subjects`);
    } catch (error: any) {
      console.error('Submission error:', error);
    }
  };

  const isLoading = isLoadingSubjects || isLoadingTeachers;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">{isEdit ? t('page.editTitle') : t('page.createTitle')}</h1>
        <p className="form-page-subtitle">{t('page.description')}</p>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.basicInfo')}</h3>
        </div>
        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
          
          {/* Teacher Select */}
          <Controller
            name="teacherId"
            control={control}
            render={({ field }) => (
              <div className="space-y-1.5">
                <label className="form-label">
                  {t('form.teacher')} <span className="form-required">*</span>
                </label>
                <Select
                  options={teacherOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.teacherPlaceholder')}
                  disabled={isEdit} 
                />
                {errors.teacherId?.message && (
                  <p className="form-error">{errors.teacherId.message}</p>
                )}
              </div>
            )}
          />

          {/* Subject Select */}
          <Controller
            name="subjectId"
            control={control}
            render={({ field }) => (
              <div className="space-y-1.5">
                <label className="form-label">
                  {t('form.subject')} <span className="form-required">*</span>
                </label>
                <Select
                  options={subjectOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.subjectPlaceholder')}
                  disabled={isEdit} 
                />
                {errors.subjectId?.message && (
                  <p className="form-error">{errors.subjectId.message}</p>
                )}
              </div>
            )}
          />

          {/* Qualification Level */}
          <Input
            label={t('form.qualification')}
            placeholder={t('form.qualificationPlaceholder')}
            error={!!errors.qualificationLevel?.message}
            hint={errors.qualificationLevel?.message}
            {...register('qualificationLevel')}
          />

          {/* Years of Experience */}
          <Input
            type="number"
            label={t('form.experience')}
            placeholder={t('form.experiencePlaceholder')}
            error={!!errors.yearsOfExperience?.message}
            hint={errors.yearsOfExperience?.message}
            {...register('yearsOfExperience', { valueAsNumber: true })}
          />
          
          {/* Active Status Toggle */}
          <div className="flex items-center gap-3 md:col-span-2">
             <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                className="w-4 h-4 text-primary rounded border-border-strong focus:ring-primary"
                {...register('isActive')}
              />
              <span className="text-sm font-medium text-text-primary">{t('form.isActive')}</span>
             </label>
          </div>

          {/* Notes */}
          <div className="md:col-span-2 space-y-1.5">
            <label className="form-label">
              {t('form.notes')}
            </label>
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <TextArea
                  placeholder={t('form.notesPlaceholder')}
                  error={!!errors.notes?.message}
                  value={field.value || ''}
                  onChange={field.onChange}
                  rows={3}
                />
              )}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="form-actions">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isSubmitting}
        >
          {t('actions.cancel')}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || isLoading}
          startIcon={<Save className="h-4 w-4" />}
        >
          {isSubmitting ? t('actions.saving') : t(isEdit ? 'actions.save' : 'actions.create')}
        </Button>
      </div>
    </form>
  );
}


