import { ForbiddenException } from '@nestjs/common';
import { NotificationService } from './notification.service';

describe('notification recipient school scope', () => {
  it('rejects a recipient from another school before writing anything', async () => {
    const prisma = { $transaction: jest.fn() };
    const validation = { validateUserExists: jest.fn().mockResolvedValue({ schoolId: 'school-b' }) };
    const logger = { setContext: jest.fn(), log: jest.fn() };
    const service = new NotificationService(prisma as any, {} as any, validation as any, logger as any, {} as any);

    await expect(service.create({ userId: 'recipient' } as any, { schoolId: 'school-a' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
