import { NotFoundException } from '@nestjs/common';
import { GradeStatisticsService } from './grade-statistics.service';

describe('GradeStatisticsService', () => {
  let service: GradeStatisticsService;
  let prisma: any;
  let repository: any;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest.fn(),
      },
      classes: {
        findFirst: jest.fn(),
      },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      academicYears: {
        findFirst: jest.fn(),
      },
    };

    repository = {
      getStudentStatistics: jest.fn().mockResolvedValue([]),
      getClassStatistics: jest.fn().mockResolvedValue([]),
    };

    service = new GradeStatisticsService(prisma, repository);
  });

  it('passes school scope into student aggregation queries', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    repository.getStudentStatistics.mockResolvedValue([
      {
        subjectId: 'subject-1',
        score: { toNumber: () => 92 },
        gpaValue: { toNumber: () => 3.8 },
        gradeLabel: 'A',
        students: { users: { fullName: 'Student One', nameAr: null } },
        subjects: { name: 'Math', nameAr: null },
      },
    ]);

    await service.getStudentAggregation('student-1', undefined, 'school-a');

    expect(repository.getStudentStatistics).toHaveBeenCalledWith(
      'student-1',
      undefined,
      'school-a',
    );
  });

  it('rejects transcript generation for a student outside the current school', async () => {
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.generateTranscript('student-foreign', 'year-1', 'school-a'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
