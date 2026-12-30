const FINANCE_ROLES = new Set([
  'ADMIN',
  'SUPERADMIN',
  'SUPER_ADMIN',
  'ITSUPPORT',
  'ACCOUNTANT',
  'FINANCE',
  'PRINCIPAL',
]);

export function canViewStudentFinance(roles: string[] = []): boolean {
  return roles.some((role) => FINANCE_ROLES.has(role.toUpperCase()));
}

const HEALTH_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'SUPERADMIN',
  'SUPER_ADMIN',
  'ITSUPPORT',
  'NURSE',
]);

/** Clinic/health facts: administration and the nurse only. */
export function canViewStudentHealth(roles: string[] = []): boolean {
  return roles.some((role) => HEALTH_ROLES.has(role.toUpperCase()));
}

const PROFILE_FINANCE_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'SUPERADMIN',
  'SUPER_ADMIN',
  'ITSUPPORT',
  'ACCOUNTANT',
  'PRINCIPAL',
]);

/**
 * Finance visibility inside the student profile/timeline. Administration and
 * accounting roles may see it; an explicit permission set that lacks
 * finance:reports:read is a deliberate denial and wins over the role.
 */
export function canViewStudentProfileFinance(user: {
  roles?: string[];
  permissions?: string[];
  permissionsAreExplicit?: boolean;
}): boolean {
  const roles = (user.roles || []).map((role) => role.toUpperCase());
  if (!roles.some((role) => PROFILE_FINANCE_ROLES.has(role))) return false;
  if (user.permissionsAreExplicit && !(user.permissions || []).includes('finance:reports:read')) {
    return false;
  }
  return true;
}
