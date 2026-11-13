'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateGradeLevel, useUpdateGradeLevel } from '@/lib/api/hooks/use-grade-levels';
import { gradeLevelSchema, type GradeLevelFormValues } from '../utils/validation';
import { GradeLevelEntity, StageType } from '@/types/grade-levels';
import Input from '@/components/form/input/InputField';
import TextArea from '@/components/form/input/TextAreaField';
import Select from '@/components/form/Select';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface GradeLevelFormProps {
  initialData?: GradeLevelEntity;
  isEdit?: boolean;
  basePath?: string;
}

export default function GradeLevelForm({ initialData, isEdit = false, basePath = '' }: GradeLevelFormProps) {
  const t = useTranslations('gradeLevels');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateGradeLevel();
  const updateMutation = useUpdateGradeLevel();

  const form = useForm<GradeLevelFormValues>({
    resolver: zodResolver(gradeLevelSchema(t)),
    defaultValues: {
      schoolId: me?.user?.schoolId || '',
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      code: initialData?.code || '',
      stage: initialData?.stage || undefined,
      description: initialData?.description || '',
      displayOrder: initialData?.displayOrder || 1,
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = form;

  // Watch schoolId to ensure it's set
  useEffect(() => {
    if (me?.user?.schoolId) {
      setValue('schoolId', me.user.schoolId);
    }
  }, [me, setValue]);

  const stageOptions = Object.values(StageType).map((stage) => ({
    value: stage,
    label: t(`stages.${stage}`),
  }));

  const onSubmit = async (data: GradeLevelFormValues) => {
    try {
      if (isEdit && initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            name: data.name,
            nameAr: data.nameAr,
            code: data.code,
            stage: data.stage,
            description: data.description,
            // displayOrder is usually handled via reorder, but editable here if needed
          },
        });
      } else {
        await createMutation.mutateAsync(data);
      }
      router.push(`${basePath}/grade-levels`);
    } catch (error: any) {
      console.error('Submission error:', error);
      const errorMessage = error.response?.data?.message || '';
      
      if (errorMessage.toLowerCase().includes('code') && errorMessage.toLowerCase().includes('exists')) {
        setError('code', {
          type: 'manual',
          message: t('errors.codeExists'),
        });
      }
      if (errorMessage.toLowerCase().includes('name') && errorMessage.toLowerCase().includes('exists')) {
        setError('name', {
          type: 'manual',
          message: t('errors.nameExists'),
        });
      }
    }
  };

  const currentStage = watch('stage');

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
          {/* Name (English) */}
          <Input
            label={t('form.name')}
            placeholder={t('form.namePlaceholder')}
            error={errors.name?.message}
            {...register('name')}
            required
            dir="ltr"
          />

          {/* Name (Arabic) */}
          <Input
            label={t('form.nameAr')}
            placeholder={t('form.nameArPlaceholder')}
            error={errors.nameAr?.message}
            {...register('nameAr')}
            dir="rtl"
          />

          {/* Code */}
          <Input
            label={t('form.code')}
            placeholder={t('form.codePlaceholder')}
            error={errors.code?.message}
            {...register('code')}
            required
            className="uppercase"
          />

          {/* Stage */}
          <div className="form-field">
            <Select
              label={t('form.stage')}
              options={stageOptions}
              value={currentStage}
              onChange={(value) => setValue('stage', value as StageType, { shouldValidate: true })}
              placeholder={t('form.stagePlaceholder')}
              error={errors.stage?.message}
            />
          </div>

          {/* Display Order */}
          <Input
            label={t('form.displayOrder')}
            placeholder={t('form.displayOrderPlaceholder')}
            type="number"
            error={errors.displayOrder?.message}
            {...register('displayOrder')}
            required
          />

          {/* Description */}
          <div className="md:col-span-2">
            <TextArea
              label={t('form.description')}
              placeholder={t('form.descriptionPlaceholder')}
              error={Boolean(errors.description)}
              hint={errors.description?.message}
              value={watch('description') || ''}
              onChange={(value) => setValue('description', value, { shouldValidate: true })}
              rows={3}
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
          isLoading={isSubmitting}
          startIcon={<Save className="h-4 w-4" />}
        >
          {t(isEdit ? 'actions.save' : 'actions.create')}
        </Button>
      </div>
    </form>
  );
}

