import { z } from 'zod';

export const createNfcTagSchema = (t: (key: string) => string) =>
  z.object({
    tagUid: z
      .string({ required_error: t('validation.tagUidRequired') })
      .trim()
      .min(2, t('validation.tagUidMin'))
      .max(100, t('validation.tagUidMax')),
  });

export const updateNfcTagSchema = (t: (key: string) => string) =>
  z.object({
    tagUid: z
      .string()
      .trim()
      .min(2, t('validation.tagUidMin'))
      .max(100, t('validation.tagUidMax'))
      .optional()
      .or(z.literal('')),
  });

export const assignNfcTagSchema = (t: (key: string) => string) =>
  z.object({
    studentId: z
      .string({ required_error: t('validation.studentRequired') })
      .uuid(t('validation.studentIdInvalid')),
  });

export const replaceNfcTagSchema = (t: (key: string) => string) =>
  z.object({
    newTagUid: z
      .string({ required_error: t('validation.newTagUidRequired') })
      .trim()
      .min(2, t('validation.newTagUidMin'))
      .max(100, t('validation.newTagUidMax')),
  });

export type CreateNfcTagFormValues = z.infer<ReturnType<typeof createNfcTagSchema>>;
export type UpdateNfcTagFormValues = z.infer<ReturnType<typeof updateNfcTagSchema>>;
export type AssignNfcTagFormValues = z.infer<ReturnType<typeof assignNfcTagSchema>>;
export type ReplaceNfcTagFormValues = z.infer<ReturnType<typeof replaceNfcTagSchema>>;
