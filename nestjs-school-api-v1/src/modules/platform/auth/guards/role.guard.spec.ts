import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleGuard } from './role.guard';
import { AuthUserContext } from '../interface/auth-user-context.interface';

class ReflectorStub {
  constructor(private readonly roles: string[] = []) {}

  getAllAndOverride<T>(key: string): T | undefined {
    if (key === 'auth:roles') {
      return this.roles as T;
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
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: [],
    tokenVersion: 1,
    ...overrides,
  };
}

describe('RoleGuard', () => {
  it('allows when route has no required roles', () => {
    const guard = new RoleGuard(new ReflectorStub([]) as unknown as Reflector);
    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('rejects unauthenticated user when roles are required', () => {
    const guard = new RoleGuard(new ReflectorStub(['Admin']) as unknown as Reflector);
    expect(() => guard.canActivate(createContext({}))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext({}))).toThrow('User not authenticated');
  });

  it('allows matching role', () => {
    const guard = new RoleGuard(new ReflectorStub(['Admin']) as unknown as Reflector);
    const request = { user: authUser({ roles: ['Admin'] }) };
    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('matches roles case-insensitively', () => {
    const guard = new RoleGuard(new ReflectorStub(['manager']) as unknown as Reflector);
    const request = { user: authUser({ roles: ['MANAGER'] }) };
    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('allows company-level override roles regardless of required role', () => {
    const guard = new RoleGuard(new ReflectorStub(['Teacher']) as unknown as Reflector);

    const superadminRequest = { user: authUser({ roles: ['Superadmin'], schoolId: null }) };
    const itSupportRequest = { user: authUser({ roles: ['ITSupport'], schoolId: null }) };

    expect(guard.canActivate(createContext(superadminRequest))).toBe(true);
    expect(guard.canActivate(createContext(itSupportRequest))).toBe(true);
  });

  it('rejects when no role matches', () => {
    const guard = new RoleGuard(new ReflectorStub(['Teacher']) as unknown as Reflector);
    const request = { user: authUser({ roles: ['Parent'] }) };
    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Required roles: Teacher',
    );
  });
});

