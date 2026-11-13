import { z } from 'zod';
import { PASSWORD_MIN_LENGTH, hasPasswordComplexity } from '@/shared/forms/password-policy';
import { NotificationChannel } from '@/types/teachers';

/**
 * Create Teacher Validation Schema Factory
 * Returns a schema with translated error messages
 */
export const createTeacherSchema = (t: (key: string) => string) => {
  const optionalTrimmedString = z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    },
    z.string().optional(),
  );

  const requiredEmail = z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed.toLowerCase();
    },
    z
      .string()
      .min(1, t('validation.emailInvalid'))
      .refine((value) => {
        if (!value) return false;
        if (value.includes('@')) {
          return z.string().email().safeParse(value).success;
        }
        return /^[a-z0-9._-]+$/i.test(value);
      }, t('validation.emailInvalid')),
  );

  // Base user schema with translated messages
  const userSchema = z.object({
    fullName: z
      .string()
      .trim()
      .min(2, t('validation.nameMin'))
      .max(255, t('validation.nameMax')),
    nameAr: optionalTrimmedString.refine(
      (value) => !value || value.length <= 255,
      t('validation.nameMax'),
    ),
    email: requiredEmail,
    phone: optionalTrimmedString.refine(
      (value) => !value || /^[0-9+\-\s()]+$/.test(value),
      t('validation.phoneInvalid'),
    ),
    password: z
      .string()
      .optional()
      .or(z.literal(''))
      .refine((value) => {
        if (!value) return true; // Allow empty for auto-generation
        return value.length >= PASSWORD_MIN_LENGTH;
      }, t('validation.passwordMin'))
      .refine((value) => {
        if (!value) return true;
        return hasPasswordComplexity(value);
      }, t('validation.passwordComplexity')),
  });

  return z.object({
    user: userSchema,
    schoolId: z.string().uuid(t('validation.schoolIdInvalid')),
    notification: z
      .object({
        sendNotification: z.boolean().default(false),
        channels: z.array(z.nativeEnum(NotificationChannel)).default([]),
        language: z.enum(['ar', 'en']).default('ar'),
      })
      .optional(),
  }).refine((value) => {
    if (!value.notification?.sendNotification) return true;
    return (value.notification.channels?.length || 0) > 0;
  }, {
    message: t('validation.notificationChannelRequired'),
    path: ['notification', 'channels'],
  });
};

// Update Teacher Schema
export const updateTeacherSchema = z.object({
  // Placeholder for future fields
});

export type CreateTeacherFormValues = z.infer<ReturnType<typeof createTeacherSchema>>;
