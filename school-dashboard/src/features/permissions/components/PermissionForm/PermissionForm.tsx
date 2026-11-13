'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { permissionSchema, PermissionFormValues } from '../../schemas/permission-schema';
import { PermissionEntity } from '@/types/permissions';
import { useCreatePermission, useUpdatePermission } from '@/lib/api/hooks/use-permissions';
import { normalizeErrorMessages } from '@/shared/forms/api-form-error-mapper';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import TextArea from '@/components/form/input/TextArea';
import {
  FormActions,
  FormSection,
  FormSectionContent,
  FormSectionDescription,
  FormSectionHeader,
  FormSectionTitle,
} from '@/components/ui/form';

interface PermissionFormProps {
  initialData?: PermissionEntity;
  locale: string;
}

export function PermissionForm({ initialData, locale }: PermissionFormProps) {
  const t = useTranslations('permissions');
  const router = useRouter();
  const createMutation = useCreatePermission();
  const updateMutation = useUpdatePermission();

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionSchema(t)),
    defaultValues: {
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      description: initialData?.description || '',
    },
  });

  const onSubmit = async (data: PermissionFormValues) => {
    clearErrors();
    try {
      if (initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            name: data.name.trim(),
            nameAr: data.nameAr.trim(),
            description: data.description?.trim() || undefined,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name: data.name.trim(),
          nameAr: data.nameAr.trim(),
          description: data.description?.trim() || undefined,
        });
      }
      router.push(`/${locale}/super-admin/permissions`);
    } catch (error) {
      const messages = normalizeErrorMessages(error);
      const normalized = messages.join(' ').toLowerCase();
      if (normalized.includes('name') && normalized.includes('already')) {
        setError('name', { type: 'manual', message: t('validation.nameTaken') });
      }
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">
          {initialData ? t('actions.editPermission') : t('navigation.createPermission')}
        </h1>
        <p className="form-page-subtitle">{t('navigation.allPermissions')}</p>
      </div>

      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('sections.permissionInfo')}</FormSectionTitle>
          <FormSectionDescription>{t('sections.permissionInfoDesc')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.name')}
                  {...field}
                  placeholder="e.g. CREATE_USERS"
                  error={!!errors.name}
                  hint={errors.name?.message}
                />
              )}
            />
            <Controller
              name="nameAr"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.nameAr')}
                  {...field}
                  error={!!errors.nameAr}
                  hint={errors.nameAr?.message}
                  className="text-right"
                  dir="rtl"
                />
              )}
            />
            <div className="md:col-span-2">
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <div className="form-field">
                    <label className="form-label">{t('fields.description')}</label>
                    <TextArea
                      {...field}
                      error={!!errors.description}
                      hint={errors.description?.message}
                    />
                  </div>
                )}
              />
            </div>
          </div>
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? initialData ? t('common.saving') : t('common.creating')
            : initialData ? t('common.save') : t('common.create')}
        </Button>
      </FormActions>
    </form>
  );
}
