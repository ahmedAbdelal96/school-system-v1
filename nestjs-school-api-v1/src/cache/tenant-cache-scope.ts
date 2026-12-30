import type { TenantContextService } from '../common/tenant/tenant-context.service';

/**
 * Resolve the school scope that must be part of every cache key holding
 * school-owned data.
 *
 * Priority: an explicit schoolId argument, then the request tenant context.
 * When neither exists (system/background callers) the scope is the literal
 * 'unscoped', which can never collide with a real school's key — so data
 * cached by an unscoped caller is never served to a school request, and one
 * school's cached entity is never served to another school.
 */
export function resolveCacheSchoolScope(
  explicitSchoolId?: string | null,
  tenantContext?: TenantContextService | null,
): string {
  return explicitSchoolId || tenantContext?.getSchoolId() || 'unscoped';
}
