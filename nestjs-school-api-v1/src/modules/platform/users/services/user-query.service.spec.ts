import { UserQueryService } from './user-query.service';

describe('UserQueryService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const cacheManagerMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const repositoryMock = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };

    const prismaMock = {};

    const service = new UserQueryService(
      prismaMock as any,
      repositoryMock as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    return { service, repositoryMock };
  };

  it('normalizes invalid page/limit values in findAll', async () => {
    const { service, repositoryMock } = createService();

    const result = await service.findAll({ page: -1, limit: 0 });

    expect(repositoryMock.findMany).toHaveBeenCalledWith(
      expect.any(Object),
      0,
      1,
      expect.any(Object),
      false,
    );
    expect(result.meta.page).toBe(1);
    expect(result.meta.limit).toBe(1);
  });

  it('caps search limit to max 100', async () => {
    const { service, repositoryMock } = createService();

    await service.search('john', undefined, 5000);

    expect(repositoryMock.findMany).toHaveBeenCalledWith(expect.any(Object), 0, 100);
  });

  it('falls back to all permissions for the superadmin role when explicit permissions are empty', async () => {
    const cacheManagerMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const repositoryMock = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findForAuth: jest.fn().mockResolvedValue({
        id: 'user-1',
        schoolId: 'school-1',
        status: 'Active',
        isDeleted: false,
        tokenVersion: 0,
        roles: { name: 'Superadmin' },
        userPermissions: [],
        userPersonas: [],
      }),
    };

    const prismaMock = {
      permissions: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { name: 'transport:buses:manage' },
            { name: 'transport:attendance:manage' },
          ]),
      },
    };

    const service = new UserQueryService(
      prismaMock as any,
      repositoryMock as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    const snapshot = await service.getAuthSnapshot('user-1');

    expect(prismaMock.permissions.findMany).toHaveBeenCalledWith({
      select: { name: true },
    });
    expect(snapshot?.permissions).toEqual([
      'transport:buses:manage',
      'transport:attendance:manage',
    ]);
  });

  it('lets an explicit upload denial override a role-derived upload default', async () => {
    const cacheManagerMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const repositoryMock = {
      findForAuth: jest.fn().mockResolvedValue({
        id: 'admin-id',
        tokenVersion: 4,
        schoolId: 'school-id',
        status: 'Active',
        isDeleted: false,
        roles: { id: 'role-id', name: 'Admin' },
        userPermissions: [
          { granted: true, isRoleDefault: true, permissions: { name: 'uploads:hard-delete' } },
          { granted: false, isRoleDefault: false, permissions: { name: 'uploads:hard-delete' } },
          { granted: true, isRoleDefault: true, permissions: { name: 'uploads:read' } },
        ],
        userPersonas: [],
      }),
    };
    const service = new UserQueryService(
      {} as any,
      repositoryMock as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    const snapshot = await service.getAuthSnapshot('admin-id');

    expect(snapshot?.permissions).toContain('uploads:read');
    expect(snapshot?.permissions).not.toContain('uploads:hard-delete');
  });

  it('lets an explicit identity-management denial override an Admin default', async () => {
    const cacheManagerMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const repositoryMock = {
      findForAuth: jest.fn().mockResolvedValue({
        id: 'admin-id',
        tokenVersion: 4,
        schoolId: 'school-id',
        status: 'Active',
        isDeleted: false,
        roles: { id: 'role-id', name: 'Admin' },
        userPermissions: [
          { granted: true, isRoleDefault: true, permissions: { name: 'DELETE_USERS' } },
          { granted: false, isRoleDefault: false, permissions: { name: 'DELETE_USERS' } },
          { granted: true, isRoleDefault: true, permissions: { name: 'UPDATE_USERS' } },
        ],
        userPersonas: [],
      }),
    };
    const service = new UserQueryService(
      {} as any,
      repositoryMock as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    const snapshot = await service.getAuthSnapshot('admin-id');

    expect(snapshot?.permissions).toContain('UPDATE_USERS');
    expect(snapshot?.permissions).not.toContain('DELETE_USERS');
    expect(snapshot?.permissionsAreExplicit).toBe(true);
  });
});
