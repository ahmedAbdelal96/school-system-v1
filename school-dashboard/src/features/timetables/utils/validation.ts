import { z } from 'zod';
import { optionalTrimmedString, optionalUuid, requiredUuid } from '@/shared/forms/zod-helpers';

export const createTimetableSchema = (t: any) => z.object({
  schoolId: requiredUuid(t('form.validation.schoolRequired')),
  academicYearId: optionalUuid(t('form.validation.schoolRequired')),
  classId: requiredUuid(t('form.validation.classRequired')),
  subjectId: requiredUuid(t('form.validation.subjectRequired')),
  teacherId: optionalUuid(t('form.validation.subjectRequired')),
  termId: optionalUuid(t('form.validation.subjectRequired')),
  dayOfWeek: z.string().min(1, t('form.validation.dayRequired')),
  startTime: z.string().min(1, t('form.validation.startTimeRequired')),
  endTime: z.string().min(1, t('form.validation.endTimeRequired')),
  periodNumber: z.number().int().min(1).optional(),
  location: optionalTrimmedString(),
}).refine(data => {
  // Simple check for start < end time (assuming HH:mm format)
  if (data.startTime && data.endTime) {
    return data.startTime < data.endTime;
  }
  return true;
}, {
  message: t('form.validation.timeRangeError'),
  path: ['endTime'],
});

export type CreateTimetableFormValues = z.infer<ReturnType<typeof createTimetableSchema>>;
