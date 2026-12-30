import { UserService } from './user.service';
import { UserManagementAuthorizationService } from './user-management-authorization.service';

const COMPLAINT_PERMISSIONS = [
  { id: 'create-id', name: 'complaints:create' },
  { id: 'view-own-id', name: 'complaints:view-own' },
  { id: 'view-id', name: 'complaints:view' },
  { id: 'manage-id', name: 'complaints:manage' },
  { id: 'respond-id', name: 'complaints:respond' },
  { id: 'internal-note-id', name: 'complaints:internal-note' },
];

describe('UserService counselor complaint permission provisioning', () => {
  const tx = {
    permissions: { findMany: jest.fn() },
    userPermissions: { createMany: jest.fn(), deleteMany: jest.fn() },
    roles: { findUnique: jest.fn() },
    users: { findUnique: jest.fn() },
  };
  const prisma = {
    permissions: { findMany: jest.fn() },
    roles: { findUnique: jest.fn() },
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
  const logger = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn() };
  const counters = { incrementCounters: jest.fn() };

  let service: UserService;
  const adminActor = {
    sub: 'admin-id',
    schoolId: 'school-id',
    roles: ['Superadmin'],
    personas: [],
    activePersona: '',
    permissions: ['MANAGE_USERS'],
    tokenVersion: 0,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    validation.validateCreate.mockResolvedValue({ normalizedEmail: 'user@test.local' });
    tx.permissions.findMany.mockImplementation((args: { where?: { name?: { in?: string[] } } }) => {
      const names = args.where?.name?.in ?? [];
      if (!names.some((name) => name.startsWith('complaints:'))) return [];
      return COMPLAINT_PERMISSIONS;
    });
    tx.roles.findUnique.mockResolvedValue({ name: 'Counselor' });
    validation.validateExists.mockResolvedValue({
      id: 'user-id',
      schoolId: 'school-id',
      status: 'Active',
      isDeleted: false,
      roles: { name: 'Counselor' },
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

  it('provisions all complaint permissions as role defaults for a new Counselor', async () => {
    await service.create({
      fullName: 'Counselor',
      email: 'user@test.local',
      password: 'StrongPassword123!',
      roleId: 'counselor-role',
      schoolId: 'school-id',
    });

    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: COMPLAINT_PERMISSIONS.map((permission) => ({
        userId: 'user-id',
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
    });
  });

  it('does not provision complaint handling permissions for a Teacher', async () => {
    tx.roles.findUnique.mockResolvedValue({ name: 'Teacher' });

    await service.create({
      fullName: 'Teacher',
      email: 'user@test.local',
      password: 'StrongPassword123!',
      roleId: 'teacher-role',
      schoolId: 'school-id',
    });

    expect(tx.userPermissions.createMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ permissionId: 'manage-id' }),
        ]),
      }),
    );
  });

  it('removes complaint role defaults when a Counselor changes to another role', async () => {
    repository.assignRole.mockResolvedValue({ id: 'user-id', schoolId: 'school-id' });
    tx.roles.findUnique.mockResolvedValue({ name: 'Teacher' });

    await service.assignRole('user-id', 'teacher-role', 'admin-id', adminActor);

    expect(tx.userPermissions.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-id',
        permissionId: { in: COMPLAINT_PERMISSIONS.map((permission) => permission.id) },
        isRoleDefault: true,
      },
    });
    expect(tx.userPermissions.createMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ permissionId: 'manage-id', isRoleDefault: true }),
        ]),
      }),
    );
  });

  it('grants complaint role defaults when a user becomes Counselor', async () => {
    repository.assignRole.mockResolvedValue({ id: 'user-id', schoolId: 'school-id' });
    validation.validateRoleExists.mockResolvedValue({ name: 'Counselor' });
    tx.roles.findUnique.mockResolvedValue({ name: 'Counselor' });

    await service.assignRole('user-id', 'counselor-role', 'admin-id', adminActor);

    expect(tx.userPermissions.createMany).toHaveBeenCalledWith({
      data: COMPLAINT_PERMISSIONS.map((permission) => ({
        userId: 'user-id',
        permissionId: permission.id,
        granted: true,
        isRoleDefault: true,
      })),
    });
  });
});
