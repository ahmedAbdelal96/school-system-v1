import { ForbiddenException, ConflictException } from '@nestjs/common';
import { AcademicTermsService } from './academic-terms.service';

describe('AcademicTermsService lifecycle protection', () => {
  const repository = {
    findById: jest.fn(),
    findAllByYear: jest.fn(),
    findCurrentByYear: jest.fn(),
    findActiveByYear: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  } as any;
  const prisma = {
    academicYears: { findFirst: jest.fn() },
    timetables: { count: jest.fn() },
    feeInvoices: { count: jest.fn() },
    $transaction: jest.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
  } as any;
  const counters = { incrementCounters: jest.fn() } as any;
  const service = new AcademicTermsService(repository, prisma, counters);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      callback(prisma),
    );
    repository.findAllByYear.mockResolvedValue([]);
    prisma.timetables.count.mockResolvedValue(0);
    prisma.feeInvoices.count.mockResolvedValue(0);
    prisma.academicYears.findFirst.mockResolvedValue({
      id: 'year-1',
      schoolId: 'school-1',
      status: 'active',
      deletedAt: null,
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-06-30'),
    });
  });

  it('rejects a cross-school update before touching dependent records', async () => {
    repository.findById.mockResolvedValue({
      id: 'term-1',
      schoolId: 'school-1',
      academicYearId: 'year-1',
      status: 'active',
      isDeleted: false,
      startDate: new Date('2024-09-01'),
      endDate: new Date('2024-12-15'),
    });

    await expect(service.update('term-1', {}, 'school-2')).rejects.toThrow(ForbiddenException);
    expect(prisma.timetables.count).not.toHaveBeenCalled();
  });

  it('protects term dates when timetable or finance records depend on the term', async () => {
    repository.findById.mockResolvedValue({
      id: 'term-1',
      schoolId: 'school-1',
      academicYearId: 'year-1',
      status: 'active',
      isDeleted: false,
      startDate: new Date('2024-09-01'),
      endDate: new Date('2024-12-15'),
    });
    prisma.timetables.count.mockResolvedValue(1);

    await expect(service.update('term-1', { startDate: '2024-09-15' }, 'school-1')).rejects.toThrow(
      ConflictException,
    );
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects an active term under a draft academic year', async () => {
    prisma.academicYears.findFirst.mockResolvedValue({
      id: 'year-1',
      schoolId: 'school-1',
      status: 'draft',
      deletedAt: null,
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-06-30'),
    });

    await expect(
      service.create(
        {
          schoolId: 'school-1',
          academicYearId: 'year-1',
          name: 'Term 1',
          startDate: '2024-09-01',
          endDate: '2024-12-15',
          status: 'active',
        },
        'school-1',
      ),
    ).rejects.toThrow(ConflictException);
  });
});
