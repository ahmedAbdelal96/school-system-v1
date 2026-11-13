'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { createUserSchema, updateUserSchema, CreateUserFormValues, UpdateUserFormValues } from '../../schemas/user-schema';
import { UserEntity } from '@/types/users';
import { useCreateUser, useUpdateUser } from '@/lib/api/hooks/use-users';
import { normalizeErrorMessages } from '@/shared/forms/api-form-error-mapper';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import {
  FormActions,
  FormSection,
  FormSectionContent,
  FormSectionDescription,
  FormSectionHeader,
  FormSectionTitle,
} from '@/components/ui/form';

interface UserFormProps {
  initialData?: UserEntity;
  locale: string;
}

export function UserForm({ initialData, locale }: UserFormProps) {
  const t = useTranslations('users');
  const router = useRouter();
  const isEdit = !!initialData;

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();

  const schema = isEdit ? updateUserSchema(t) : createUserSchema(t);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(schema),
    defaultValues: isEdit
      ? {
          fullName: initialData?.fullName || '',
          nameAr: initialData?.nameAr || '',
          email: initialData?.email || '',
          phone: initialData?.phone || '',
        }
      : {
          fullName: '',
          nameAr: '',
          email: '',
          password: '',
          phone: '',
          schoolId: '',
          roleId: '',
        },
  });

  const onSubmit = async (data: any) => {
    clearErrors();
    try {
      if (isEdit) {
        await updateMutation.mutateAsync({
          id: initialData!.id,
          data: {
            fullName: data.fullName.trim(),
            nameAr: data.nameAr?.trim() || undefined,
            email: data.email?.trim() || undefined,
            phone: data.phone?.trim() || undefined,
          },
        });
      } else {
        await createMutation.mutateAsync({
          fullName: data.fullName.trim(),
          nameAr: data.nameAr?.trim() || undefined,
          email: data.email.trim(),
          password: data.password,
          phone: data.phone?.trim() || undefined,
          schoolId: data.schoolId?.trim() || undefined,
          roleId: data.roleId?.trim() || undefined,
        });
      }
      router.push(`/${locale}/super-admin/users`);
    } catch (error) {
      const messages = normalizeErrorMessages(error);
      const normalized = messages.join(' ').toLowerCase();
      if (normalized.includes('email') && normalized.includes('already')) {
        setError('email', { type: 'manual', message: t('validation.emailTaken') });
      }
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">
          {isEdit ? t('actions.editUser') : t('navigation.createUser')}
        </h1>
        <p className="form-page-subtitle">{t('navigation.allUsers')}</p>
      </div>

      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('sections.basicInfo')}</FormSectionTitle>
          <FormSectionDescription>{t('sections.basicInfoDesc')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            <Controller
              name="fullName"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.fullName')}
                  {...field}
                  error={!!errors.fullName}
                  hint={(errors.fullName as any)?.message}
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
                  hint={(errors.nameAr as any)?.message}
                  className="text-right"
                  dir="rtl"
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <Input
                  type="email"
                  label={t('fields.email')}
                  {...field}
                  error={!!errors.email}
                  hint={(errors.email as any)?.message}
                />
              )}
            />
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.phone')}
                  {...field}
                  error={!!errors.phone}
                  hint={(errors.phone as any)?.message}
                />
              )}
            />
            {!isEdit && (
              <>
                <Controller
                  name="password"
                  control={control}
                  render={({ field }) => (
                    <Input
                      type="password"
                      label={t('fields.password')}
                      {...field}
                      error={!!errors.password}
                      hint={(errors.password as any)?.message}
                    />
                  )}
                />
                <Controller
                  name="schoolId"
                  control={control}
                  render={({ field }) => (
                    <Input
                      label={t('fields.schoolId')}
                      {...field}
                      placeholder="UUID"
                      error={!!errors.schoolId}
                      hint={(errors.schoolId as any)?.message}
                    />
                  )}
                />
                <Controller
                  name="roleId"
                  control={control}
                  render={({ field }) => (
                    <Input
                      label={t('fields.roleId')}
                      {...field}
                      placeholder="UUID"
                      error={!!errors.roleId}
                      hint={(errors.roleId as any)?.message}
                    />
                  )}
                />
              </>
            )}
          </div>
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? isEdit ? t('common.saving') : t('common.creating')
            : isEdit ? t('common.save') : t('common.create')}
        </Button>
      </FormActions>
    </form>
  );
}
