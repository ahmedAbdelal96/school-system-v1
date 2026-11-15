import { z } from 'zod';
import { NotificationChannel, StudentStatus } from '@/types/students';
import { PASSWORD_MIN_LENGTH, hasPasswordComplexity } from '@/shared/forms/password-policy';

export const createStudentSchema = (t: (key: string) => string) => {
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

  // Base user schema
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
    // Password is optional (auto-generated if empty), but if provided must match policy
    password: z
      .string()
      .optional()
      .or(z.literal(''))
      .refine((val) => {
        if (!val) return true; // Allow empty for auto-generation
        return val.length >= PASSWORD_MIN_LENGTH;
      }, { message: t('validation.passwordMin') })
      .refine((val) => {
        if (!val) return true;
        return hasPasswordComplexity(val);
      }, { message: t('validation.passwordComplexity') }),
  });

  // Create Student Schema
  return z.object({
    user: userSchema,
    schoolId: z.string().uuid(t('validation.schoolIdInvalid')),
    gradeLevelId: z.string().uuid(t('validation.gradeLevelIdInvalid')),
    classId: z.string().uuid(t('validation.classIdInvalid')).optional().or(z.literal('')),
    status: z.nativeEnum(StudentStatus).default(StudentStatus.Active),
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

// Update Student Schema (Partial)
export const updateStudentSchema = z.object({
  birthDate: z.string().optional(),
  gender: z.string().max(20).optional(),
  nationality: z.string().max(80).optional(),
  address: z.string().max(2000).optional(),
  nationalId: z.string().max(80).optional(),
});

export const editStudentSchema = (t: (key: string) => string) =>
  z.object({
    user: z.object({
      fullName: z.string().trim().min(2, t('validation.nameMin')).max(255, t('validation.nameMax')),
      nameAr: z.string().optional(),
      email: z.string().email(t('validation.emailInvalid')),
      phone: z.string().optional(),
    }),
    ...updateStudentSchema.shape,
  });

export type CreateStudentFormValues = z.infer<ReturnType<typeof createStudentSchema>>;
export type EditStudentFormValues = z.infer<ReturnType<typeof editStudentSchema>>;
