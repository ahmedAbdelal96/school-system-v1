'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { tokenManager } from '@/lib/api/http-client';
import { toast } from 'sonner';
import { useForceChangePassword } from '@/lib/api/hooks/use-auth';
import {
  createForceChangePasswordSchema,
  type ForceChangePasswordFormValues,
} from '@/features/auth/utils/validation';
import PasswordPolicyHint from '@/shared/forms/components/PasswordPolicyHint';
import { mapContractFieldErrors } from '@/shared/forms/api-form-error-mapper';
import InputField from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';

function resolvePostChangeRoute(): string {
  const user = tokenManager.getUser<{ roles?: string[] }>();
  const role = user?.roles?.[0];

  switch (role) {
    case 'Superadmin':
    case 'ITSupport':
      return '/super-admin/dashboard';
    case 'Admin':
    case 'Manager':
    case 'ITSchool':
    case 'Developer':
      return '/admin/dashboard';
    case 'Teacher':
      return '/teacher/dashboard';
    case 'Student':
      return '/student';
    case 'Parent':
      return '/parent';
    case 'BusDriver':
      return '/driver';
    default:
      // Specialized staff land on their role home.
      return '/staff';
  }
}

export default function ForceChangePasswordForm() {
  const t = useTranslations('auth');
  const commonT = useTranslations('common');
  const router = useRouter();
  const mutation = useForceChangePassword({ suppressErrorToast: true, suppressSuccessToast: true });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForceChangePasswordFormValues>({
    resolver: zodResolver(createForceChangePasswordSchema(t)),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ForceChangePasswordFormValues) => {
    try {
      await mutation.mutateAsync(values);
      toast.success(t('passwordChangedSuccess'));
      router.push(resolvePostChangeRoute());
    } catch (error: any) {
      const handled = mapContractFieldErrors(error, setError, [
        {
          field: 'currentPassword',
          match: (message) => message.includes('current password'),
          message: t('currentPasswordInvalid'),
        },
        {
          field: 'newPassword',
          match: (message) =>
            message.includes('uppercase') ||
            message.includes('lowercase') ||
            message.includes('number') ||
            message.includes('password must contain'),
          message: t('passwordComplexity'),
        },
        {
          field: 'confirmPassword',
          match: (message) => message.includes('do not match'),
          message: t('passwordMismatch'),
        },
      ]);

      if (handled) {
        return;
      }

      toast.error(error?.response?.data?.message || t('passwordChangeError'));
    }
  };

  return (
    <div className="w-full animate-fade-in-up">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-text-primary lg:text-4xl">
          {t('forceChangePasswordTitle')}
        </h1>
        <p className="mt-3 text-base text-text-muted">{t('forceChangePasswordDescription')}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="currentPassword">{t('currentPassword')}</Label>
          <InputField
            id="currentPassword"
            type="password"
            {...register('currentPassword')}
            error={!!errors.currentPassword}
            hint={errors.currentPassword?.message}
            disabled={isSubmitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="newPassword">{t('newPassword')}</Label>
          <InputField
            id="newPassword"
            type="password"
            {...register('newPassword')}
            error={!!errors.newPassword}
            hint={errors.newPassword?.message}
            disabled={isSubmitting}
          />
          {!errors.newPassword && (
            <PasswordPolicyHint
              minLengthText={t('passwordMin')}
              complexityText={t('passwordComplexity')}
            />
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">{t('confirmPassword')}</Label>
          <InputField
            id="confirmPassword"
            type="password"
            {...register('confirmPassword')}
            error={!!errors.confirmPassword}
            hint={errors.confirmPassword?.message}
            disabled={isSubmitting}
          />
        </div>

        <Button type="submit" className="h-12 w-full text-base font-semibold" disabled={isSubmitting}>
          {isSubmitting ? commonT('saving') : commonT('save')}
        </Button>
      </form>
    </div>
  );
}
