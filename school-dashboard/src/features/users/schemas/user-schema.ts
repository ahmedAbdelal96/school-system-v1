import { z } from 'zod';

export const createUserSchema = (t: (key: string) => string) =>
  z.object({
    fullName: z.string().trim().min(1, t('validation.required')).max(255),
    nameAr: z.string().trim().max(255).optional().or(z.literal('')),
    email: z.string().email(t('validation.invalidEmail')).min(1, t('validation.required')),
    password: z.string().min(8, t('validation.passwordMin')),
    phone: z.string().trim().max(20).optional().or(z.literal('')),
    schoolId: z.string().uuid(t('validation.invalidUuid')).optional().or(z.literal('')),
    roleId: z.string().uuid(t('validation.invalidUuid')).optional().or(z.literal('')),
  });

export const updateUserSchema = (t: (key: string) => string) =>
  z.object({
    fullName: z.string().trim().min(1, t('validation.required')).max(255),
    nameAr: z.string().trim().max(255).optional().or(z.literal('')),
    email: z.string().email(t('validation.invalidEmail')).optional().or(z.literal('')),
    phone: z.string().trim().max(20).optional().or(z.literal('')),
  });

export type CreateUserFormValues = z.infer<ReturnType<typeof createUserSchema>>;
export type UpdateUserFormValues = z.infer<ReturnType<typeof updateUserSchema>>;
