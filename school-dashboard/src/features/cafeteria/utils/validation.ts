import { z } from 'zod';

/**
 * POS sale form: the student is identified by a tapped card UID or a
 * combobox-picked student. Device credentials are never part of a sale
 * (the terminal is registered once and verified server-side).
 */
export const createCafeteriaCheckoutSchema = (t: (key: string) => string) =>
  z
    .object({
      studentId: z.string().trim().optional().or(z.literal('')),
      tagUid: z
        .string()
        .trim()
        .max(100, t('validation.tagUidMax'))
        .optional()
        .or(z.literal('')),
      idempotencyKey: z
        .string()
        .trim()
        .max(120, t('validation.idempotencyKeyMax'))
        .optional()
        .or(z.literal('')),
    })
    .refine((values) => Boolean(values.studentId?.trim()) !== Boolean(values.tagUid?.trim()), {
      message: t('validation.studentOrCardRequired'),
      path: ['tagUid'],
    });

export type CafeteriaCheckoutFormValues = z.infer<ReturnType<typeof createCafeteriaCheckoutSchema>>;

export function mapCafeteriaCheckoutError(
  error: unknown,
  t: (key: string, options?: Record<string, string | number | Date>) => string,
): string {
  const message =
    typeof error === 'object' && error !== null && 'response' in error
      ? (error as { response?: { data?: { message?: unknown } } }).response?.data?.message
      : undefined;
  const fallbackMessage =
    typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message?: unknown }).message
      : undefined;
  const raw = String(message ?? fallbackMessage ?? error ?? '')
    .trim()
    .toLowerCase();

  if (!raw) {
    return t('errors.generic');
  }

  // Arabic fail-closed messages from the backend are already user-ready.
  if (/[؀-ۿ]/.test(raw)) {
    return String(message ?? fallbackMessage).trim();
  }

  if (raw.includes('student is restricted')) {
    return t('errors.studentRestricted');
  }

  if (raw.includes('cafeteria item') && raw.includes('unavailable')) {
    return t('errors.inactiveItem');
  }

  if (raw.includes('one or more cafeteria items were not found')) {
    return t('errors.itemNotFound');
  }

  if (raw.includes('student not found')) {
    return t('errors.studentNotFound');
  }

  if (raw.includes('wallet not found')) {
    return t('errors.walletMissing');
  }

  if (raw.includes('frozen wallet cannot be debited')) {
    return t('errors.walletFrozen');
  }

  if (raw.includes('insufficient wallet balance')) {
    return t('errors.insufficientBalance');
  }

  if (raw.includes('already exists') || raw.includes('already used')) {
    return t('errors.duplicateCheckout');
  }

  return t('errors.generic');
}
