/**
 * Classes Validation Schemas
 * Using Zod for form validation with i18n support
 * 
 * IMPORTANT: Schema is a factory function that accepts translation function
 * This ensures validation messages are translated based on user's locale
 */

import { z } from 'zod';
import { optionalTrimmedString, optionalUuid, requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Create Class Validation Schema Factory
 * Returns a schema with translated error messages
 * 
 * @param t - Translation function from useTranslations('classes')
 * @returns Zod schema for class creation/update
 */
export const createClassSchema = (t: (key: string) => string) => {
  return z.object({
    schoolId: requiredUuid(t('validation.schoolIdInvalid')),
    
    name: z
      .string()
      .trim()
      .min(2, t('validation.nameMin'))
      .max(100, t('validation.nameMax')),
    
    nameAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 100,
      t('validation.nameMax'),
    ),
    
    gradeLevelId: requiredUuid(t('validation.gradeLevelIdInvalid')),
    
    maxStudents: z
      .number()
      .int(t('validation.maxStudentsInt'))
      .min(1, t('validation.maxStudentsMin'))
      .optional(),
    
    minStudents: z
      .number()
      .int(t('validation.minStudentsInt'))
      .min(0, t('validation.minStudentsMin'))
      .optional(),
  }).refine(
    (data) => {
      // Validate that minStudents <= maxStudents if both are provided
      if (data.minStudents && data.maxStudents) {
        return data.minStudents <= data.maxStudents;
      }
      return true;
    },
    {
      message: t('validation.minMaxStudentsInvalid'),
      path: ['minStudents'],
    }
  );
};

/**
 * Update Class Schema
 * All fields optional for partial updates
 */
export const updateClassSchema = (t: (key: string) => string) => {
  return z.object({
    schoolId: optionalUuid(t('validation.schoolIdInvalid')),
    
    name: z
      .string()
      .trim()
      .min(2, t('validation.nameMin'))
      .max(100, t('validation.nameMax'))
      .optional(),
    
    nameAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 100,
      t('validation.nameMax'),
    ),
    
    gradeLevelId: optionalUuid(t('validation.gradeLevelIdInvalid')),
    
    maxStudents: z
      .number()
      .int(t('validation.maxStudentsInt'))
      .min(1, t('validation.maxStudentsMin'))
      .optional(),
    
    minStudents: z
      .number()
      .int(t('validation.minStudentsInt'))
      .min(0, t('validation.minStudentsMin'))
      .optional(),
  });
};

// Type inference from factory return
export type CreateClassFormValues = z.infer<ReturnType<typeof createClassSchema>>;
export type UpdateClassFormValues = z.infer<ReturnType<typeof updateClassSchema>>;
