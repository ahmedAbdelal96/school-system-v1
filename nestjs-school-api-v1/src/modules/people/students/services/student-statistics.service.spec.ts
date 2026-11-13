import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { StudentStatisticsService } from './student-statistics.service';

describe('StudentStatisticsService', () => {
  const prismaMock = {
    grades: {
      aggregate: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    $queryRawUnsafe: jest.fn(),
  } as any;

  const repositoryMock = {} as any;
  const validationServiceMock = {
    validateExists: jest.fn(),
  } as any;

  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  } as any;

  const cacheManagerMock = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  } as any;

  const createService = () =>
    new StudentStatisticsService(
      prismaMock,
      repositoryMock,
      validationServiceMock,
      loggerMock,
      cacheManagerMock,
    );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('converts academic rank BigInt values into JSON-safe numbers', async () => {
    const service = createService();

    prismaMock.grades.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _avg: { score: 82, gpaValue: 3.4 },
      _max: { score: 95 },
      _min: { score: 70 },
    });
    prismaMock.$queryRawUnsafe.mockResolvedValue([{ rank: BigInt(2) }]);
    prismaMock.students.count.mockResolvedValue(12);

    const result = await (service as any).computeStudentAcademicStats(
      'student-1',
      'school-1',
      'grade-1',
    );

    expect(result.rank).toBe(2);
    expect(typeof result.rank).toBe('number');
    expect(result.totalStudentsInGrade).toBe(12);
  });
});
