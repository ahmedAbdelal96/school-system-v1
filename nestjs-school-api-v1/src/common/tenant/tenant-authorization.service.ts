import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUserContext } from '../../modules/platform/auth/interface/auth-user-context.interface';

type RequestLike = {
  params?: unknown;
  query?: unknown;
  body?: unknown;
  effectiveSchoolId?: string | null;
};

/** Central request-level tenant policy. Module services still validate record ownership. */
@Injectable()
export class TenantAuthorizationService {
  private readonly companyOperatorRoles = new Set(['SUPERADMIN', 'ITSUPPORT']);

  resolveHttpSchool(
    user: AuthUserContext,
    request: RequestLike,
    schoolScoped: boolean,
  ): string | null {
    if (!user) throw new ForbiddenException('User not authenticated');

    const inputSchoolIds = this.extractSchoolIds(request);

    if (!schoolScoped) {
      this.assertNoConflictingSchoolIds(user, inputSchoolIds);
      request.effectiveSchoolId = user.schoolId ?? null;
      return request.effectiveSchoolId;
    }

    if (user.schoolId) {
      if (inputSchoolIds.some((id) => id !== user.schoolId)) {
        throw new ForbiddenException('School scope mismatch');
      }
      request.effectiveSchoolId = user.schoolId;
      this.stripSchoolIdsFromQuery(request);
      return user.schoolId;
    }

    if (!this.isCompanyOperator(user)) {
      throw new ForbiddenException('Company-level token is not allowed on school-scoped endpoint');
    }

    if (inputSchoolIds.length > 1) {
      throw new ForbiddenException('Conflicting school context');
    }

    if (inputSchoolIds.length !== 1) {
      throw new ForbiddenException('Explicit school context is required');
    }

    request.effectiveSchoolId = inputSchoolIds[0];
    this.stripSchoolIdsFromQuery(request);
    return inputSchoolIds[0];
  }

  resolveSocketSchool(user: AuthUserContext, requestedSchoolId?: string | null): string {
    const requested = requestedSchoolId?.trim();
    if (user.schoolId) {
      if (requested && requested !== user.schoolId) {
        throw new ForbiddenException('School scope mismatch');
      }
      return user.schoolId;
    }
    if (!this.isCompanyOperator(user) || !requested) {
      throw new ForbiddenException('Explicit school context is required');
    }
    return requested;
  }

  isCompanyOperator(user: AuthUserContext): boolean {
    return (user.roles ?? []).some((role) => this.companyOperatorRoles.has(role.toUpperCase()));
  }

  private assertNoConflictingSchoolIds(user: AuthUserContext, inputSchoolIds: string[]): void {
    if (!user.schoolId && inputSchoolIds.length > 1) {
      throw new ForbiddenException('School scope mismatch');
    }
    if (user.schoolId && inputSchoolIds.some((id) => id !== user.schoolId)) {
      throw new ForbiddenException('School scope mismatch');
    }
  }

  private extractSchoolIds(request: RequestLike): string[] {
    const collected = new Set<string>();
    const visited = new Set<unknown>();

    const collect = (value: unknown) => {
      if (typeof value === 'string' && value.trim()) collected.add(value.trim());
      else if (Array.isArray(value)) value.forEach(collect);
    };

    const visit = (node: unknown): void => {
      if (!node || typeof node !== 'object' || visited.has(node)) return;
      visited.add(node);
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      for (const [key, value] of Object.entries(node)) {
        if (this.isSchoolIdKey(key)) collect(value);
        if (key.toLowerCase() === 'school' && value && typeof value === 'object') {
          collect((value as Record<string, unknown>).id);
        }
        visit(value);
      }
    };

    [request.params, request.query, request.body].forEach(visit);
    return Array.from(collected);
  }

  private stripSchoolIdsFromQuery(request: RequestLike): void {
    const strip = (node: unknown): void => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(strip);
        return;
      }
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (this.isSchoolIdKey(key)) delete record[key];
        else strip(record[key]);
      }
    };
    strip(request.query);
  }

  private isSchoolIdKey(key: string): boolean {
    const normalized = key.toLowerCase();
    return normalized === 'schoolid' || normalized === 'school_id';
  }
}
