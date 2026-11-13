import { z } from 'zod';
import { StageType } from '@/types/grade-levels';
import { optionalTrimmedString, requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Grade Level Validation Schema Factory
 * Accepts translation function to support internalization of validation messages
 */
export const gradeLevelSchema = (t: (key: string) => string) => {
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
      .max(20, t('validation.codeMax')),
      
    stage: z.nativeEnum(StageType, {
      errorMap: () => ({ message: t('validation.stageRequired') }),
    }),
    
    description: optionalTrimmedString(),
    
    displayOrder: z.coerce
      .number()
      .int()
      .min(1, t('validation.displayOrderMin')),
  });
};

export type GradeLevelFormValues = z.infer<ReturnType<typeof gradeLevelSchema>>;
