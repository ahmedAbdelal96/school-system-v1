import { z } from 'zod';

export const createCafeteriaCheckoutSchema = (t: (key: string) => string) =>
  z.object({
    eventId: z
      .string({ required_error: t('validation.eventIdRequired') })
      .trim()
      .uuid(t('validation.eventIdInvalid')),
    deviceUid: z
      .string({ required_error: t('validation.deviceUidRequired') })
      .trim()
      .min(2, t('validation.deviceUidMin'))
      .max(100, t('validation.deviceUidMax')),
    deviceSecret: z
      .string({ required_error: t('validation.deviceSecretRequired') })
      .trim()
      .min(1, t('validation.deviceSecretRequired'))
      .max(255, t('validation.deviceSecretMax')),
    idempotencyKey: z
      .string()
      .trim()
      .max(120, t('validation.idempotencyKeyMax'))
      .optional()
      .or(z.literal('')),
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

  if (raw.includes('invalid device credentials')) {
    return t('errors.invalidDeviceSecret');
  }

  if (raw.includes('device is not active')) {
    return t('errors.inactiveDevice');
  }

  if (raw.includes('does not belong to the current school')) {
    return t('errors.wrongSchool');
  }

  if (raw.includes('authenticated cafeteria pos device')) {
    return t('errors.deviceMismatch');
  }

  if (raw.includes('unable to resolve nfc scan')) {
    return t('errors.invalidNfcEvent');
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
