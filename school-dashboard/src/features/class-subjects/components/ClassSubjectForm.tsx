'use client';

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateClassSubject, useUpdateClassSubject } from '@/lib/api/hooks/use-class-subjects';
import { classSubjectSchema, type ClassSubjectFormValues } from '../utils/validation';
import { ClassSubjectWithRelations } from '@/types/class-subjects';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveClassLabel, resolveSubjectLabel, resolveTeacherLabel, searchClassOptions, searchSubjectOptions, searchTeacherOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface ClassSubjectFormProps {
  initialData?: ClassSubjectWithRelations;
  isEdit?: boolean;
  basePath?: string;
}

export default function ClassSubjectForm({ initialData, isEdit = false, basePath = '/admin' }: ClassSubjectFormProps) {
  const t = useTranslations('classSubjects');
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateClassSubject();
  const updateMutation = useUpdateClassSubject();




  const form = useForm<ClassSubjectFormValues>({
    resolver: zodResolver(classSubjectSchema(t)),
    defaultValues: {
      schoolId: me?.user?.schoolId || '',
      classId: initialData?.classId || '',
      subjectId: initialData?.subjectId || '',
      teacherId: initialData?.teacherId || '',
    },
  });

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  // Watch schoolId
  useEffect(() => {
    if (me?.user?.schoolId) {
      setValue('schoolId', me.user.schoolId);
    }
  }, [me, setValue]);

  const onSubmit = async (data: ClassSubjectFormValues) => {
    try {
      if (isEdit && initialData) {
        // Only teacher update is supported for existing relation usually
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            teacherId: data.teacherId,
          },
        });
      } else {
        await createMutation.mutateAsync(data);
      }
      router.push(`/${locale}${basePath}/academics/class-subjects`);
    } catch (error: any) {
      console.error('Submission error:', error);
      // Errors handled by mutation hook for toast, but can map field errors here if needed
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
          
          {/* Class Select */}
          <Controller
            name="classId"
            control={control}
            render={({ field }) => (
              <div className="space-y-1.5">
                <label className="form-label">
                  {t('form.class')} <span className="form-required">*</span>
                </label>
                <AsyncFilterCombobox
                  value={field.value}
                  placeholder={t('form.classPlaceholder')}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchClassOptions(search, isAr, { schoolId: me?.user?.schoolId })}
                  resolveLabel={(id) => resolveClassLabel(id, isAr)}
                  onChange={field.onChange}
                />
                {errors.classId?.message && (
                  <p className="form-error">{errors.classId.message}</p>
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
                />
                {errors.subjectId?.message && (
                  <p className="form-error">{errors.subjectId.message}</p>
                )}
              </div>
            )}
          />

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
                />
                {errors.teacherId?.message && (
                  <p className="form-error">{errors.teacherId.message}</p>
                )}
              </div>
            )}
          />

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

