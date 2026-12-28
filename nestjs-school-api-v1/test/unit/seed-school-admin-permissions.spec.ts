import { seedSchoolAdminCorePermissions } from '../../prisma/seed/egypt/core.seed';

describe('synthetic school admin permissions', () => {
  it('adds role defaults without modifying explicit user decisions', async () => {
    const prisma = {
      users: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
      permissions: { findMany: jest.fn().mockResolvedValue([{ id: 'p1' }, { id: 'p2' }]) },
      userPermissions: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    expect(await seedSchoolAdminCorePermissions(prisma as any)).toBe(2);
    expect(prisma.users.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { roles: { name: 'Admin' }, isDeleted: false } }));
    expect(prisma.userPermissions.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'admin-1', permissionId: 'p1', granted: true, isRoleDefault: true },
        { userId: 'admin-1', permissionId: 'p2', granted: true, isRoleDefault: true },
      ],
      skipDuplicates: true,
    });
  });
});
