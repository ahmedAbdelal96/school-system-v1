import { SchoolsService } from './schools.service';

describe('SchoolsService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const prismaMock = {
      schools: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };

    const service = new SchoolsService(prismaMock as any, loggerMock as any);
    return { service, prismaMock };
  };

  it('normalizes invalid page/limit values in findAll', async () => {
    const { service, prismaMock } = createService();

    const result = await service.findAll({ page: -2, limit: 0 } as any);

    expect(prismaMock.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 1 }),
    );
    expect(result.meta.page).toBe(1);
    expect(result.meta.limit).toBe(1);
  });

  it('caps page size to max 100', async () => {
    const { service, prismaMock } = createService();

    const result = await service.findAll({ page: 2, limit: 5000 } as any);

    expect(prismaMock.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 100, take: 100 }),
    );
    expect(result.meta.page).toBe(2);
    expect(result.meta.limit).toBe(100);
  });
});
