import { z } from 'zod';
import { PASSWORD_MIN_LENGTH, hasPasswordComplexity } from '@/shared/forms/password-policy';

export const createForceChangePasswordSchema = (t: (key: string) => string) =>
  z
    .object({
      currentPassword: z.string().min(1, t('currentPasswordRequired')),
      newPassword: z
        .string()
        .min(PASSWORD_MIN_LENGTH, t('passwordMin'))
        .refine((value) => hasPasswordComplexity(value), t('passwordComplexity')),
      confirmPassword: z.string().min(1, t('confirmPasswordRequired')),
    })
    .refine((value) => value.newPassword === value.confirmPassword, {
      message: t('passwordMismatch'),
      path: ['confirmPassword'],
    });

export type ForceChangePasswordFormValues = z.infer<
  ReturnType<typeof createForceChangePasswordSchema>
>;

