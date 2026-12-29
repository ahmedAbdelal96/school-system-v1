import { BadRequestException } from '@nestjs/common';
import { SchoolSetupService } from './school-setup.service';

describe('SchoolSetupService', () => {
  const school = {
    id: 'school-1',
    name: 'Example School',
    nameAr: null,
    phone: null,
    email: null,
    website: null,
    address: null,
    logo: null,
    deletedAt: null,
  };
  const settings = {
    schoolId: 'school-1',
    currency: 'EGP',
    setupStatus: 'in_progress',
    setupProgress: { completedSteps: [] },
    enableExams: true,
    workingDays: ['Sunday'],
    schoolDayStartTime: '07:30',
    schoolDayEndTime: '14:30',
  };
  const prisma = {
    schools: { findUnique: jest.fn().mockResolvedValue(school), update: jest.fn() },
    schoolSettings: { findUnique: jest.fn().mockResolvedValue(settings), upsert: jest.fn() },
    academicYears: { findMany: jest.fn().mockResolvedValue([{ id: 'year-1', status: 'active' }]) },
    academicTerms: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'term-1', academicYearId: 'year-1', status: 'active' }]),
    },
    gradeLevels: { findMany: jest.fn().mockResolvedValue([{ id: 'grade-1' }]) },
    classes: { findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]) },
    gradingScales: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'scale-1', gradingScaleItems: [{ id: 'item-1' }] }]),
    },
    $transaction: jest.fn((callback: (tx: typeof prisma) => unknown) => callback(prisma)),
  } as any;
  const academicContext = {
    getOperationalContext: jest.fn().mockResolvedValue({
      currentAcademicYear: { id: 'year-1', status: 'active' },
      currentTerm: { id: 'term-1', status: 'active' },
    }),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    academicContext.getOperationalContext.mockResolvedValue({
      currentAcademicYear: { id: 'year-1', status: 'active' },
      currentTerm: { id: 'term-1', status: 'active' },
    });
    prisma.schools.findUnique.mockResolvedValue(school);
    prisma.schoolSettings.findUnique.mockResolvedValue(settings);
    prisma.academicYears.findMany.mockResolvedValue([{ id: 'year-1', status: 'active' }]);
    prisma.academicTerms.findMany.mockResolvedValue([
      { id: 'term-1', academicYearId: 'year-1', status: 'active' },
    ]);
    prisma.gradeLevels.findMany.mockResolvedValue([{ id: 'grade-1' }]);
    prisma.classes.findMany.mockResolvedValue([{ id: 'class-1' }]);
    prisma.gradingScales.findMany.mockResolvedValue([
      { id: 'scale-1', gradingScaleItems: [{ id: 'item-1' }] },
    ]);
    prisma.$transaction.mockImplementation((callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    );
  });

  it('resolves readiness from existing school records', async () => {
    const result = await new SchoolSetupService(prisma, undefined, academicContext).get('school-1');

    expect(result.ready).toBe(true);
    expect(result.currentAcademicYear?.id).toBe('year-1');
    expect(result.currentTerm?.id).toBe('term-1');
  });

  it('does not report an expired active year as the current operational year', async () => {
    academicContext.getOperationalContext.mockResolvedValueOnce({
      currentAcademicYear: null,
      currentTerm: null,
    });
    prisma.academicYears.findMany.mockResolvedValueOnce([
      {
        id: 'year-expired',
        status: 'active',
        startDate: new Date('2025-09-01'),
        endDate: new Date('2026-08-31'),
      },
    ]);
    prisma.academicTerms.findMany.mockResolvedValueOnce([
      {
        id: 'term-old',
        academicYearId: 'year-expired',
        status: 'active',
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-08-31'),
      },
    ]);

    const result = await new SchoolSetupService(prisma, undefined, academicContext).get('school-1');

    expect(result.currentAcademicYear).toBeNull();
    expect(result.currentTerm).toBeNull();
    expect(result.operationalReadiness.status).toBe('expired_active_year');
    expect(result.status).toBe('in_progress');
  });

  it('saves a step idempotently through one settings upsert', async () => {
    const service = new SchoolSetupService(prisma, undefined, academicContext);
    await service.save('school-1', {
      step: 'modules',
      data: { enableExams: false, ignored: 'field' },
    });

    expect(prisma.schoolSettings.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.schoolSettings.upsert.mock.calls[0][0].update.enableExams).toBe(false);
    expect(prisma.schoolSettings.upsert.mock.calls[0][0].update.ignored).toBeUndefined();
  });

  it('does not complete when a required check is missing', async () => {
    prisma.gradeLevels.findMany.mockResolvedValueOnce([]);
    await expect(
      new SchoolSetupService(prisma, undefined, academicContext).complete('school-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a currency change after an invoice activates finance', async () => {
    prisma.feeInvoices = { count: jest.fn().mockResolvedValue(1) };

    await expect(
      new SchoolSetupService(prisma, undefined, academicContext).save('school-1', {
        step: 'calendar',
        data: { currency: 'AED' },
      }),
    ).rejects.toThrow('cannot be changed after financial activation');
  });
});
