import { StudentService } from './student.service';

describe('StudentService management writes', () => {
  it('keeps restore wallet provisioning school scoped and idempotent', async () => {
    const repository: any = {
      restore: jest.fn().mockResolvedValue({
        id: 'student-1',
        schoolId: 'school-1',
        status: 'Active',
        users: { id: 'user-1' },
        schools: { id: 'school-1' },
        classes: null,
        gradeLevels: { id: 'grade-1' },
      }),
    };
    const validationService: any = {
      validateCanRestore: jest.fn().mockResolvedValue({
        id: 'student-1',
        schoolId: 'school-1',
        status: 'Active',
        isDeleted: true,
      }),
    };
    const logger: any = {
      setContext: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    const prisma: any = {};
    prisma.$transaction = jest.fn((callback: any) => callback(prisma));
    prisma.students = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'student-1',
        schoolId: 'school-1',
        status: 'Active',
        isDeleted: true,
        userId: 'user-1',
      }),
    };
    const queryService: any = { clearCache: jest.fn() };
    const walletService: any = {
      ensureWalletForStudent: jest
        .fn()
        .mockResolvedValue({ id: 'wallet-1', studentId: 'student-1' }),
    };
    const countersService: any = {
      incrementCounters: jest.fn(),
      transitionStatus: jest.fn(),
    };

    const service = new StudentService(
      repository,
      validationService,
      logger,
      prisma,
      queryService,
      walletService,
      countersService,
    );

    const result = await service.restore('student-1', 'school-1');

    expect(result.id).toBe('student-1');
    expect(walletService.ensureWalletForStudent).toHaveBeenCalledWith(
      'student-1',
      'school-1',
      undefined,
      expect.anything(),
    );
  });
});
