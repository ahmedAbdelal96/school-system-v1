import { NotFoundException } from '@nestjs/common';
import { GradeQueryService } from './grade-query.service';

describe('GradeQueryService', () => {
  let service: GradeQueryService;
  let cacheManager: any;
  let prisma: any;
  let repository: any;

  beforeEach(() => {
    cacheManager = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    prisma = {
      students: {
        findFirst: jest.fn(),
      },
      classes: {
        findFirst: jest.fn(),
      },
    };

    repository = {
      findByIdWithRelations: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };

    service = new GradeQueryService(cacheManager, prisma, repository);
  });

  it('scopes list queries to the current school through the student relation', async () => {
    await service.findAll({ page: 1, limit: 10 }, 'school-a');

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        students: expect.objectContaining({
          is: expect.objectContaining({ schoolId: 'school-a' }),
        }),
      }),
      0,
      10,
      expect.any(Object),
      true,
    );
    expect(repository.count).toHaveBeenCalledWith(
      expect.objectContaining({
        students: expect.objectContaining({
          is: expect.objectContaining({ schoolId: 'school-a' }),
        }),
      }),
    );
  });

  it('rejects student grade queries for a student outside the current school', async () => {
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.findByStudent('student-foreign', undefined, 'school-a'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects direct grade reads when the grade belongs to another school', async () => {
    repository.findByIdWithRelations.mockResolvedValue({
      id: 'grade-1',
      students: { schoolId: 'school-b' },
    });

    await expect(service.findOne('grade-1', 'school-a')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
