import { PrismaClient } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';

/**
 * Two-school tenant isolation proof.
 *
 * Runs only when explicitly enabled against a local test database:
 *   RUN_TENANT_ISOLATION_TEST=true DATABASE_URL=postgresql://...localhost.../something_test
 *
 * Setup/teardown use a raw PrismaClient (no tenant context). Assertions run
 * through PrismaService + TenantContextService, i.e. the exact enforcement
 * layer production requests use, including inside $transaction callbacks.
 */
const run = process.env.RUN_TENANT_ISOLATION_TEST === 'true' ? describe : describe.skip;

run('Tenant isolation between two schools', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);

  let schoolA: string;
  let schoolB: string;
  let studentA: string;
  let studentB: string;
  let userA: string;
  let userB: string;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Tenant isolation test requires a local test database');
    }

    const suffix = Date.now().toString(36);
    const a = await raw.schools.create({
      data: { name: `Isolation A ${suffix}`, currency: 'EGP' },
    });
    const b = await raw.schools.create({
      data: { name: `Isolation B ${suffix}`, currency: 'EGP' },
    });
    schoolA = a.id;
    schoolB = b.id;

    const ua = await raw.users.create({
      data: { schoolId: schoolA, fullName: 'Student A', email: `iso-a-${suffix}@test.local`, passwordHash: 'test-only-not-a-real-hash' },
    });
    const ub = await raw.users.create({
      data: { schoolId: schoolB, fullName: 'Student B', email: `iso-b-${suffix}@test.local`, passwordHash: 'test-only-not-a-real-hash' },
    });
    userA = ua.id;
    userB = ub.id;

    const sa = await raw.students.create({ data: { schoolId: schoolA, userId: userA } });
    const sb = await raw.students.create({ data: { schoolId: schoolB, userId: userB } });
    studentA = sa.id;
    studentB = sb.id;
  });

  afterAll(async () => {
    await raw.students.deleteMany({ where: { id: { in: [studentA, studentB] } } });
    await raw.users.deleteMany({ where: { id: { in: [userA, userB] } } });
    await raw.schools.deleteMany({ where: { id: { in: [schoolA, schoolB] } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('lists only the current school students and users', async () => {
    await tenantContext.run(schoolA, async () => {
      const students = await prisma.students.findMany({
        where: { id: { in: [studentA, studentB] } },
      });
      expect(students.map((s) => s.id)).toEqual([studentA]);

      const users = await prisma.users.findMany({
        where: { id: { in: [userA, userB] } },
      });
      expect(users.map((u) => u.id)).toEqual([userA]);
    });
  });

  it('returns null (no leak) for another school record by id', async () => {
    await tenantContext.run(schoolA, async () => {
      await expect(prisma.students.findUnique({ where: { id: studentB } })).resolves.toBeNull();
      await expect(prisma.users.findUnique({ where: { id: userB } })).resolves.toBeNull();
    });
  });

  it('refuses update and delete of another school record', async () => {
    await tenantContext.run(schoolA, async () => {
      await expect(
        prisma.students.update({
          where: { id: studentB },
          data: { admissionStatus: 'hacked' },
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      await expect(prisma.students.delete({ where: { id: studentB } })).rejects.toBeInstanceOf(
        NotFoundException,
      );

      const updated = await prisma.students.updateMany({
        where: { id: studentB },
        data: { admissionStatus: 'hacked' },
      });
      expect(updated.count).toBe(0);

      const deleted = await prisma.students.deleteMany({
        where: { id: studentB },
      });
      expect(deleted.count).toBe(0);
    });

    const stillThere = await raw.students.findUnique({ where: { id: studentB } });
    expect(stillThere?.admissionStatus).not.toBe('hacked');
  });

  it('refuses creating a record stamped with another school', async () => {
    await tenantContext.run(schoolA, async () => {
      await expect(
        prisma.students.create({
          data: { schoolId: schoolB, userId: userA },
        }),
      ).rejects.toThrow('School scope mismatch');
    });
  });

  it('enforces isolation inside $transaction callbacks too', async () => {
    await tenantContext.run(schoolA, async () => {
      const inside = await prisma.$transaction(async (tx) => {
        const students = await tx.students.findMany({
          where: { id: { in: [studentA, studentB] } },
        });
        return students.map((s) => s.id);
      });
      expect(inside).toEqual([studentA]);

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.students.update({
            where: { id: studentB },
            data: { admissionStatus: 'hacked-in-tx' },
          });
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
