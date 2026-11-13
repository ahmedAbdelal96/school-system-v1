import { NotFoundException } from '@nestjs/common';
import { TeacherQueryService } from './teacher-query.service';

describe('TeacherQueryService', () => {
  let service: TeacherQueryService;
  let cacheManager: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
  };
  let repository: {
    findById: jest.Mock;
    findMany: jest.Mock;
    count: jest.Mock;
    findBySchool: jest.Mock;
    findByUserId: jest.Mock;
    findByUserAndSchool: jest.Mock;
  };

  beforeEach(() => {
    cacheManager = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    repository = {
      findById: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findBySchool: jest.fn().mockResolvedValue([]),
      findByUserId: jest.fn().mockResolvedValue([]),
      findByUserAndSchool: jest.fn().mockResolvedValue(null),
    };

    service = new TeacherQueryService(cacheManager as any, repository as any);
  });

  it('enforces viewer school scope over query schoolId in list queries', async () => {
    await service.findAll(
      {
        schoolId: 'school-b',
        page: 1,
        limit: 100,
      } as any,
      'school-a',
    );

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: 'school-a' }),
      0,
      100,
      expect.any(Object),
    );
    expect(repository.count).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: 'school-a' }),
    );
  });

  it('allows unscoped company-level list queries when viewer school is absent', async () => {
    await service.findAll(
      {
        page: 1,
        limit: 100,
      } as any,
      undefined,
    );

    expect(repository.findMany).toHaveBeenCalledWith(
      {},
      0,
      100,
      expect.any(Object),
    );
  });

  it('throws when requested teacher does not exist', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.findOne('teacher-1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
