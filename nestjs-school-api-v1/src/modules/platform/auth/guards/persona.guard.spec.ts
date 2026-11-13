import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PersonaGuard } from './persona.guard';
import { AuthUserContext } from '../interface/auth-user-context.interface';

class ReflectorStub {
  constructor(private readonly personas: string[] = []) {}

  getAllAndOverride<T>(key: string): T | undefined {
    if (key === 'auth:personas') {
      return this.personas as T;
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
    personas: ['Teacher', 'Parent'],
    activePersona: 'Teacher',
    permissions: [],
    tokenVersion: 1,
    ...overrides,
  };
}

describe('PersonaGuard', () => {
  it('allows when route has no required personas', () => {
    const guard = new PersonaGuard(new ReflectorStub([]) as unknown as Reflector);
    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('rejects unauthenticated user when personas are required', () => {
    const guard = new PersonaGuard(new ReflectorStub(['Teacher']) as unknown as Reflector);
    expect(() => guard.canActivate(createContext({}))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext({}))).toThrow('User not authenticated');
  });

  it('allows when active persona matches any required persona', () => {
    const guard = new PersonaGuard(
      new ReflectorStub(['Parent', 'Teacher']) as unknown as Reflector,
    );
    const request = { user: authUser({ activePersona: 'Teacher' }) };
    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('rejects when active persona does not match', () => {
    const guard = new PersonaGuard(new ReflectorStub(['Parent']) as unknown as Reflector);
    const request = { user: authUser({ activePersona: 'Teacher' }) };
    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Required persona: Parent',
    );
  });
});

