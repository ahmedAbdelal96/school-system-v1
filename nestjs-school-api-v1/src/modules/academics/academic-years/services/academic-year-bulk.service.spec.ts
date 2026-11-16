import { AcademicYearBulkService } from './academic-year-bulk.service';

describe('AcademicYearBulkService rollover', () => {
  const repository = {
    create: jest.fn(),
    findOverlappingYear: jest.fn(),
  } as any;
  const validation = {
    validateExists: jest.fn(),
    validateCreate: jest.fn(),
    validateSchoolExists: jest.fn(),
    validateDateRange: jest.fn(),
  } as any;
  const logger = { setContext: jest.fn(), log: jest.fn(), error: jest.fn() } as any;
  const prisma = {
    academicYears: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prisma),
    );
    validation.validateExists.mockResolvedValue({
      id: 'year-current',
      schoolId: 'school-1',
      name: '2025-2026',
      nameAr: '2025-2026',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
      status: 'active',
    });
    repository.create.mockResolvedValue({
      id: 'year-next',
      schoolId: 'school-1',
      name: '2026-2027',
    });
  });

  it('returns the existing draft candidate on a retry without creating another year', async () => {
    prisma.academicYears.findFirst.mockResolvedValue({
      id: 'year-next',
      schoolId: 'school-1',
      name: '2026-2027',
      startDate: new Date('2026-07-01'),
      endDate: new Date('2027-04-30'),
      status: 'draft',
      schools: { name: 'School' },
    });

    const result = await new AcademicYearBulkService(
      repository,
      validation,
      logger,
      prisma,
    ).yearRollover('year-current');

    expect(result.id).toBe('year-next');
    expect(repository.create).not.toHaveBeenCalled();
    expect(validation.validateCreate).not.toHaveBeenCalled();
  });

  it('creates a draft candidate and never auto-activates or closes the source', async () => {
    prisma.academicYears.findFirst.mockResolvedValue(null);

    const result = await new AcademicYearBulkService(
      repository,
      validation,
      logger,
      prisma,
    ).yearRollover('year-current');

    expect(result.id).toBe('year-next');
    expect(validation.validateCreate).toHaveBeenCalledWith(
      'school-1',
      new Date('2026-07-01'),
      new Date('2027-04-29'),
      'draft',
      prisma,
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'draft', name: '2026-2027' }),
      prisma,
    );
  });
});
