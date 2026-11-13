import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionGuard } from './permissions.guard';
import { AuthUserContext } from '../interface/auth-user-context.interface';

class ReflectorStub {
  constructor(private readonly permissions: string[] = []) {}

  getAllAndOverride<T>(key: string): T | undefined {
    if (key === 'auth:permissions') {
      return this.permissions as T;
    }
    return undefined;
  }
}

function createContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function authUser(overrides: Partial<AuthUserContext> = {}): AuthUserContext {
  return {
    sub: 'user-1',
    schoolId: 'school-1',
    roles: ['Teacher'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: ['VIEW_STUDENTS', 'EDIT_STUDENTS'],
    tokenVersion: 1,
    ...overrides,
  };
}

describe('PermissionGuard', () => {
  it('allows when route has no required permissions', () => {
    const guard = new PermissionGuard(new ReflectorStub([]) as unknown as Reflector);
    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('rejects user without permission set when permissions are required', () => {
    const guard = new PermissionGuard(
      new ReflectorStub(['VIEW_STUDENTS']) as unknown as Reflector,
    );
    const request = { user: authUser({ permissions: undefined }) };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'User has no permissions',
    );
  });

  it('allows when user has all required permissions', () => {
    const guard = new PermissionGuard(
      new ReflectorStub(['VIEW_STUDENTS', 'EDIT_STUDENTS']) as unknown as Reflector,
    );
    const request = { user: authUser() };
    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('rejects when user misses one required permission', () => {
    const guard = new PermissionGuard(
      new ReflectorStub(['VIEW_STUDENTS', 'DELETE_STUDENTS']) as unknown as Reflector,
    );
    const request = { user: authUser() };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Required permissions: VIEW_STUDENTS, DELETE_STUDENTS',
    );
  });

  it('allows Superadmin even without explicit permission list in token', () => {
    const guard = new PermissionGuard(
      new ReflectorStub(['transport:buses:manage']) as unknown as Reflector,
    );
    const request = {
      user: authUser({
        roles: ['Superadmin'],
        permissions: [],
        schoolId: null,
      }),
    };

    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('rejects Admin when explicit permission rows are missing', () => {
    const guard = new PermissionGuard(
      new ReflectorStub(['transport:routes:manage']) as unknown as Reflector,
    );
    const request = {
      user: authUser({
        roles: ['Admin'],
        permissions: [],
        schoolId: 'school-1',
      }),
    };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
  });
});
