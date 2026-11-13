'use client';

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useCreateSubject, useUpdateSubject } from '@/lib/api/hooks/use-subjects';
import { subjectSchema, type SubjectFormValues } from '../utils/validation';
import { SubjectEntity } from '@/types/subjects';
import Input from '@/components/form/input/InputField';
import TextArea from '@/components/form/input/TextArea';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';
import { Save } from 'lucide-react';

interface SubjectFormProps {
  initialData?: SubjectEntity;
  isEdit?: boolean;
  basePath?: string;
}

export default function SubjectForm({ initialData, isEdit = false, basePath = '' }: SubjectFormProps) {
  const t = useTranslations('subjects');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateSubject();
  const updateMutation = useUpdateSubject();

  const form = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema(t)),
    defaultValues: {
      schoolId: me?.user?.schoolId || '',
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      code: initialData?.code || '',
      description: initialData?.description || '',
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = form;

  // Watch schoolId to ensure it's set
  useEffect(() => {
    if (me?.user?.schoolId) {
      setValue('schoolId', me.user.schoolId);
    }
  }, [me, setValue]);

  const onSubmit = async (data: SubjectFormValues) => {
    try {
      if (isEdit && initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            name: data.name,
            nameAr: data.nameAr || undefined,
            code: data.code,
            description: data.description || undefined,
          },
        });
      } else {
        await createMutation.mutateAsync(data);
      }
      router.push(`${basePath}/academics/subjects`);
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
            error={!!errors.name?.message}
            {...register('name')}
            required
            dir="ltr"
          />

          {/* Name (Arabic) */}
          <Input
            label={t('form.nameAr')}
            placeholder={t('form.nameArPlaceholder')}
            error={!!errors.nameAr?.message}
            {...register('nameAr')}
            dir="rtl"
          />

          {/* Code */}
          <Input
            label={t('form.code')}
            placeholder={t('form.codePlaceholder')}
            error={!!errors.code?.message}
            {...register('code')}
            required
            className="uppercase"
          />

          {/* Spacer to keep grid alignment */}
          <div className="hidden md:block"></div>

          {/* Description */}
          <div className="md:col-span-2">
            <Label>{t('form.description')}</Label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextArea
                  placeholder={t('form.descriptionPlaceholder')}
                  error={!!errors.description?.message}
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
          isLoading={isSubmitting}
          startIcon={<Save className="h-4 w-4" />}
        >
          {t(isEdit ? 'actions.save' : 'actions.create')}
        </Button>
      </div>
    </form>
  );
}

