import type { SchoolEmailDomainPolicyResponse } from '@/types/schools';

export type SchoolEmailPolicyResult =
  | { ok: true; email: string }
  | { ok: false; message: string };

function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

function extractDomain(email: string): string | null {
  const atIndex = email.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === email.length - 1) return null;
  return email.slice(atIndex + 1).trim().toLowerCase().replace(/^@+/, '');
}

export function applySchoolEmailPolicy(
  rawEmail: string,
  policy?: SchoolEmailDomainPolicyResponse,
): SchoolEmailPolicyResult {
  const normalizedInput = normalizeEmail(rawEmail);
  if (!normalizedInput) {
    return { ok: false, message: 'Email is required.' };
  }

  if (!policy || !policy.enforceForSchoolUsers || policy.emailDomainPolicy === 'OFF') {
    const looseDomain = extractDomain(normalizedInput);
    if (!looseDomain) return { ok: false, message: 'Invalid email format.' };
    return { ok: true, email: normalizedInput };
  }

  const allowedDomains = policy.domains
    .filter((item) => item.isActive)
    .map((item) => item.domain.trim().toLowerCase().replace(/^@+/, ''));
  const primaryDomain =
    policy.primaryDomain?.trim().toLowerCase().replace(/^@+/, '') ??
    allowedDomains.find(Boolean) ??
    null;

  if (allowedDomains.length === 0) {
    return { ok: false, message: 'No active school email domains configured for this school.' };
  }

  let effectiveEmail = normalizedInput;
  if (policy.emailDomainPolicy === 'AUTO_APPEND_PRIMARY' && !effectiveEmail.includes('@')) {
    if (!primaryDomain) {
      return { ok: false, message: 'No primary school email domain configured.' };
    }
    effectiveEmail = `${effectiveEmail}@${primaryDomain}`;
  }

  const domain = extractDomain(effectiveEmail);
  if (!domain) {
    return { ok: false, message: 'Invalid email format.' };
  }

  if (
    (policy.emailDomainPolicy === 'STRICT_ALLOWED' ||
      policy.emailDomainPolicy === 'AUTO_APPEND_PRIMARY') &&
    !allowedDomains.includes(domain)
  ) {
    return {
      ok: false,
      message: `Email domain "${domain}" is not allowed. Allowed domains: ${allowedDomains.join(', ')}`,
    };
  }

  return { ok: true, email: effectiveEmail };
}
