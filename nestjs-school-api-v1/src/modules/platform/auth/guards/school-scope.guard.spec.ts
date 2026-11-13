import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolScopeGuard } from './school-scope.guard';
import { AuthUserContext } from '../interface/auth-user-context.interface';

type MetadataState = {
  schoolScoped?: boolean;
  isPublic?: boolean;
};

class ReflectorStub {
  constructor(private readonly state: MetadataState) {}

  getAllAndOverride<T>(key: string): T | undefined {
    if (key === 'auth:schoolScoped') {
      return this.state.schoolScoped as T | undefined;
    }

    if (key === 'isPublic') {
      return this.state.isPublic as T | undefined;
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

function schoolUser(schoolId = 'school-1'): AuthUserContext {
  return {
    sub: 'user-1',
    schoolId,
    roles: ['Admin'],
    personas: ['Staff'],
    activePersona: 'Staff',
    permissions: [],
    tokenVersion: 1,
  };
}

describe('SchoolScopeGuard', () => {
  it('allows public routes', () => {
    const guard = new SchoolScopeGuard(
      new ReflectorStub({ isPublic: true }) as unknown as Reflector,
    );
    const request: Record<string, unknown> = {};

    expect(guard.canActivate(createContext(request))).toBe(true);
  });

  it('allows company and school users on non-school-scoped routes', () => {
    const guard = new SchoolScopeGuard(
      new ReflectorStub({ schoolScoped: false }) as unknown as Reflector,
    );

    const companyRequest: Record<string, unknown> = {
      user: { ...schoolUser(), schoolId: null },
    };
    const schoolRequest: Record<string, unknown> = {
      user: schoolUser('school-7'),
    };

    expect(guard.canActivate(createContext(companyRequest))).toBe(true);
    expect(companyRequest.effectiveSchoolId).toBeNull();

    expect(guard.canActivate(createContext(schoolRequest))).toBe(true);
    expect(schoolRequest.effectiveSchoolId).toBe('school-7');
  });

  it('rejects unauthenticated requests on protected routes', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);

    expect(() => guard.canActivate(createContext({}))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext({}))).toThrow('User not authenticated');
  });

  it('rejects company-level token on school-scoped route', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: { ...schoolUser(), schoolId: null },
    };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Company-level token is not allowed on school-scoped endpoint',
    );
  });

  it('requires an explicit school target for a company-level operator', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: { ...schoolUser(), schoolId: null, roles: ['Superadmin'] },
    };

    expect(() => guard.canActivate(createContext(request))).toThrow(
      'Explicit school context is required',
    );
  });

  it('allows a company-level operator with exactly one explicit school target', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: { ...schoolUser(), schoolId: null, roles: ['Superadmin'] },
      query: { schoolId: 'school-8' },
    };

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(request.effectiveSchoolId).toBe('school-8');
    expect(request.query).toEqual({});
  });

  it('allows school-scoped route when no request schoolId is provided', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: schoolUser('school-2'),
      params: {},
      query: {},
      body: {},
    };

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(request.effectiveSchoolId).toBe('school-2');
  });

  it('rejects schoolId mismatch in params/query/body', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);

    const request: Record<string, unknown> = {
      user: schoolUser('school-2'),
      params: { schoolId: 'school-2' },
      query: { schoolId: 'school-3' },
      body: { schoolId: 'school-2' },
    };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createContext(request))).toThrow('School scope mismatch');
  });

  it('rejects nested school identifier mismatch', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: schoolUser('school-10'),
      body: {
        school: { id: 'school-11' },
      },
    };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
  });

  it('rejects deep array/object mismatch in payload', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: schoolUser('school-20'),
      body: {
        items: [{ schoolId: 'school-20' }, { nested: { school_id: 'school-99' } }],
      },
    };

    expect(() => guard.canActivate(createContext(request))).toThrow('School scope mismatch');
  });

  it('accepts deep payload when all discovered school ids match user scope', () => {
    const guard = new SchoolScopeGuard(new ReflectorStub({}) as unknown as Reflector);
    const request: Record<string, unknown> = {
      user: schoolUser('school-55'),
      body: {
        schoolId: 'school-55',
        nested: {
          school: { id: 'school-55' },
          list: [{ school_id: 'school-55' }],
        },
      },
    };

    expect(guard.canActivate(createContext(request))).toBe(true);
  });
});
