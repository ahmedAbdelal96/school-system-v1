import { ForbiddenException } from '@nestjs/common';

/**
 * Who is acting, extracted once at the controller boundary.
 * - Admin (إدارة): Superadmin / ITSupport / Admin / Manager — print
 *   identity settings, print-log review, government export.
 * - Staff (موظفو المدرسة): admin plus the roles that print documents
 *   for their own work — they may read the print identity and record
 *   a print, never change settings or export government files.
 * Parents/students are refused here; their documents come through
 * their own portals.
 */
export interface PrintingActor {
  userId: string;
  roles: string[];
}

export const PRINT_ADMIN_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Manager'];
export const PRINT_STAFF_ROLES = [
  ...PRINT_ADMIN_ROLES,
  'ITSchool',
  'Teacher',
  'Accountant',
  'Receptionist',
  'HR',
  'Librarian',
  'Nurse',
  'Counselor',
  'Staff',
];

function hasAny(actor: PrintingActor, roles: string[]): boolean {
  const mine = actor.roles.map((role) => role.toLowerCase());
  return roles.some((role) => mine.includes(role.toLowerCase()));
}

export const isPrintAdmin = (actor: PrintingActor) => hasAny(actor, PRINT_ADMIN_ROLES);
export const isPrintStaff = (actor: PrintingActor) => hasAny(actor, PRINT_STAFF_ROLES);

export function requirePrintAdmin(actor: PrintingActor): void {
  if (!isPrintAdmin(actor)) {
    throw new ForbiddenException('هذه العملية من صلاحيات إدارة المدرسة فقط');
  }
}

export function requirePrintStaff(actor: PrintingActor): void {
  if (!isPrintStaff(actor)) {
    throw new ForbiddenException('الطباعة وسجلها لموظفي المدرسة فقط');
  }
}

/** Build the actor from the authenticated request user. */
export function printingActorFromRequest(req: any): PrintingActor {
  const user = req?.user ?? {};
  const roles: string[] =
    user.roles ?? (user.role ? [user.role] : user.activePersona ? [user.activePersona] : []);
  return { userId: user.id ?? user.sub, roles };
}
