'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { toast } from 'sonner';
import { useChangeMyPassword } from '@/lib/api/hooks/use-users';
import { tokenManager } from '@/lib/api/http-client';
import { useAuthActions } from '@/stores';
import {
  createForceChangePasswordSchema,
  type ForceChangePasswordFormValues,
} from '@/features/auth/utils/validation';
import PasswordPolicyHint from '@/shared/forms/components/PasswordPolicyHint';
import { mapContractFieldErrors } from '@/shared/forms/api-form-error-mapper';
import InputField from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';

export default function SelfServicePasswordChangeForm() {
  const t = useTranslations('auth');
  const commonT = useTranslations('common');
  const router = useRouter();
  const { logout: clearAuthState } = useAuthActions();
  const mutation = useChangeMyPassword();
  const [isRedirecting, setIsRedirecting] = useState(false);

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

  const isBusy = isSubmitting || mutation.isPending || isRedirecting;

  const finishReauthentication = async () => {
    setIsRedirecting(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // The local session is still cleared below when the API is unavailable.
    } finally {
      tokenManager.clearAll();
      clearAuthState();
      router.replace('/signin?passwordChanged=1');
    }
  };

  const onSubmit = async (values: ForceChangePasswordFormValues) => {
    try {
      await mutation.mutateAsync(values);
      toast.success(t('passwordChangedSuccess'));
      await finishReauthentication();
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

      if (!handled) {
        toast.error(t('passwordChangeError'));
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <div className="space-y-2">
        <Label htmlFor="currentPassword">{t('currentPassword')}</Label>
        <InputField
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          {...register('currentPassword')}
          error={!!errors.currentPassword}
          hint={errors.currentPassword?.message}
          disabled={isBusy}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="newPassword">{t('newPassword')}</Label>
        <InputField
          id="newPassword"
          type="password"
          autoComplete="new-password"
          {...register('newPassword')}
          error={!!errors.newPassword}
          hint={errors.newPassword?.message}
          disabled={isBusy}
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
          autoComplete="new-password"
          {...register('confirmPassword')}
          error={!!errors.confirmPassword}
          hint={errors.confirmPassword?.message}
          disabled={isBusy}
        />
      </div>

      <Button
        type="submit"
        className="h-12 w-full text-base font-semibold"
        disabled={isBusy}
        isLoading={isBusy}
      >
        {isBusy ? t('changingPassword') : commonT('save')}
      </Button>
    </form>
  );
}
