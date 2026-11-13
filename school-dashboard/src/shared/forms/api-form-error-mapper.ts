import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Normalize backend error payload into a searchable text.
 */
function normalizeErrorMessage(error: any): string {
  const raw = error?.response?.data?.message || error?.message || '';
  return Array.isArray(raw) ? raw.join(' ') : String(raw);
}

export function normalizeErrorMessages(error: any): string[] {
  const raw = error?.response?.data?.message || error?.message || '';
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  return [String(raw).trim()].filter(Boolean);
}

/**
 * Maps common backend user/identity errors to form fields.
 * Returns true when error was mapped and handled.
 */
export function mapCommonUserFieldErrors<T extends FieldValues>(
  error: any,
  setError: UseFormSetError<T>,
  t: (key: string) => string,
  fields: {
    email?: Path<T>;
    phone?: Path<T>;
    password?: Path<T>;
  },
): boolean {
  const message = normalizeErrorMessage(error).toLowerCase();

  if (fields.phone && message.includes('phone') && message.includes('already')) {
    setError(fields.phone, {
      type: 'manual',
      message: t('errors.phoneExists'),
    });
    return true;
  }

  if (fields.email && message.includes('email') && message.includes('already')) {
    setError(fields.email, {
      type: 'manual',
      message: t('errors.emailExists'),
    });
    return true;
  }

  const passwordHints = ['password', 'uppercase', 'lowercase', 'number'];
  if (fields.password && passwordHints.some((hint) => message.includes(hint))) {
    setError(fields.password, {
      type: 'manual',
      message: t('validation.passwordComplexity'),
    });
    return true;
  }

  return false;
}

/**
 * Maps common validation-contract errors from backend to specific fields.
 * Useful for UUID/enum/forbidden-property messages returned by class-validator.
 */
export function mapContractFieldErrors<T extends FieldValues>(
  error: any,
  setError: UseFormSetError<T>,
  mappings: Array<{
    field: Path<T>;
    match: (normalizedMessage: string) => boolean;
    message: string;
  }>,
): boolean {
  const normalized = normalizeErrorMessages(error)
    .map((msg) => msg.toLowerCase())
    .join(' ');

  for (const mapping of mappings) {
    if (mapping.match(normalized)) {
      setError(mapping.field, {
        type: 'manual',
        message: mapping.message,
      });
      return true;
    }
  }

  return false;
}
