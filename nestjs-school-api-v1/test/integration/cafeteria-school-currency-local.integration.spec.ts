import { PrismaClient } from '@prisma/client';
import { CafeteriaService } from '../../src/modules/operations/cafeteria/cafeteria.service';

const localTest = process.env.RUN_LOCAL_FINANCE_INTEGRATION === 'true' ? describe : describe.skip;
localTest('Cafeteria currency on the existing local database', () => {
  it('uses each school setting and rejects another currency', async () => {
    const target = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') throw new Error('Expected the local development database');
    const prisma = new PrismaClient();
    const rollback = new Error('ROLLBACK_CURRENCY_FIXTURE');
    try {
      await expect(prisma.$transaction(async (tx) => {
        const school = await tx.schoolSettings.findFirstOrThrow();
        for (const currency of ['AED', 'SAR']) {
          await tx.schoolSettings.update({ where: { schoolId: school.schoolId }, data: { currency } });
          const service = new CafeteriaService(tx as any, {} as any, {} as any, {} as any);
          const item = await service.createItem(school.schoolId, { name: 'currency test', price: 5 } as any);
          expect(item.currency).toBe(currency);
          await expect(service.createItem(school.schoolId, { name: 'wrong currency', price: 5, currency: 'EGP' } as any)).rejects.toThrow("Currency must match the school's currency");
        }
        throw rollback;
      })).rejects.toBe(rollback);
    } finally { await prisma.$disconnect(); }
  });
});
