import { z } from 'zod';
import { optionalTrimmedString, requiredUuid } from '@/shared/forms/zod-helpers';

export const academicYearSchema = (t: any) => {
  return z
    .object({
      schoolId: requiredUuid(t('validation.required')),
      name: z.string().trim().min(1, t('validation.required')),
      nameAr: optionalTrimmedString(),
      startDate: z.string().min(1, t('validation.required')),
      endDate: z.string().min(1, t('validation.required')),
    })
    .refine((data) => {
        const start = new Date(data.startDate);
        const end = new Date(data.endDate);
        return end > start;
    }, {
        message: t('validation.endDateAfterStartDate'),
        path: ['endDate'],
    });
};

export type AcademicYearFormValues = z.infer<ReturnType<typeof academicYearSchema>>;
