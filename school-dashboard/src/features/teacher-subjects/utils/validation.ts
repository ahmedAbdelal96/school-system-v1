import { z } from 'zod';
import { optionalTrimmedString, requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Teacher Subject Validation Schema Factory
 * Accepts translation function to support internalization
 */
export const teacherSubjectSchema = (t: (key: string) => string) => {
  return z.object({
    schoolId: requiredUuid(t('validation.schoolIdRequired')),
    
    teacherId: requiredUuid(t('validation.teacherRequired')),
    
    subjectId: requiredUuid(t('validation.subjectRequired')),
    
    qualificationLevel: optionalTrimmedString().refine(
      (value) => !value || value.length <= 50,
      t('validation.qualificationMax'),
    ),
      
    yearsOfExperience: z
      .number()
      .min(0, t('validation.experienceMin'))
      .max(50, t('validation.experienceMax'))
      .optional(),
      
    notes: optionalTrimmedString(),
    
    isActive: z.boolean().default(true),
  });
};

export type TeacherSubjectFormValues = z.infer<ReturnType<typeof teacherSubjectSchema>>;
