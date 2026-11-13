import { StudentQueryService } from './student-query.service';

describe('StudentQueryService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const cacheManagerMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const repositoryMock = {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      search: jest.fn().mockResolvedValue([]),
    };

    const validationServiceMock = {};

    const service = new StudentQueryService(
      repositoryMock as any,
      validationServiceMock as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    return { service, repositoryMock };
  };

  it('normalizes invalid page/limit values in findAll', async () => {
    const { service, repositoryMock } = createService();

    const result = await service.findAll({ page: -10, limit: 0 } as any);

    expect(repositoryMock.findMany).toHaveBeenCalledWith(
      expect.any(Object),
      0,
      1,
      expect.any(Object),
    );
    expect(result.meta.page).toBe(1);
    expect(result.meta.limit).toBe(1);
  });

  it('caps search limit to max 100', async () => {
    const { service, repositoryMock } = createService();

    await service.search('school-1', 'ahmed', 2000);

    expect(repositoryMock.search).toHaveBeenCalledWith('school-1', 'ahmed', 100);
  });

  it('applies status filter and includes phone search variants in findAll', async () => {
    const { service, repositoryMock } = createService();

    await service.findAll({
      schoolId: 'school-1',
      status: 'Active',
      search: '+20 129-174-7818',
      page: 1,
      limit: 10,
    } as any);

    const where = repositoryMock.findMany.mock.calls[0][0];
    expect(where.status).toBe('Active');

    const phoneContains = (where.OR || [])
      .filter((entry: any) => entry?.users?.phone?.contains)
      .map((entry: any) => entry.users.phone.contains);

    expect(phoneContains).toEqual(
      expect.arrayContaining(['+20 129-174-7818', '201291747818', '01291747818', '+201291747818']),
    );
  });
});
