import { z } from 'zod';
import { optionalUuid } from '@/shared/forms/zod-helpers';

export const createBusSchema = (t: (key: string) => string) => {
  return z.object({
    busNumber: z.string().trim().min(1, t('validation.busNumberRequired')),
    plateNumber: z.string().min(1, t('validation.plateNumberRequired')),
    model: z.string().trim().optional().or(z.literal('')),
    capacity: z.coerce.number().min(1, t('validation.capacityMin')),
    status: z.enum(['Active', 'Inactive', 'Maintenance'], {
      required_error: t('validation.statusRequired'),
    }),
    busDriverId: optionalUuid(t('validation.driverRequired')),
    year: z.coerce.number().int().min(1990).max(2100).optional(),
  });
};

export type BusFormValues = z.infer<ReturnType<typeof createBusSchema>>;
