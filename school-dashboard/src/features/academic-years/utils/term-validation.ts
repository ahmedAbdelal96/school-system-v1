import { z } from 'zod';

export const academicTermSchema = (t: (key: string) => string) => {
  return z.object({
    name: z.string().min(1, t('validation.required')),
    nameAr: z.string().optional(),
    startDate: z.date({ required_error: t('validation.required') }),
    endDate: z.date({ required_error: t('validation.required') }),
  }).refine((data) => data.endDate > data.startDate, {
    message: t('validation.endDateAfterStartDate'),
    path: ['endDate'],
  });
};

export type AcademicTermFormValues = z.infer<ReturnType<typeof academicTermSchema>>;
