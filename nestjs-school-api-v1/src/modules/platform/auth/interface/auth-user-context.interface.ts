/**
 * ============================================================================
 * AUTH USER CONTEXT INTERFACE
 * ============================================================================
 *
 * This interface represents the **decoded JWT payload** that is attached to
 * `request.user` by the JwtStrategy after successful authentication.
 *
 * This is the **single source of truth** for user identity and authorization
 * context throughout the application lifecycle.
 *
 * ============================================================================
 * ARCHITECTURAL PRINCIPLES
 * ============================================================================
 *
 * 1. **Stateless Authorization**
 *    - All authorization decisions are made from JWT payload only
 *    - No database queries in Guards
 *    - Fast, scalable, and horizontally distributable
 *
 * 2. **Multi-Tenant Architecture**
 *    - schoolId provides tenant isolation
 *    - null schoolId = company-level user (Superadmin, ITSupport)
 *    - School-scoped users always have a valid schoolId
 *
 * 3. **Multi-Persona Support**
 *    - Users can have multiple personas (Teacher, Parent, Student, etc.)
 *    - Only ONE persona is active at a time (activePersona)
 *    - Persona switching requires new JWT issuance
 *
 * 4. **Role-Based Access Control (RBAC)**
 *    - roles[] contains authorization roles (Admin, Manager, etc.)
 *    - Evaluated by RoleGuard
 *    - Superadmin and ITSupport bypass most role checks
 *
 * 5. **Permission-Based Access Control**
 *    - permissions[] contains flattened permission names
 *    - Evaluated by PermissionGuard
 *    - Permissions are resolved at login time
 *
 * 6. **Token Versioning**
 *    - tokenVersion enables instant token revocation
 *    - Incrementing version invalidates all existing tokens
 *    - Used for logout, password reset, security incidents
 *
 * ============================================================================
 */

export interface AuthUserContext {
  /**
   * User ID (UUID)
   *
   * Primary identifier of the authenticated user.
   * Maps to Users.id in the database.
   *
   * @example "550e8400-e29b-41d4-a716-446655440000"
   */
  sub: string;

  /**
   * School ID (UUID | null)
   *
   * - **null**: Company-level user (Superadmin, ITSupport)
   * - **UUID**: School-scoped user (Admin, Teacher, Student, Parent, etc.)
   *
   * Used for multi-tenant data isolation.
   * All database queries MUST filter by schoolId for school-scoped users.
   *
   * @example "660e8400-e29b-41d4-a716-446655440001"
   * @example null // For Superadmin
   */
  schoolId: string | null;

  /**
   * User Roles (Authorization)
   *
   * List of roles assigned to the user.
   * Used by RoleGuard to enforce role-based access control.
   *
   * Common roles:
   * - Superadmin: Full system access
   * - ITSupport: Technical support access
   * - Admin: School administration
   * - Manager: Department management
   * - Teacher: Teaching staff
   * - Student: Student access
   * - Parent: Parent access
   *
   * Note: Most users have ONE role, but multiple roles are supported.
   *
   * @example ["Admin", "Manager"]
   */
  roles: string[];

  /**
   * User Personas (Business Context)
   *
   * List of ALL personas the user can assume.
   * A user can have multiple personas simultaneously.
   *
   * Example: A user can be both a Teacher AND a Parent.
   *
   * Available personas:
   * - Teacher: Faculty member
   * - Student: Enrolled student
   * - Parent: Guardian of student(s)
   * - Staff: Administrative staff
   * - Driver: Bus driver
   * - Librarian: Library staff
   *
   * @example ["Teacher", "Parent"]
   */
  personas: string[];

  /**
   * Active Persona (Current Working Context)
   *
   * The CURRENT persona the user is acting as.
   * Only ONE persona can be active at a time.
   *
   * - Set during login (defaults to primary persona)
   * - Can be changed via /auth/switch-persona endpoint
   * - Evaluated by PersonaGuard
   *
   * Business logic should respect the active persona.
   *
   * @example "Teacher"
   */
  activePersona: string;

  /**
   * User Permissions (Fine-Grained Access Control)
   *
   * Flattened list of permission names.
   * Resolved at login time from:
   * - Role-based permissions
   * - User-specific permission grants/denials
   *
   * Used by PermissionGuard for fine-grained authorization.
   *
   * @optional Available when permissions are needed
   * @example ["CREATE_HOMEWORK", "GRADE_STUDENTS", "VIEW_REPORTS"]
   */
  permissions?: string[];

  /** True when explicit user permission rows exist and must not be bypassed. */
  permissionsAreExplicit?: boolean;

  /**
   * Token Version (Security & Revocation)
   *
   * Integer version number incremented on:
   * - Logout (all sessions)
   * - Password reset
   * - Account security incident
   * - Manual token revocation
   *
   * When refreshing access token:
   * - Payload.tokenVersion MUST match Users.tokenVersion
   * - Mismatch = token revoked = authentication failure
   *
   * This enables instant token invalidation without:
   * - Token blacklisting
   * - Database lookups during validation
   *
   * @example 5
   */
  tokenVersion: number;
}

/**
 * ============================================================================
 * TYPE GUARDS & UTILITIES
 * ============================================================================
 */

/**
 * Check if user is a company-level administrator
 */
export function isCompanyLevelUser(user: AuthUserContext): boolean {
  return (
    user.schoolId === null &&
    (user.roles.includes('Superadmin') || user.roles.includes('ITSupport'))
  );
}

/**
 * Check if user is school-scoped
 */
export function isSchoolScopedUser(user: AuthUserContext): boolean {
  return user.schoolId !== null;
}

/**
 * Check if user has a specific role
 */
export function hasRole(user: AuthUserContext, role: string): boolean {
  return user.roles.includes(role);
}

/**
 * Check if user has any of the specified roles
 */
export function hasAnyRole(user: AuthUserContext, roles: string[]): boolean {
  return roles.some((role) => user.roles.includes(role));
}

/**
 * Check if user has all of the specified roles
 */
export function hasAllRoles(user: AuthUserContext, roles: string[]): boolean {
  return roles.every((role) => user.roles.includes(role));
}

/**
 * Check if user has a specific persona
 */
export function hasPersona(user: AuthUserContext, persona: string): boolean {
  return user.personas.includes(persona);
}

/**
 * Check if user is currently acting as a specific persona
 */
export function isActivePersona(user: AuthUserContext, persona: string): boolean {
  return user.activePersona === persona;
}

/**
 * Check if user has a specific permission
 */
export function hasPermission(user: AuthUserContext, permission: string): boolean {
  return user.permissions?.includes(permission) ?? false;
}

/**
 * Check if user has all of the specified permissions
 */
export function hasAllPermissions(user: AuthUserContext, permissions: string[]): boolean {
  return permissions.every((p) => user.permissions?.includes(p) ?? false);
}
