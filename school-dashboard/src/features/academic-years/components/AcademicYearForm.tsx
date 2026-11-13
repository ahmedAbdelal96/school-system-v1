'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateAcademicYear, useUpdateAcademicYear } from '@/lib/api/hooks/use-academic-years';
import { academicYearSchema, type AcademicYearFormValues } from '../utils/validation';
import { AcademicYearEntity } from '@/types/academic-years';
import Input from '@/components/form/input/InputField';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface AcademicYearFormProps {
  initialData?: AcademicYearEntity;
  isEdit?: boolean;
  basePath?: string;
}

export default function AcademicYearForm({ initialData, isEdit = false, basePath = '' }: AcademicYearFormProps) {
  const t = useTranslations('academicYears');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateAcademicYear();
  const updateMutation = useUpdateAcademicYear();

  const form = useForm<AcademicYearFormValues>({
    resolver: zodResolver(academicYearSchema(t)),
    defaultValues: {
      schoolId: me?.user?.schoolId || '',
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      startDate: initialData?.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : '',
      endDate: initialData?.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : '',
    },
  });

  const {
    register,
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

  const onSubmit = async (data: AcademicYearFormValues) => {
    try {
      if (isEdit && initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
              name: data.name,
              nameAr: data.nameAr,
              startDate: new Date(data.startDate).toISOString(),
              endDate: new Date(data.endDate).toISOString(),
          },
        });
      } else {
        await createMutation.mutateAsync({
            ...data,
            startDate: new Date(data.startDate).toISOString(),
            endDate: new Date(data.endDate).toISOString(),
        });
      }
      router.push(`${basePath}/academic-years`);
    } catch (error: any) {
      console.error('Submission error:', error);
      const errorMessage = error.response?.data?.message || '';

      if (errorMessage.toLowerCase().includes('name') && errorMessage.toLowerCase().includes('exists')) {
        setError('name', {
          type: 'manual',
          message: t('validation.nameExists') || 'Name already exists', // Fallback if key missing
        });
      }
    }
  };

  // Business Rules Validation
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const initialStartDate = initialData?.startDate ? new Date(initialData.startDate) : null;
  const initialEndDate = initialData?.endDate ? new Date(initialData.endDate) : null;

  // Rule 1: Cannot edit if year has ended
  const isYearEnded = !!(initialEndDate && initialEndDate < today);

  // Rule 2: Cannot edit start date if year has started
  const isYearStarted = !!(initialStartDate && initialStartDate <= today);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">{isEdit ? t('edit') : t('new')}</h1>
        <p className="form-page-subtitle">{t('title')}</p>
      </div>

      {isEdit && isYearEnded && (
        <div className="bg-warning-50 text-warning-700 p-4 rounded-lg flex items-center gap-2 text-sm border border-warning-200">
          <span className="font-bold">Notice:</span> 
          {t('validation.yearEndedEditLocked')}
        </div>
      )}

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.basicInfo')}</h3>
        </div>
        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
          
          {/* Name (English) */}
          <Input
            label={t('form.name')}
            placeholder={t('form.namePlaceholder')}
            error={!!errors.name?.message}
            hint={errors.name?.message}
            {...register('name')}
            required
            dir="ltr"
            disabled={isSubmitting || (isEdit && isYearEnded)}
          />

          {/* Name (Arabic) */}
          <Input
            label={t('form.nameAr')}
            placeholder={t('form.nameArPlaceholder')}
            error={!!errors.nameAr?.message}
            hint={errors.nameAr?.message}
            {...register('nameAr')}
            dir="rtl"
            disabled={isSubmitting || (isEdit && isYearEnded)}
          />

          {/* Start Date */}
          <Input
            type="date"
            label={t('form.startDate')}
            error={!!errors.startDate?.message}
            hint={
              isEdit && isYearStarted 
                ? t('validation.yearStartedStartDateLocked') 
                : errors.startDate?.message
            }
            {...register('startDate')}
            required
            disabled={isSubmitting || (isEdit && (isYearStarted || isYearEnded))}
            title={isEdit && isYearStarted ? t('validation.yearStartedStartDateLocked') : ''}
          />

          {/* End Date */}
          <Input
            type="date"
            label={t('form.endDate')}
            error={!!errors.endDate?.message}
            hint={errors.endDate?.message}
            {...register('endDate')}
            required
            disabled={isSubmitting || (isEdit && isYearEnded)}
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
        {!isYearEnded && (
          <Button
            type="submit"
            disabled={isSubmitting}
            startIcon={<Save className="h-4 w-4" />}
          >
            {isSubmitting ? t('actions.saving') : t(isEdit ? 'actions.save' : 'actions.create')}
          </Button>
        )}
      </div>
    </form>
  );
}

