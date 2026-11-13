import { z } from 'zod';
import { requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Class Subject Validation Schema Factory
 * Accepts translation function to support internalization
 */
export const classSubjectSchema = (t: (key: string) => string) => {
  return z.object({
    schoolId: requiredUuid(t('validation.schoolIdRequired')),
    
    classId: requiredUuid(t('validation.classRequired')),
    
    subjectId: requiredUuid(t('validation.subjectRequired')),
    
    teacherId: requiredUuid(t('validation.teacherRequired')),
  });
};

export type ClassSubjectFormValues = z.infer<ReturnType<typeof classSubjectSchema>>;
