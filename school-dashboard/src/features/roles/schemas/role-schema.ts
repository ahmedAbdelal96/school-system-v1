import { z } from 'zod';

export const roleSchema = (t: (key: string) => string) =>
  z.object({
    name: z.string().trim().min(1, t('validation.required')),
    description: z.string().trim().optional().or(z.literal('')),
    isSystem: z.boolean(),
  });

export type RoleFormValues = z.infer<ReturnType<typeof roleSchema>>;
