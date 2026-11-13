'use client';

import { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateClassSubject, useUpdateClassSubject } from '@/lib/api/hooks/use-class-subjects';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { classSubjectSchema, type ClassSubjectFormValues } from '../utils/validation';
import { ClassSubjectWithRelations } from '@/types/class-subjects';
import Select from '@/components/form/Select';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface ClassSubjectFormProps {
  initialData?: ClassSubjectWithRelations;
  isEdit?: boolean;
  basePath?: string;
}

export default function ClassSubjectForm({ initialData, isEdit = false, basePath = '/admin' }: ClassSubjectFormProps) {
  const t = useTranslations('classSubjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateClassSubject();
  const updateMutation = useUpdateClassSubject();

  // Fetch Lists for Dropdowns
  const { data: classesData, isLoading: isLoadingClasses } = useClassList({ 
    schoolId: me?.user?.schoolId,
    limit: 100 // Load all for select
  });

  const { data: subjectsData, isLoading: isLoadingSubjects } = useSubjectList({ 
    schoolId: me?.user?.schoolId,
    limit: 100 
  });

  const { data: teachersData, isLoading: isLoadingTeachers } = useTeacherList({ 
    // We ideally need a filter for "schoolId" in teachers query too, assuming it exists or handled by backend scope
    // For now we assume the list returns teachers for the current user's school context
     page: 1,
     limit: 100
  });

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

  // Options
  const classOptions = useMemo(() => 
    classesData?.data.map(c => ({ value: c.id, label: c.name })) || [], 
  [classesData]);

  const subjectOptions = useMemo(() => 
    subjectsData?.data.map(s => ({ value: s.id, label: s.name })) || [], 
  [subjectsData]);

  const teacherOptions = useMemo(() => 
    teachersData?.data.map(t => ({ value: t.id, label: t.users?.fullName || 'Unknown' })) || [], 
  [teachersData]);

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

  const isLoading = isLoadingClasses || isLoadingSubjects || isLoadingTeachers;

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
                <Select
                  options={classOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.classPlaceholder')}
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
                <Select
                  options={subjectOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.subjectPlaceholder')}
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
                <Select
                  options={teacherOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('form.teacherPlaceholder')}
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
          disabled={isSubmitting || isLoading}
          startIcon={<Save className="h-4 w-4" />}
        >
          {isSubmitting ? t('actions.saving') : t(isEdit ? 'actions.save' : 'actions.create')}
        </Button>
      </div>
    </form>
  );
}

