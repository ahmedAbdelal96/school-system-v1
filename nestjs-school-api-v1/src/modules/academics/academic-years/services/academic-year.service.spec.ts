import { ConflictException } from '@nestjs/common';
import { AcademicYearService } from './academic-year.service';

describe('AcademicYearService dependency protection', () => {
  const repository = { softDelete: jest.fn() } as any;
  const validation = {
    validateExists: jest.fn(),
    validateCreate: jest.fn(),
    validateUpdate: jest.fn(),
    validateOnlyActiveYear: jest.fn(),
    validateNoOverlap: jest.fn(),
  } as any;
  const tx = {
    grades: { count: jest.fn() },
    studentAcademicYears: { count: jest.fn() },
    studentSubjects: { count: jest.fn() },
    timetables: { count: jest.fn() },
    exams: { count: jest.fn() },
    academicCalendar: { count: jest.fn() },
    academicTerms: { count: jest.fn() },
  } as any;
  const prisma = {
    $transaction: jest.fn(async (callback: (client: unknown) => unknown) => callback(tx)),
  } as any;
  const logger = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as any;
  const counters = { incrementCounters: jest.fn() } as any;
  const service = new AcademicYearService(repository, validation, logger, prisma, {}, counters);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (client: unknown) => unknown) =>
      callback(tx),
    );
    validation.validateExists.mockResolvedValue({
      id: 'year-1',
      schoolId: 'school-1',
      status: 'active',
      deletedAt: null,
    });
    for (const model of Object.values(tx)) model.count.mockResolvedValue(0);
  });

  it('rejects deleting an academic year with dependent records', async () => {
    tx.grades.count.mockResolvedValue(1);

    await expect(service.remove('year-1', 'user-1')).rejects.toThrow(ConflictException);
    expect(repository.softDelete).not.toHaveBeenCalled();
  });
});
