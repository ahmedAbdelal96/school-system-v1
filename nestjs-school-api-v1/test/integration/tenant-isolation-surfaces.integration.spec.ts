import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';

/**
 * Extended tenant-isolation surfaces proof (two schools, real local DB).
 *
 * Covers sensitive models beyond Students/Users (fees, payments, attendance,
 * grades, messages, uploads, notifications), upsert, createMany, count,
 * nested connect/create, include of cross-school relations, and the
 * no-school-context behavior.
 *
 * The previously-known gaps (upsert takeover, nested writes, include,
 * fail-open without context, lazy PrismaPromise escaping its context)
 * are fixed in the central enforcement layer and asserted here as
 * ordinary passing tests.
 *
 * Run:
 *   RUN_TENANT_ISOLATION_TEST=true DATABASE_URL=postgresql://...localhost.../x_test \
 *     npx jest --config=jest.config.ts \
 *     --testPathPatterns='test/integration/tenant-isolation-surfaces.integration.spec.ts$' --runInBand
 */
const run = process.env.RUN_TENANT_ISOLATION_TEST === 'true' ? describe : describe.skip;

run('Tenant isolation surfaces between two schools', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);

  const ids: Record<string, string> = {};
  const cleanup: Array<() => Promise<unknown>> = [];

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Tenant isolation test requires a local test database');
    }

    const suffix = Date.now().toString(36);
    for (const side of ['A', 'B'] as const) {
      const school = await raw.schools.create({
        data: { name: `IsoSurfaces ${side} ${suffix}`, currency: 'EGP' },
      });
      ids[`school${side}`] = school.id;

      const user = await raw.users.create({
        data: {
          schoolId: school.id,
          fullName: `User ${side}`,
          email: `iso-surfaces-${side.toLowerCase()}-${suffix}@test.local`,
          passwordHash: 'test-only-not-a-real-hash',
          backupCodes: [],
        },
      });
      ids[`user${side}`] = user.id;

      const student = await raw.students.create({
        data: { schoolId: school.id, userId: user.id },
      });
      ids[`student${side}`] = student.id;

      const gradeLevel = await raw.gradeLevels.create({
        data: { schoolId: school.id, name: `Grade ${side}`, code: `G-${side}-${suffix}` },
      });
      const cls = await raw.classes.create({
        data: { schoolId: school.id, name: `Class ${side} ${suffix}`, gradeLevelId: gradeLevel.id },
      });
      ids[`class${side}`] = cls.id;

      const invoice = await raw.feeInvoices.create({
        data: {
          schoolId: school.id,
          studentId: student.id,
          invoiceNumber: `INV-${side}-${suffix}`,
          title: `Fees ${side}`,
          totalAmount: '1000',
          balanceAmount: '1000',
          issueDate: new Date(),
          dueDate: new Date(),
        },
      });
      ids[`invoice${side}`] = invoice.id;

      const payment = await raw.feePayments.create({
        data: {
          schoolId: school.id,
          invoiceId: invoice.id,
          studentId: student.id,
          paymentDate: new Date(),
          receiptNumber: `RCPT-${side}-${suffix}`,
          amount: '100',
          method: 'Cash',
          idempotencyKey: `idem-${side}-${suffix}`,
        },
      });
      ids[`payment${side}`] = payment.id;

      const attendance = await raw.attendance.create({
        data: {
          sessionId: randomUUID(),
          schoolId: school.id,
          studentId: student.id,
          eventType: 'CheckIn',
        },
      });
      ids[`attendance${side}`] = attendance.id;

      const grade = await raw.grades.create({
        data: {
          schoolId: school.id,
          studentId: student.id,
          score: '90',
          examType: `iso-${suffix}`,
        },
      });
      ids[`grade${side}`] = grade.id;

      const message = await raw.messages.create({
        data: {
          schoolId: school.id,
          senderId: user.id,
          receiverId: user.id,
          subject: `Secret ${side}`,
          content: `Content ${side}`,
        },
      });
      ids[`message${side}`] = message.id;

      const upload = await raw.uploads.create({
        data: {
          schoolId: school.id,
          fileName: `file-${side}-${suffix}.pdf`,
          originalName: `file-${side}.pdf`,
          mimeType: 'application/pdf',
          size: 123,
          extension: 'pdf',
          path: `/tmp/iso-${side}-${suffix}.pdf`,
          url: `/uploads/iso-${side}-${suffix}.pdf`,
          uploadedBy: user.id,
        },
      });
      ids[`upload${side}`] = upload.id;

      const notification = await raw.userNotifications.create({
        data: {
          schoolId: school.id,
          userId: user.id,
          type: 'Payment',
          title: `Notice ${side}`,
          body: `Body ${side}`,
        },
      });
      ids[`notification${side}`] = notification.id;
    }
  });

  afterAll(async () => {
    for (const fn of cleanup.reverse()) {
      await fn().catch(() => undefined);
    }
    const schoolIds = [ids.schoolA, ids.schoolB];
    await raw.feePayments.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.feeInstallments.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.feeInvoices.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.attendance.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.grades.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.messages.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.uploads.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.userNotifications.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.students.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.classes.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.gradeLevels.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.users.deleteMany({ where: { schoolId: { in: schoolIds } } });
    await raw.schools.deleteMany({ where: { id: { in: schoolIds } } });
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  const sensitiveModels = [
    ['feeInvoices', 'invoice'],
    ['feePayments', 'payment'],
    ['attendance', 'attendance'],
    ['grades', 'grade'],
    ['messages', 'message'],
    ['uploads', 'upload'],
    ['userNotifications', 'notification'],
  ] as const;

  it.each(sensitiveModels)(
    'scopes %s list/read/count/update/delete to the current school',
    async (delegate, key) => {
      await tenantContext.run(ids.schoolA, async () => {
        const model = (prisma as any)[delegate];
        const rows = await model.findMany({
          where: { id: { in: [ids[`${key}A`], ids[`${key}B`]] } },
        });
        expect(rows.map((r: any) => r.id)).toEqual([ids[`${key}A`]]);

        await expect(model.findUnique({ where: { id: ids[`${key}B`] } })).resolves.toBeNull();

        const count = await model.count({
          where: { id: { in: [ids[`${key}A`], ids[`${key}B`]] } },
        });
        expect(count).toBe(1);

        const deleted = await model.deleteMany({ where: { id: ids[`${key}B`] } });
        expect(deleted.count).toBe(0);
      });

      const stillThere = await (raw as any)[delegate].findUnique({
        where: { id: ids[`${key}B`] },
      });
      expect(stillThere).not.toBeNull();
    },
  );

  it('upsert touching another school record should be refused', async () => {
    await tenantContext.run(ids.schoolA, async () => {
      await expect(
        prisma.feeInvoices.upsert({
          where: { id: ids.invoiceB },
          update: { title: 'hacked' },
          create: {
            schoolId: ids.schoolA,
            studentId: ids.studentA,
            invoiceNumber: `INV-UPSERT-${Date.now()}`,
            title: 'x',
            totalAmount: '1',
            balanceAmount: '1',
            issueDate: new Date(),
            dueDate: new Date(),
          },
        }),
      ).rejects.toThrow();
    });
    const invoiceB = await raw.feeInvoices.findUnique({ where: { id: ids.invoiceB } });
    // Restore whatever the gap did so later tests stay deterministic.
    await raw.feeInvoices.update({
      where: { id: ids.invoiceB },
      data: { schoolId: ids.schoolB, title: 'Fees B' },
    });
    expect(invoiceB?.title).not.toBe('hacked');
    expect(invoiceB?.schoolId).toBe(ids.schoolB);
  });

  it('refuses createMany stamped with another school', async () => {
    await tenantContext.run(ids.schoolA, async () => {
      await expect(
        prisma.messages.createMany({
          data: [
            {
              schoolId: ids.schoolB,
              subject: 'cross',
              content: 'cross',
            },
          ],
        }),
      ).rejects.toThrow('School scope mismatch');
    });
  });

  it('stamps created records with the current school when schoolId is omitted', async () => {
    const created = await tenantContext.run(ids.schoolA, async () =>
      prisma.messages.create({ data: { subject: 'own', content: 'own' } as any }),
    );
    cleanup.push(() => raw.messages.delete({ where: { id: created.id } }));
    expect(created.schoolId).toBe(ids.schoolA);
  });

  // ---- Former known gaps, now enforced ----

  it('nested connect to another school installment should be refused', async () => {
    const installmentB = await raw.feeInstallments.create({
      data: {
        schoolId: ids.schoolB,
        invoiceId: ids.invoiceB,
        sequenceNo: 99,
        amount: '10',
        balance: '10',
        dueDate: new Date(),
      },
    });
    try {
      await tenantContext.run(ids.schoolA, async () => {
        await expect(
          prisma.feeInvoices.create({
            data: {
              studentId: ids.studentA,
              invoiceNumber: `INV-CONNECT-${Date.now()}`,
              title: 'connect',
              totalAmount: '10',
              balanceAmount: '10',
              issueDate: new Date(),
              dueDate: new Date(),
              installments: { connect: { id: installmentB.id } },
            } as any,
          }),
        ).rejects.toThrow();
      });
    } finally {
      const after = await raw.feeInstallments.findUnique({
        where: { id: installmentB.id },
      });
      if (after && after.invoiceId !== ids.invoiceB) {
        await raw.feeInvoices.delete({ where: { id: after.invoiceId } }).catch(() => undefined);
      }
      await raw.feeInstallments.delete({ where: { id: installmentB.id } }).catch(() => undefined);
    }
  });

  it('nested create stamped with another school should be refused', async () => {
    await tenantContext.run(ids.schoolA, async () => {
      await expect(
        prisma.feeInvoices.create({
          data: {
            studentId: ids.studentA,
            invoiceNumber: `INV-NESTED-${Date.now()}`,
            title: 'nested',
            totalAmount: '500',
            balanceAmount: '500',
            issueDate: new Date(),
            dueDate: new Date(),
            installments: {
              create: [
                {
                  schoolId: ids.schoolB,
                  sequenceNo: 1,
                  amount: '500',
                  balance: '500',
                  dueDate: new Date(),
                },
              ],
            },
          } as any,
        }),
      ).rejects.toThrow();
    });
    const leaked = await raw.feeInstallments.findMany({
      where: { schoolId: ids.schoolB, sequenceNo: 1, amount: '500' },
    });
    for (const row of leaked) {
      await raw.feeInstallments.delete({ where: { id: row.id } });
      await raw.feeInvoices.delete({ where: { id: row.invoiceId } }).catch(() => undefined);
    }
  });

  it('include should not surface another school relation', async () => {
    // Simulate a pre-existing cross-link (created outside enforcement).
    await raw.students.update({
      where: { id: ids.studentA },
      data: { classId: ids.classB },
    });
    try {
      await tenantContext.run(ids.schoolA, async () => {
        const student = await prisma.students.findUnique({
          where: { id: ids.studentA },
          include: { classes: true },
        });
        expect(student?.classes ?? null).toBeNull();
      });
    } finally {
      await raw.students.update({
        where: { id: ids.studentA },
        data: { classId: null },
      });
    }
  });

  it('query without school context is refused (fail-closed)', async () => {
    // No tenantContext.run at all: fail-closed refusal, not fail-open.
    await expect(
      prisma.students.findMany({
        where: { id: { in: [ids.studentA, ids.studentB] } },
      }),
    ).rejects.toThrow('School context is required');
  });

  it('un-awaited PrismaPromise returned out of context scope should stay scoped', async () => {
    const pending = tenantContext.run(ids.schoolA, () =>
      prisma.students.findMany({
        where: { id: { in: [ids.studentA, ids.studentB] } },
      }),
    );
    const rows = await pending;
    expect(rows.map((r) => r.id)).toEqual([ids.studentA]);
  });
  it('refuses a scalar foreign key pointing at another school record', async () => {
    await tenantContext.run(ids.schoolA, async () => {
      await expect(
        prisma.feeInvoices.create({
          data: {
            studentId: ids.studentB,
            invoiceNumber: `INV-FK-${Date.now()}`,
            title: 'fk',
            totalAmount: '10',
            balanceAmount: '10',
            issueDate: new Date(),
            dueDate: new Date(),
          } as any,
        }),
      ).rejects.toThrow();
    });
  });

  it('allows nested create inside the same school and stamps children', async () => {
    const created = await tenantContext.run(ids.schoolA, async () =>
      prisma.feeInvoices.create({
        data: {
          studentId: ids.studentA,
          invoiceNumber: `INV-NESTED-OK-${Date.now()}`,
          title: 'nested ok',
          totalAmount: '500',
          balanceAmount: '500',
          issueDate: new Date(),
          dueDate: new Date(),
          installments: {
            create: [{ sequenceNo: 1, amount: '500', balance: '500', dueDate: new Date() }],
          },
        } as any,
        include: { installments: true },
      }),
    );
    cleanup.push(async () => {
      await raw.feeInstallments.deleteMany({ where: { invoiceId: created.id } });
      await raw.feeInvoices.delete({ where: { id: created.id } });
    });
    expect(created.schoolId).toBe(ids.schoolA);
    expect(created.installments).toHaveLength(1);
    expect(created.installments[0].schoolId).toBe(ids.schoolA);
  });

  it('allows creating a record with a relation connect inside the same school (checked input)', async () => {
    const extraUser = await raw.users.create({
      data: {
        schoolId: ids.schoolA,
        fullName: 'Extra A',
        email: `iso-extra-${Date.now()}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
        backupCodes: [],
      },
    });
    const created = await tenantContext.run(ids.schoolA, async () =>
      prisma.students.create({
        data: {
          users: { connect: { id: extraUser.id } },
          classes: { connect: { id: ids.classA } },
        } as any,
      }),
    );
    cleanup.push(async () => {
      await raw.students.delete({ where: { id: created.id } });
      await raw.users.delete({ where: { id: extraUser.id } });
    });
    expect(created.schoolId).toBe(ids.schoolA);
    expect(created.classId).toBe(ids.classA);
  });

  it('refuses connecting a relation to another school record (checked input)', async () => {
    await tenantContext.run(ids.schoolA, async () => {
      await expect(
        prisma.students.create({
          data: {
            classes: { connect: { id: ids.classB } },
          } as any,
        }),
      ).rejects.toThrow();
    });
  });

  it('scopes to-many include and relation filters in where', async () => {
    // Pre-existing cross-link: B installment attached to A invoice.
    const cross = await raw.feeInstallments.create({
      data: {
        schoolId: ids.schoolB,
        invoiceId: ids.invoiceA,
        sequenceNo: 77,
        amount: '10',
        balance: '10',
        dueDate: new Date(),
      },
    });
    cleanup.push(() =>
      raw.feeInstallments.delete({ where: { id: cross.id } }).catch(() => undefined),
    );
    await tenantContext.run(ids.schoolA, async () => {
      const invoice = await prisma.feeInvoices.findUnique({
        where: { id: ids.invoiceA },
        include: { installments: true },
      });
      expect(invoice?.installments.map((i: any) => i.id)).not.toContain(cross.id);

      const probed = await prisma.feeInvoices.findMany({
        where: { installments: { some: { id: cross.id } } },
      });
      expect(probed).toHaveLength(0);
    });
  });

  it('explicit system bypass still works and stays distinguishable', async () => {
    const rows = await tenantContext.runAsSystem(
      async () =>
        await prisma.students.findMany({
          where: { id: { in: [ids.studentA, ids.studentB] } },
        }),
      'isolation test explicit bypass',
    );
    expect(rows).toHaveLength(2);
    expect(tenantContext.hasContext()).toBe(false);
  });
});
