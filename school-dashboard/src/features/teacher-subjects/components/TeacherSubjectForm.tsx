'use client';

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateTeacherSubject, useUpdateTeacherSubject } from '@/lib/api/hooks/use-teacher-subjects';
import { teacherSubjectSchema, type TeacherSubjectFormValues } from '../utils/validation';
import { TeacherSubjectWithRelations } from '@/types/teacher-subjects';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveSubjectLabel, resolveTeacherLabel, searchSubjectOptions, searchTeacherOptions } from '@/lib/api/entity-lookups';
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
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateTeacherSubject();
  const updateMutation = useUpdateTeacherSubject();

  // Fetch Lists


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
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.teacherPlaceholder')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchTeacherOptions(search, isAr)}
                  resolveLabel={(id) => resolveTeacherLabel(id, isAr)}
                  onChange={field.onChange}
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
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.subjectPlaceholder')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchSubjectOptions(search, isAr, { schoolId: me?.user?.schoolId })}
                  resolveLabel={(id) => resolveSubjectLabel(id, isAr)}
                  onChange={field.onChange}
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
          disabled={isSubmitting}
          startIcon={<Save className="h-4 w-4" />}
        >
          {isSubmitting ? t('actions.saving') : t(isEdit ? 'actions.save' : 'actions.create')}
        </Button>
      </div>
    </form>
  );
}


