/**
 * ============================================================================
 * @Auth DECORATOR - UNIFIED AUTHORIZATION
 * ============================================================================
 *
 * Single decorator for all authorization requirements.
 * Applies multiple guards in the correct order:
 * 1. JwtAuthGuard - Authentication
 * 2. RoleGuard - Role-based access
 * 3. PersonaGuard - Business context validation
 * 4. PermissionGuard - Fine-grained permissions
 * 5. SchoolScopeGuard - Multi-tenant isolation
 *
 * @example
 * // Admin only
 * @Auth({ roles: ['Admin'] })
 *
 * @example
 * // Teacher persona with specific permission
 * @Auth({ personas: ['Teacher'], permissions: ['CREATE_HOMEWORK'] })
 *
 * @example
 * // Company-level endpoint (bypass school scope)
 * @Auth({ roles: ['Superadmin'], schoolScoped: false })
 *
 * @example
 * // Legacy compatibility (requireSchoolAccess maps to schoolScoped)
 * @Auth({ roles: ['Admin'], requireSchoolAccess: true })
 * ============================================================================
 */

import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RoleGuard } from '../guards/role.guard';
import { PersonaGuard } from '../guards/persona.guard';
import { PermissionGuard } from '../guards/permissions.guard';
import { SchoolScopeGuard } from '../guards/school-scope.guard';

/**
 * Auth Decorator Options
 */
export type AuthOptions = {
  /**
   * Required roles (Admin, Manager, Teacher, etc.)
   * User must have at least one of these roles.
   *
   * Special roles:
   * - Superadmin: Bypasses most checks
   * - ITSupport: Bypasses most checks
   */
  roles?: string[];

  /**
   * Required personas (Teacher, Parent, Student, etc.)
   * User's activePersona must match one of these.
   */
  personas?: string[];

  /**
   * Required permissions (CREATE_HOMEWORK, GRADE_STUDENTS, etc.)
   * User must have ALL of these permissions.
   */
  permissions?: string[];

  /**
   * School scope enforcement (default: true)
   *
   * - true: User must have valid schoolId (school-scoped)
   * - false: Allow company-level users (schoolId can be null)
   *
   * @default true
   */
  schoolScoped?: boolean;

  /**
   * Legacy compatibility for requireSchoolAccess
   * Maps to schoolScoped internally
   *
   * @deprecated Use schoolScoped instead
   */
  requireSchoolAccess?: boolean;
};

/**
 * Unified Auth Decorator
 *
 * Applies authentication and authorization guards based on options.
 * All guards are applied, but only enforce rules if options are provided.
 */
export function Auth(options: AuthOptions = {}) {
  // Legacy compatibility: map requireSchoolAccess to schoolScoped
  const schoolScoped = options.schoolScoped ?? options.requireSchoolAccess ?? true;

  return applyDecorators(
    SetMetadata('auth:roles', options.roles ?? []),
    SetMetadata('auth:personas', options.personas ?? []),
    SetMetadata('auth:permissions', options.permissions ?? []),
    SetMetadata('auth:schoolScoped', schoolScoped),
    UseGuards(JwtAuthGuard, RoleGuard, PersonaGuard, PermissionGuard, SchoolScopeGuard),
  );
}
