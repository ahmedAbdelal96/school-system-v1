import { z } from 'zod';

export const schoolSchema = (t: (key: string) => string) => {
  return z.object({
    name: z.string().trim().min(1, t('validation.required')).max(255),
    nameAr: z.string().trim().min(1, t('validation.required')).max(255),
    type: z.enum(['Public', 'Private', 'International']).optional(),
    address: z.string().trim().max(500).optional().or(z.literal('')),
    phone: z.string().trim().max(20).optional().or(z.literal('')),
    countryCode: z.string().trim().max(5).optional().or(z.literal('')),
    email: z.string().email(t('validation.invalidEmail')).optional().or(z.literal('')),
    website: z.string().trim().max(255).optional().or(z.literal('')),
    currency: z.string().length(3, t('validation.currencyLength')).optional().or(z.literal('')),
    status: z.enum(['Active', 'Inactive']).optional().default('Active'),
  });
};

export type SchoolFormValues = z.infer<ReturnType<typeof schoolSchema>>;
