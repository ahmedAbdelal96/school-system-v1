import { ForbiddenException } from '@nestjs/common';

/**
 * Who is acting, extracted once at the controller boundary.
 * - Admin (إدارة): Superadmin / ITSupport / Admin / Manager — policies,
 *   approve, publish, certificates, control.
 * - Top admin (إدارة عليا): Superadmin / ITSupport / Admin — the only
 *   roles that may see the secret-number → student mapping.
 * - Teacher (معلم): records/submits only their own teaching assignments.
 * - Family (أسرة): Parent / Student — published certificates only, own
 *   children/self only. Published grades already flow through the
 *   existing parent/student grade views.
 */
export interface AssessmentActor {
  userId: string;
  roles: string[];
}

export const ADMIN_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Manager'];
export const TOP_ADMIN_ROLES = ['Superadmin', 'ITSupport', 'Admin'];
export const TEACHER_ROLES = ['Teacher'];
export const FAMILY_ROLES = ['Parent', 'Student'];

function hasAny(actor: AssessmentActor, roles: string[]): boolean {
  const mine = actor.roles.map((role) => role.toLowerCase());
  return roles.some((role) => mine.includes(role.toLowerCase()));
}

export const isAdmin = (actor: AssessmentActor) => hasAny(actor, ADMIN_ROLES);
export const isTopAdmin = (actor: AssessmentActor) => hasAny(actor, TOP_ADMIN_ROLES);
export const isTeacher = (actor: AssessmentActor) => hasAny(actor, TEACHER_ROLES);
export const isFamily = (actor: AssessmentActor) => hasAny(actor, FAMILY_ROLES);

export function requireAdmin(actor: AssessmentActor): void {
  if (!isAdmin(actor)) {
    throw new ForbiddenException('هذه العملية من صلاحيات إدارة المدرسة فقط');
  }
}

export function requireTopAdmin(actor: AssessmentActor): void {
  if (!isTopAdmin(actor)) {
    throw new ForbiddenException('ربط الرقم السري بالطالب من صلاحيات الإدارة العليا فقط');
  }
}

/** Build the actor from the authenticated request user. */
export function actorFromRequest(req: any): AssessmentActor {
  const user = req?.user ?? {};
  const roles: string[] =
    user.roles ?? (user.role ? [user.role] : user.activePersona ? [user.activePersona] : []);
  return { userId: user.id ?? user.sub, roles };
}
