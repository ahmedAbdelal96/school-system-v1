import { z } from 'zod';
import { emptyStringToUndefined, optionalTrimmedString } from '@/shared/forms/zod-helpers';

export const activitySchema = (t: (key: string) => string) => {
  const allowedStatuses = ['Active', 'Inactive', 'Completed'] as const;

  const optionalDate = z.preprocess(
    emptyStringToUndefined,
    z
      .string()
      .optional()
      .refine(
        (value) => !value || !Number.isNaN(new Date(value).getTime()),
        t('validation.invalidDate'),
      ),
  );

  return z.object({
    name: z.string().trim().min(1, t('validation.required')),
    nameAr: optionalTrimmedString(),
    description: optionalTrimmedString(),
    category: optionalTrimmedString(),
    location: optionalTrimmedString(),
    startDate: optionalDate,
    endDate: optionalDate,
    maxParticipants: z.coerce.number().int().min(1, t('validation.maxParticipantsMin')).optional(),
    status: z
      .string()
      .optional()
      .default('Active')
      .refine(
        (value): value is (typeof allowedStatuses)[number] =>
          allowedStatuses.includes(value as (typeof allowedStatuses)[number]),
        t('validation.invalidStatus'),
      )
      .transform((value) => value as (typeof allowedStatuses)[number]),
  }).superRefine((values, ctx) => {
    if (!values.startDate || !values.endDate) return;
    if (new Date(values.endDate) < new Date(values.startDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: t('validation.endDateAfterStartDate'),
      });
    }
  });
};

export type ActivityFormValues = z.infer<ReturnType<typeof activitySchema>>;
