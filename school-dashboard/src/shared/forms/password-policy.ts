/**
 * Shared password policy helpers.
 * Mirrors backend password strength checks in UserValidationService.
 */

export const PASSWORD_MIN_LENGTH = 8;

export function hasPasswordComplexity(password: string): boolean {
  return /[a-z]/.test(password) && /[A-Z]/.test(password) && /[0-9]/.test(password);
}

/**
 * Optional-password rule for create-with-user flows:
 * - empty/undefined is valid (backend auto-generates password)
 * - non-empty must satisfy full policy
 */
export function isOptionalPasswordValid(password?: string): boolean {
  if (!password) return true;
  return password.length >= PASSWORD_MIN_LENGTH && hasPasswordComplexity(password);
}

