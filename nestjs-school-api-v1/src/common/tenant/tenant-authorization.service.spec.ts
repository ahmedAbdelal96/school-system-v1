import { ForbiddenException } from '@nestjs/common';
import { TenantAuthorizationService } from './tenant-authorization.service';

describe('TenantAuthorizationService', () => {
  const service = new TenantAuthorizationService();

  const schoolUser = (overrides: Record<string, unknown> = {}) => ({
    sub: 'user-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    ...overrides,
  });

  it('uses the authenticated school and rejects a conflicting request value', () => {
    const request = { params: {}, query: { schoolId: 'school-2' }, body: {} };

    expect(() => service.resolveHttpSchool(schoolUser(), request, true)).toThrow(
      ForbiddenException,
    );
  });

  it('strips a matching school value after validating it against the token', () => {
    const request = { params: {}, query: { schoolId: 'school-1' }, body: {} };

    expect(service.resolveHttpSchool(schoolUser(), request, true)).toBe('school-1');
    expect(request.query).toEqual({});
  });

  it('requires exactly one explicit target for a company operator', () => {
    expect(() =>
      service.resolveHttpSchool(
        schoolUser({ schoolId: null, roles: ['Superadmin'] }),
        { params: {}, query: {}, body: {} },
        true,
      ),
    ).toThrow('Explicit school context is required');

    expect(() =>
      service.resolveHttpSchool(
        schoolUser({ schoolId: null, roles: ['Superadmin'] }),
        { params: { schoolId: 'school-1' }, query: { schoolId: 'school-2' }, body: {} },
        true,
      ),
    ).toThrow('Conflicting school context');
  });

  it('allows a company operator to target one explicit school', () => {
    const request = { params: {}, query: { schoolId: 'school-2' }, body: {} };

    expect(
      service.resolveHttpSchool(
        schoolUser({ schoolId: null, roles: ['ITSupport'] }),
        request,
        true,
      ),
    ).toBe('school-2');
    expect(request.query).toEqual({});
  });

  it('applies the same rules to websocket school selection', () => {
    expect(service.resolveSocketSchool(schoolUser(), undefined)).toBe('school-1');
    expect(() => service.resolveSocketSchool(schoolUser(), 'school-2')).toThrow(ForbiddenException);
    expect(() =>
      service.resolveSocketSchool(schoolUser({ schoolId: null, roles: ['Superadmin'] }), undefined),
    ).toThrow('Explicit school context is required');
    expect(
      service.resolveSocketSchool(
        schoolUser({ schoolId: null, roles: ['Superadmin'] }),
        'school-2',
      ),
    ).toBe('school-2');
  });
});
