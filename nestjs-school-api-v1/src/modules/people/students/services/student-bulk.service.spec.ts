import { BadRequestException } from '@nestjs/common';
import { StudentBulkService } from './student-bulk.service';

describe('StudentBulkService lifecycle writes', () => {
  const makeService = (students: any[], validateTransition = jest.fn()) => {
    const tx: any = {
      students: { findMany: jest.fn().mockResolvedValue(students) },
      users: { updateMany: jest.fn().mockResolvedValue({ count: students.length }) },
    };
    const prisma: any = { $transaction: jest.fn((callback: any) => callback(tx)) };
    const repository: any = {
      bulkSoftDelete: jest.fn().mockResolvedValue(students.length),
      bulkUpdateStatus: jest.fn().mockResolvedValue({ count: students.length }),
    };
    const validation: any = {
      validateStatusTransition: validateTransition,
    };
    const query: any = { clearAllCache: jest.fn() };
    const counters: any = { incrementCounters: jest.fn() };
    const wallet: any = { ensureWalletForStudent: jest.fn() };
    const logger: any = { setContext: jest.fn(), log: jest.fn() };
    return {
      service: new StudentBulkService(
        repository,
        validation,
        logger,
        prisma,
        query,
        counters,
        wallet,
      ),
      tx,
      repository,
    };
  };

  it('revokes every selected student session atomically during bulk deletion', async () => {
    const students = [
      { id: 'student-1', userId: 'user-1', schoolId: 'school-1', status: 'Active' },
    ];
    const { service, tx } = makeService(students);

    await service.bulkDelete({ ids: ['student-1'] }, 'actor-1', 'school-1');

    expect(tx.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1' }) }),
    );
    expect(tx.users.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['user-1'] } },
      data: { tokenVersion: { increment: 1 } },
    });
  });

  it('does not partially update a batch when one status transition is invalid', async () => {
    const students = [
      {
        id: 'student-1',
        userId: 'user-1',
        schoolId: 'school-1',
        status: 'Active',
        users: { fullName: 'A' },
      },
      {
        id: 'student-2',
        userId: 'user-2',
        schoolId: 'school-1',
        status: 'Graduated',
        users: { fullName: 'B' },
      },
    ];
    const validateTransition = jest.fn((current: string) => {
      if (current === 'Graduated') throw new BadRequestException('terminal');
    });
    const { service, repository } = makeService(students, validateTransition);

    await expect(
      service.bulkUpdateStatus(
        { ids: ['student-1', 'student-2'], status: 'Inactive' as any },
        'school-1',
      ),
    ).rejects.toThrow('invalid student status transitions');
    expect(repository.bulkUpdateStatus).not.toHaveBeenCalled();
  });
});
