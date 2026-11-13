'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useCreateClass, useUpdateClass } from '@/lib/api/hooks/use-classes';
import { useMe } from '@/lib/api/hooks/use-auth';
import httpClient from '@/lib/api/http-client';
import { createClassSchema, type CreateClassFormValues } from '../utils/validation';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Select from '@/components/form/Select';
import { Loader2 } from 'lucide-react';
import type { ClassWithRelations } from '@/types/classes';

interface ClassFormProps {
  mode: 'create' | 'edit';
  initialData?: ClassWithRelations;
  basePath?: string;
}

/**
 * ClassForm Component
 * Reusable form for creating and editing classes
 * 
 * Features:
 * - Dynamic validation with i18n
 * - Auto-fills schoolId from current user
 * - Grade level selection
 * - Capacity settings (min/max students)
 * - Inline error handling
 * - Locale-aware navigation
 */
export function ClassForm({ mode, initialData, basePath = '' }: ClassFormProps) {
  const t = useTranslations('classes');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  // Get current user's school
  const { data: me } = useMe();

  // Fetch grade levels for selection
  const { data: gradeLevelsData } = useQuery({
    queryKey: ['grade-levels', me?.user?.schoolId],
    queryFn: () => httpClient.get<{ data: { id: string; name: string; nameAr: string }[] }>(`/grade-levels`, {
      params: { schoolId: me?.user?.schoolId, limit: 100 }
    }).then(res => res.data),
    enabled: !!me?.user?.schoolId,
  });

  const createMutation = useCreateClass();
  const updateMutation = useUpdateClass();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<CreateClassFormValues>({
    resolver: zodResolver(createClassSchema(t)),
    defaultValues: initialData ? {
      schoolId: initialData.schoolId,
      name: initialData.name,
      nameAr: initialData.nameAr || '',
      gradeLevelId: initialData.gradeLevelId,
      maxStudents: initialData.maxStudents || undefined,
      minStudents: initialData.minStudents || undefined,
    } : {
      schoolId: me?.user?.schoolId || '',
      name: '',
      nameAr: '',
      gradeLevelId: '',
      maxStudents: 35,
      minStudents: 10,
    },
  });

  const onSubmit = async (data: CreateClassFormValues) => {
    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(data);
        router.push(`${basePath}/classes`);
      } else if (initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data,
        });
        router.push(`${basePath}/classes`);
      }
    } catch (error: any) {
      console.error(error);
      const errorMessage = error.response?.data?.message || '';
      
      if (errorMessage.toLowerCase().includes('name') && errorMessage.toLowerCase().includes('already')) {
        setError('name', { type: 'manual', message: t('errors.nameExists') });
        return;
      }
      if (errorMessage.toLowerCase().includes('grade level')) {
        setError('gradeLevelId', { type: 'manual', message: t('errors.gradeLevelNotFound') });
        return;
      }
    }
  };

  const gradeLevelOptions = gradeLevelsData?.data?.map((gl) => ({
    value: gl.id,
    label: locale === 'ar' && gl.nameAr ? gl.nameAr : gl.name,
  })) || [];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">{mode === 'create' ? t('form.createTitle') : t('form.editTitle')}</h1>
        <p className="form-page-subtitle">
          {mode === 'create' ? t('form.createDescription') : t('form.editDescription')}
        </p>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.basicInfo')}</h3>
        </div>
        <div className="form-section-content space-y-4">
          <div className="form-field">
            <Label htmlFor="name">
              {t('form.name')} <span className="form-required">*</span>
            </Label>
            <Input
              id="name"
              {...register('name')}
              placeholder={t('form.namePlaceholder')}
              error={!!errors.name}
              hint={errors.name?.message}
            />
          </div>

          <div className="form-field">
            <Label htmlFor="nameAr">
              {t('form.nameAr')} <span className="text-sm text-text-secondary">({t('form.optional')})</span>
            </Label>
            <Input
              id="nameAr"
              {...register('nameAr')}
              placeholder={t('form.nameArPlaceholder')}
              dir="rtl"
              error={!!errors.nameAr}
              hint={errors.nameAr?.message}
            />
          </div>

          <div className="form-field">
            <Label htmlFor="gradeLevelId">
              {t('form.gradeLevel')} <span className="form-required">*</span>
            </Label>
            <Controller
              control={control}
              name="gradeLevelId"
              render={({ field }) => (
                <div>
                  <Select
                    options={gradeLevelOptions}
                    placeholder={t('form.gradeLevelPlaceholder')}
                    onChange={field.onChange}
                    value={field.value}
                    className={errors.gradeLevelId ? 'border-error-500' : ''}
                  />
                  {errors.gradeLevelId && <p className="form-error">{errors.gradeLevelId.message}</p>}
                </div>
              )}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.capacitySettings')}</h3>
        </div>
        <div className="form-section-content grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="form-field">
            <Label htmlFor="maxStudents">
              {t('form.maxStudents')} <span className="text-sm text-text-secondary">({t('form.optional')})</span>
            </Label>
            <Input
              id="maxStudents"
              type="number"
              {...register('maxStudents', { valueAsNumber: true })}
              placeholder={t('form.maxStudentsPlaceholder')}
              min={1}
              error={!!errors.maxStudents}
              hint={errors.maxStudents?.message}
            />
          </div>

          <div className="form-field">
            <Label htmlFor="minStudents">
              {t('form.minStudents')} <span className="text-sm text-text-secondary">({t('form.optional')})</span>
            </Label>
            <Input
              id="minStudents"
              type="number"
              {...register('minStudents', { valueAsNumber: true })}
              placeholder={t('form.minStudentsPlaceholder')}
              min={0}
              error={!!errors.minStudents}
              hint={errors.minStudents?.message}
            />
          </div>
        </div>
      </div>

      <div className="form-actions">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`${basePath}/classes`)}
          disabled={isSubmitting}
        >
          {t('actions.cancel')}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          variant="primary"
        >
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? t('actions.saving') : t('actions.save')}
        </Button>
      </div>
    </form>
  );
}

