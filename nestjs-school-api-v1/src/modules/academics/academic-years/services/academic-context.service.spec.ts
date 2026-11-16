import { AcademicContextService } from './academic-context.service';

describe('AcademicContextService', () => {
  const prisma = {
    schoolSettings: { findUnique: jest.fn() },
    academicYears: { findFirst: jest.fn() },
    academicTerms: { findFirst: jest.fn() },
  } as any;
  const cache = { get: jest.fn(), set: jest.fn(), del: jest.fn() } as any;
  let service: AcademicContextService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AcademicContextService(prisma, cache);
    prisma.schoolSettings.findUnique.mockResolvedValue({ timezone: 'Africa/Cairo' });
    cache.get.mockResolvedValue(undefined);
    cache.set.mockResolvedValue(undefined);
  });

  it('resolves only the date-effective active year and term for the same school', async () => {
    const year = {
      id: 'year-current',
      schoolId: 'school-1',
      status: 'active',
      startDate: new Date('2026-09-01T00:00:00.000Z'),
      endDate: new Date('2027-08-31T00:00:00.000Z'),
    };
    const term = {
      id: 'term-current',
      schoolId: 'school-1',
      academicYearId: 'year-current',
      status: 'active',
      startDate: new Date('2026-09-01T00:00:00.000Z'),
      endDate: new Date('2026-12-20T00:00:00.000Z'),
    };
    prisma.academicYears.findFirst.mockResolvedValue(year);
    prisma.academicTerms.findFirst.mockResolvedValue(term);

    const result = await service.getOperationalContext(
      'school-1',
      new Date('2026-11-16T10:00:00.000Z'),
    );

    expect(result.currentAcademicYear).toEqual(year);
    expect(result.currentTerm).toEqual(term);
    expect(prisma.academicYears.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ schoolId: 'school-1', status: 'active', deletedAt: null }),
    );
    expect(prisma.academicTerms.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        schoolId: 'school-1',
        academicYearId: 'year-current',
        status: 'active',
        isDeleted: false,
      }),
    );
  });

  it('does not cache a missing context beyond the next candidate boundary', async () => {
    prisma.academicYears.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'year-future',
      startDate: new Date('2026-12-01T00:00:00.000Z'),
    });

    const result = await service.getOperationalContext(
      'school-1',
      new Date('2026-11-16T10:00:00.000Z'),
    );

    expect(result.currentAcademicYear).toBeNull();
    expect(result.currentTerm).toBeNull();
    expect(cache.set).toHaveBeenCalledWith(
      expect.stringContaining('academic-context:school-1'),
      expect.objectContaining({ currentAcademicYear: null, currentTerm: null }),
      expect.any(Number),
    );
    expect(cache.set.mock.calls[0][2]).toBeLessThanOrEqual(1_296_000);
  });
});
