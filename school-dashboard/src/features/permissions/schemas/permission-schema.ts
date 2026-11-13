import { z } from 'zod';

export const permissionSchema = (t: (key: string) => string) =>
  z.object({
    name: z.string().trim().min(1, t('validation.required')),
    nameAr: z.string().trim().min(1, t('validation.required')),
    description: z.string().trim().optional().or(z.literal('')),
  });

export type PermissionFormValues = z.infer<ReturnType<typeof permissionSchema>>;
