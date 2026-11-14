import { UserService } from './user.service';
import { UserManagementAuthorizationService } from './user-management-authorization.service';

describe('UserService upload permission provisioning', () => {
  const tx = {
    permissions: { findMany: jest.fn() },
    userPermissions: { createMany: jest.fn(), deleteMany: jest.fn() },
    roles: { findUnique: jest.fn() },
    users: { findUnique: jest.fn() },
  };
  const prisma = {
    permissions: { findMany: jest.fn() },
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  const repository = {
    create: jest.fn(),
    assignRole: jest.fn(),
    assignPermissions: jest.fn(),
    incrementTokenVersion: jest.fn(),
  };
  const validation = {
    validateCreate: jest.fn().mockResolvedValue({ normalizedEmail: 'user@test.local' }),
    validatePasswordStrength: jest.fn(),
    validateExists: jest.fn(),
    validateRoleExists: jest.fn(),
    validatePermissionsExist: jest.fn(),
  };
  const query = { clearCache: jest.fn() };
  const logger = { setContext: jest.fn(), log: jest.fn() };
  const counters = { incrementCounters: jest.fn() };

  let service: UserService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    validation.validateCreate.mockResolvedValue({ normalizedEmail: 'user@test.local' });
    tx.permissions.findMany.mockImplementation((args: { where?: { name?: { in?: string[] } } }) => {
      const names = args.where?.name?.in ?? [];
      if (!names.some((name) => name.startsWith('uploads:'))) return [];
      return [
        { id: 'read-id', name: 'uploads:read' },
        { id: 'upload-id', name: 'uploads:upload' },
        { id: 'manage-id', name: 'uploads:manage' },
        { id: 'restore-id', name: 'uploads:restore' },
        { id: 'hard-delete-id', name: 'uploads:hard-delete' },
      ];
    });
    prisma.permissions.findMany.mockResolvedValue([
      { id: 'read-id', name: 'uploads:read' },
      { id: 'manage-id', name: 'uploads:manage' },
    ]);
    tx.roles.findUnique.mockResolvedValue({ name: 'Admin' });
    validation.validateExists.mockResolvedValue({
      id: 'user-id',
      schoolId: 'school-id',
      status: 'Active',
      isDeleted: false,
      roles: { name: 'Teacher' },
    });
    validation.validateRoleExists.mockResolvedValue({ name: 'Teacher' });
    repository.create.mockResolvedValue({
      id: 'user-id',
      schoolId: 'school-id',
      status: 'Active',
      passwordHash: 'hash',
    });
    service = new UserService(
      prisma as never,
      repository as never,
      validation as never,
      query as never,
      logger as never,
      counters as never,
      new UserManagementAuthorizationService(),
    );
  });

  it('provisions all upload-management permissions for a new Admin without blanket grants to others', async () => {
    await service.create({
      fullName: 'Admin',
      email: 'user@test.local',
      password: 'StrongPassword123!',
      roleId: 'admin-role',
      schoolId: 'school-id',
    });

    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-id', permissionId: 'read-id', granted: true, isRoleDefault: true },
        { userId: 'user-id', permissionId: 'upload-id', granted: true, isRoleDefault: true },
        { userId: 'user-id', permissionId: 'manage-id', granted: true, isRoleDefault: true },
        { userId: 'user-id', permissionId: 'restore-id', granted: true, isRoleDefault: true },
        { userId: 'user-id', permissionId: 'hard-delete-id', granted: true, isRoleDefault: true },
      ],
    });
  });

  it('provisions only attachment upload permission for an ordinary school user', async () => {
    tx.roles.findUnique.mockResolvedValue({ name: 'Teacher' });

    await service.create({
      fullName: 'Teacher',
      email: 'user@test.local',
      password: 'StrongPassword123!',
      roleId: 'teacher-role',
      schoolId: 'school-id',
    });

    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: [{ userId: 'user-id', permissionId: 'upload-id', granted: true, isRoleDefault: true }],
    });
  });

  it('reconciles upload permissions when an account changes role', async () => {
    repository.assignRole.mockResolvedValue({ id: 'user-id', schoolId: 'school-id' });
    tx.roles.findUnique.mockResolvedValue({ name: 'Teacher' });

    await service.assignRole('user-id', 'teacher-role', 'admin-id', {
      sub: 'admin-id',
      schoolId: 'school-id',
      roles: ['Superadmin'],
      personas: [],
      activePersona: '',
      permissions: ['MANAGE_USERS'],
      tokenVersion: 0,
    });

    expect(tx.userPermissions.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-id',
        permissionId: { in: ['read-id', 'upload-id', 'manage-id', 'restore-id', 'hard-delete-id'] },
        isRoleDefault: true,
      },
    });
    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: [{ userId: 'user-id', permissionId: 'upload-id', granted: true, isRoleDefault: true }],
    });
  });

  it('persists explicit upload grants and denials without deleting role defaults', async () => {
    repository.assignPermissions.mockResolvedValue(1);
    tx.users.findUnique.mockResolvedValue({ roleId: 'teacher-role', schoolId: 'school-id' });
    tx.roles.findUnique.mockResolvedValue({ name: 'Teacher' });

    await service.assignPermissions('user-id', ['read-id', 'manage-id'], 'admin-id', {
      sub: 'admin-id',
      schoolId: 'school-id',
      roles: ['Superadmin'],
      personas: [],
      activePersona: '',
      permissions: ['MANAGE_USERS'],
      tokenVersion: 0,
    });

    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-id', permissionId: 'read-id', granted: true, isRoleDefault: false },
        { userId: 'user-id', permissionId: 'upload-id', granted: false, isRoleDefault: false },
        { userId: 'user-id', permissionId: 'manage-id', granted: true, isRoleDefault: false },
        { userId: 'user-id', permissionId: 'restore-id', granted: false, isRoleDefault: false },
        { userId: 'user-id', permissionId: 'hard-delete-id', granted: false, isRoleDefault: false },
      ],
    });
  });
});
