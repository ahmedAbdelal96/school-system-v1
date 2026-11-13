type UserPayload = {
  fullName?: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  password?: string;
  avatar?: string;
  [key: string]: unknown;
};

function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Removes optional user fields when they are empty strings.
 * Prevents backend class-validator from receiving invalid blank values.
 */
export function normalizeUserPayload<T extends UserPayload>(user: T): T {
  const normalized: UserPayload = { ...user };

  const optionalKeys: Array<keyof UserPayload> = ['nameAr', 'email', 'phone', 'password', 'avatar'];
  for (const key of optionalKeys) {
    const normalizedValue = normalizeOptionalString(normalized[key]);
    if (normalizedValue === undefined) {
      delete normalized[key];
    } else {
      normalized[key] = normalizedValue;
    }
  }

  // fullName is required in these forms, but still normalize surrounding spaces
  if (typeof normalized.fullName === 'string') {
    normalized.fullName = normalized.fullName.trim();
  }

  return normalized as T;
}

