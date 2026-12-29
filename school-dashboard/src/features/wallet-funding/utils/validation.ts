import { z } from 'zod';

export const createTopUpIntentSchema = (t: (key: string) => string) =>
  z.object({
    amount: z.coerce
      .number({
        required_error: t('validation.amountRequired'),
        invalid_type_error: t('validation.amountInvalid'),
      })
      .finite(t('validation.amountInvalid'))
      .positive(t('validation.amountPositive'))
      .min(0.01, t('validation.amountMin')),
  });

export type CreateTopUpIntentFormValues = z.infer<ReturnType<typeof createTopUpIntentSchema>>;

export function createTopUpIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `wallet-topup-${crypto.randomUUID()}`;
  }

  return `wallet-topup-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function mapWalletFundingError(
  error: unknown,
  t: (key: string, options?: Record<string, string | number | Date>) => string,
) {
  const responseMessage =
    typeof error === 'object' && error !== null && 'response' in error
      ? (error as { response?: { data?: { message?: unknown } } }).response?.data?.message
      : undefined;
  const fallbackMessage =
    typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message?: unknown }).message
      : undefined;
  const raw = String(responseMessage ?? fallbackMessage ?? error ?? '').trim().toLowerCase();

  if (!raw) {
    return t('errors.generic');
  }

  if (raw.includes('parent is not linked to this student')) {
    return t('errors.childNotLinked');
  }

  if (raw.includes('student not found in current school')) {
    return t('errors.childNotLinked');
  }

  if (raw.includes('wallet top-up intent not found')) {
    return t('errors.intentNotFound');
  }

  if (raw.includes('missing paymob configuration')) {
    return t('errors.paymobMissing');
  }

  if (raw.includes('payment creation is already in progress or requires reconciliation')) {
    return t('errors.paymentReview');
  }

  if (raw.includes('cannot create a payment in status')) {
    return t('errors.pendingPaymentExists');
  }

  if (raw.includes('could not create payment') || raw.includes('payment creation failed')) {
    return t('errors.paymentCreateFailed');
  }

  if (raw.includes('invalid amount') || raw.includes('must be greater than 0')) {
    return t('errors.invalidAmount');
  }

  if (raw.includes('forbidden')) {
    return t('errors.forbidden');
  }

  if (raw.includes('not enough permissions') || raw.includes('unauthorized')) {
    return t('errors.forbidden');
  }

  return t('errors.generic');
}

