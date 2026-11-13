import { z } from 'zod';
import { optionalUuid } from '@/shared/forms/zod-helpers';

export const createRouteSchema = (t: (key: string) => string) => {
  const stopSchema = z.object({
    name: z.string().min(1, t('validation.stopNameRequired')),
    location: z.object({
      lat: z.coerce.number(),
      lng: z.coerce.number(),
      address: z.string().optional(),
    }),
    order: z.coerce.number(),
    expectedTimeOffset: z.coerce.number().min(0),
    studentIds: z.array(z.string()).optional().default([]),
  });

  return z.object({
    name: z.string().trim().min(1, t('validation.routeNameRequired')),
    direction: z.enum(['INBOUND', 'OUTBOUND', 'ACTIVITY'], {
        required_error: t('validation.directionRequired'),
    }),
    defaultBusId: optionalUuid(t('validation.busNumberRequired')),
    defaultDriverId: optionalUuid(t('validation.driverRequired')),
    stops: z.array(stopSchema).min(2, t('validation.minStopsRequired')),
  });
};

export type RouteFormValues = z.infer<ReturnType<typeof createRouteSchema>>;
