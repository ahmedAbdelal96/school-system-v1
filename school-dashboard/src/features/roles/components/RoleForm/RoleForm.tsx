'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { roleSchema, RoleFormValues } from '../../schemas/role-schema';
import { RoleEntity } from '@/types/roles';
import { useCreateRole, useUpdateRole } from '@/lib/api/hooks/use-roles';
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

interface RoleFormProps {
  initialData?: RoleEntity;
  locale: string;
}

export function RoleForm({ initialData, locale }: RoleFormProps) {
  const t = useTranslations('roles');
  const router = useRouter();
  const createMutation = useCreateRole();
  const updateMutation = useUpdateRole();

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema(t)),
    defaultValues: {
      name: initialData?.name || '',
      description: initialData?.description || '',
      isSystem: initialData?.isSystem ?? false,
    },
  });

  const onSubmit = async (data: RoleFormValues) => {
    clearErrors();
    try {
      if (initialData) {
        await updateMutation.mutateAsync({
          id: initialData.id,
          data: {
            name: data.name.trim(),
            description: data.description?.trim() || undefined,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name: data.name.trim(),
          description: data.description?.trim() || undefined,
          isSystem: data.isSystem,
        });
      }
      router.push(`/${locale}/super-admin/roles`);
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
          {initialData ? t('actions.editRole') : t('navigation.createRole')}
        </h1>
        <p className="form-page-subtitle">{t('navigation.allRoles')}</p>
      </div>

      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('sections.roleInfo')}</FormSectionTitle>
          <FormSectionDescription>{t('sections.roleInfoDesc')}</FormSectionDescription>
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
                  error={!!errors.name}
                  hint={errors.name?.message}
                />
              )}
            />
            <div className="form-field flex items-center gap-3 pt-6">
              <Controller
                name="isSystem"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={field.onChange}
                      className="h-4 w-4 rounded border-input"
                      disabled={!!initialData}
                    />
                    <span className="text-sm font-medium">{t('fields.isSystem')}</span>
                  </label>
                )}
              />
            </div>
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
