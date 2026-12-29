const FINANCE_ROLES = new Set(['ADMIN', 'SUPERADMIN', 'SUPER_ADMIN', 'ITSUPPORT', 'ACCOUNTANT', 'FINANCE', 'PRINCIPAL']);

export function canViewStudentFinance(roles: string[] = []): boolean {
  return roles.some((role) => FINANCE_ROLES.has(role.toUpperCase()));
}
