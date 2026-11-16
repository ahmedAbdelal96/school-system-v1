import { BadRequestException, ConflictException } from '@nestjs/common';
import { StudentBulkService } from './student-bulk.service';

describe('StudentBulkService promotion policy', () => {
  const dto: any = {
    ids: ['11111111-1111-4111-8111-111111111111'],
    targetGradeLevelId: '22222222-2222-4222-8222-222222222222',
    sourceAcademicYearId: '33333333-3333-4333-8333-333333333333',
    targetAcademicYearId: '44444444-4444-4444-8444-444444444444',
    effectiveDate: '2027-09-10',
  };

  const makeService = () => {
    const sourceYear = {
      id: dto.sourceAcademicYearId,
      schoolId: 'school-1',
      status: 'closed',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
      deletedAt: null,
    };
    const targetYear = {
      id: dto.targetAcademicYearId,
      schoolId: 'school-1',
      status: 'active',
      startDate: new Date('2027-09-01'),
      endDate: new Date('2028-06-30'),
      deletedAt: null,
    };
    const student = {
      id: dto.ids[0],
      schoolId: 'school-1',
      status: 'Active',
      users: { fullName: 'Student One' },
    };
    const sourceEnrollment = {
      id: '55555555-5555-4555-8555-555555555555',
      studentId: student.id,
      schoolId: 'school-1',
      academicYearId: sourceYear.id,
      gradeLevelId: '66666666-6666-4666-8666-666666666666',
      classId: null,
      status: 'Active',
    };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      academicYears: {
        findFirst: jest.fn().mockResolvedValueOnce(sourceYear).mockResolvedValueOnce(targetYear),
      },
      gradeLevels: {
        findFirst: jest.fn().mockResolvedValue({
          id: dto.targetGradeLevelId,
          name: 'Grade 2',
          nameAr: 'الصف الثاني',
          displayOrder: 2,
        }),
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: sourceEnrollment.gradeLevelId, displayOrder: 1 }]),
      },
      classes: { findFirst: jest.fn() },
      students: { findMany: jest.fn().mockResolvedValue([student]), update: jest.fn() },
      studentAcademicYears: {
        findMany: jest.fn().mockResolvedValueOnce([sourceEnrollment]).mockResolvedValueOnce([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'target-enrollment' }),
      },
      studentPlacementHistory: { create: jest.fn().mockResolvedValue({ id: 'history-1' }) },
    };
    const prisma: any = { $transaction: jest.fn((callback) => callback(tx)) };
    const logger: any = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn() };
    const validation: any = { validateStatusTransition: jest.fn() };
    const queryService: any = { clearAllCache: jest.fn() };
    const counters: any = { incrementCounters: jest.fn() };
    const wallet: any = { ensureWalletForStudent: jest.fn() };
    return {
      service: new StudentBulkService(
        {} as never,
        validation,
        logger,
        prisma,
        queryService,
        counters,
        wallet,
      ),
      tx,
      prisma,
    };
  };

  it('fails closed when no approved progression policy exists', async () => {
    const { service, prisma } = makeService();

    await expect(service.bulkPromote(dto, 'school-1', 'actor-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires a reason for an explicit manual override', async () => {
    const { service } = makeService();

    await expect(
      service.bulkPromote({ ...dto, bypassRequirements: true }, 'school-1', 'actor-1'),
    ).rejects.toThrow('requires a reason');
  });

  it('records a manual override and does not update a future current-summary projection', async () => {
    const { service, tx } = makeService();

    const result = await service.bulkPromote(
      { ...dto, bypassRequirements: true, reason: 'Academic committee approval AC-17' },
      'school-1',
      'actor-1',
    );

    expect(result).toEqual(
      expect.objectContaining({
        promoted: 1,
        eligibilityChecked: false,
        eligibilityOutcome: 'manual_override',
        manualOverride: true,
      }),
    );
    expect(tx.studentAcademicYears.create).toHaveBeenCalled();
    expect(tx.studentPlacementHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'promote',
          reason: 'Academic committee approval AC-17',
          actorId: 'actor-1',
        }),
      }),
    );
    expect(tx.students.update).not.toHaveBeenCalled();
  });

  it('rejects repetition/backward grade movement as promotion', async () => {
    const { service } = makeService();
    const { tx } = makeService();
    tx.gradeLevels.findFirst.mockResolvedValue({
      id: dto.targetGradeLevelId,
      name: 'Grade 1',
      displayOrder: 1,
    });
    const localPrisma: any = { $transaction: jest.fn((callback: any) => callback(tx)) };
    (service as any).prisma = localPrisma;

    await expect(
      service.bulkPromote(
        { ...dto, bypassRequirements: true, reason: 'Committee decision' },
        'school-1',
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
