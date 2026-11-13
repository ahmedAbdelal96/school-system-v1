import { z } from 'zod';
import { optionalTrimmedString, requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Subject Validation Schema Factory
 * Accepts translation function to support internalization
 */
export const subjectSchema = (t: (key: string) => string) => {
  return z.object({
    schoolId: requiredUuid(t('validation.schoolIdRequired')),
    
    name: z
      .string()
      .trim()
      .min(2, t('validation.nameMin'))
      .max(100, t('validation.nameMax')),
      
    nameAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 100,
      t('validation.nameMax'),
    ),
      
    code: z
      .string()
      .min(2, t('validation.codeMin'))
      .max(50, t('validation.codeMax')),
      
    description: optionalTrimmedString(),
  });
};

export type SubjectFormValues = z.infer<ReturnType<typeof subjectSchema>>;
