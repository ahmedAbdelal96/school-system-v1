'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { gradesApi } from '@/lib/api/grades';
import { gradesKeys } from '@/lib/api/hooks/use-grades';
import Button from '@/components/ui/button/Button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';

type ScaleDetails = {
  id: string;
  name: string;
  nameAr?: string;
  description?: string;
  isDefault?: boolean;
  schoolId?: string;
};

type GradingScaleFormProps = {
  initialData?: ScaleDetails;
  isEdit?: boolean;
};

type FormValues = {
  name: string;
  nameAr?: string;
  description?: string;
  isDefault: boolean;
};

function extractMessage(error: any, fallback: string): string {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message[0] || fallback;
  if (typeof message === 'string') return message;
  return fallback;
}

export default function GradingScaleForm({ initialData, isEdit = false }: GradingScaleFormProps) {
  const t = useTranslations('grades');
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useParams();
  const locale = params.locale as string;

  const schema = useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(1, t('validation.required'))
          .max(50, t('scaleForm.validation.nameMax')),
        nameAr: z
          .string()
          .trim()
          .max(50, t('scaleForm.validation.nameArMax'))
          .optional(),
        description: z
          .string()
          .trim()
          .max(500, t('scaleForm.validation.descriptionMax'))
          .optional(),
        isDefault: z.boolean().default(false),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      description: initialData?.description || '',
      isDefault: Boolean(initialData?.isDefault),
    },
  });

  useEffect(() => {
    if (!initialData) return;
    setValue('name', initialData.name || '');
    setValue('nameAr', initialData.nameAr || '');
    setValue('description', initialData.description || '');
    setValue('isDefault', Boolean(initialData.isDefault));
  }, [initialData, setValue]);

  const isDefault = watch('isDefault');

  const onSubmit = async (values: FormValues) => {
    try {
      const payload = {
        name: values.name.trim(),
        nameAr: values.nameAr?.trim() || undefined,
        description: values.description?.trim() || undefined,
        isDefault: Boolean(values.isDefault),
      };

      if (isEdit && initialData?.id) {
        await gradesApi.updateScale(initialData.id, payload);
      } else {
        await gradesApi.createScale(payload);
      }
      await queryClient.invalidateQueries({ queryKey: gradesKeys.scales });
      await queryClient.refetchQueries({ queryKey: gradesKeys.scales, type: 'active' });

      toast.success(isEdit ? t('actions.save') : t('actions.create'));
      router.push(`/${locale}/admin/grades/scales`);
    } catch (error: any) {
      toast.error(
        extractMessage(
          error,
          isEdit ? t('scaleForm.messages.updateFailed') : t('scaleForm.messages.createFailed'),
        ),
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">
          {isEdit ? t('scaleForm.titles.edit') : t('scaleForm.titles.create')}
        </h1>
        <p className="form-page-subtitle">{t('scaleForm.titles.subtitle')}</p>
      </div>

      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('scaleForm.titles.section')}</h3>
        </div>

        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="form-field">
            <label className="form-label">
              {t('scaleForm.fields.name')} <span className="form-required">*</span>
            </label>
            <Input placeholder={t('scaleForm.placeholders.name')} {...register('name')} />
            {errors.name?.message && <p className="form-error-message mt-2">{errors.name.message}</p>}
          </div>

          <div className="form-field">
            <label className="form-label">{t('scaleForm.fields.nameAr')}</label>
            <Input placeholder={t('scaleForm.placeholders.nameAr')} {...register('nameAr')} />
            {errors.nameAr?.message && <p className="form-error-message mt-2">{errors.nameAr.message}</p>}
          </div>

          <div className="form-field md:col-span-2">
            <label className="form-label">{t('scaleForm.fields.description')}</label>
            <Textarea placeholder={t('scaleForm.placeholders.description')} rows={3} {...register('description')} />
            {errors.description?.message && <p className="form-error-message mt-2">{errors.description.message}</p>}
          </div>

          <div className="form-field md:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-text-primary">
              <Checkbox
                checked={Boolean(isDefault)}
                onCheckedChange={(checked) => setValue('isDefault', Boolean(checked))}
              />
              {t('scaleForm.fields.isDefault')}
            </label>
          </div>
        </div>
      </div>

      <div className="form-actions">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          {t('scaleForm.actions.cancel')}
        </Button>
        <Button
          type="submit"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          startIcon={<Save className="h-4 w-4" />}
        >
          {isEdit ? t('scaleForm.actions.save') : t('scaleForm.actions.create')}
        </Button>
      </div>
    </form>
  );
}
