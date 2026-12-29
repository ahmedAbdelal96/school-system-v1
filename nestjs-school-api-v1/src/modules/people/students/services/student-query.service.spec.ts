import { StudentQueryService } from './student-query.service';

describe('StudentQueryService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = (currentPlacement?: any) => {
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
      currentPlacement,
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

  it('searches student codes within the selected school', async () => {
    const { service, repositoryMock } = createService();
    await service.findAll({ schoolId: 'school-1', search: 'ST-000123' } as any);
    expect(repositoryMock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-1',
        OR: expect.arrayContaining([{ studentCode: { contains: 'ST-000123', mode: 'insensitive' } }]),
      }),
      expect.any(Number), expect.any(Number), expect.any(Object),
    );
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

  it('projects the current operational enrollment instead of stale student columns', async () => {
    const currentPlacement = {
      getCurrentAcademicYearId: jest.fn().mockResolvedValue('year-2026'),
    };
    const { service, repositoryMock } = createService(currentPlacement);
    repositoryMock.count.mockResolvedValue(1);
    repositoryMock.findMany.mockResolvedValue([
      {
        id: 'student-1',
        status: 'Active',
        gradeLevelId: 'old-grade',
        classId: 'old-class',
        users: { fullName: 'Student', nameAr: null },
        schools: null,
        classes: { id: 'old-class', name: '5-A' },
        gradeLevels: { id: 'old-grade', name: 'Grade 5' },
        studentAcademicYears: [
          {
            gradeLevelId: 'new-grade',
            classId: 'new-class',
            placementStatus: 'assigned',
            gradeLevels: { id: 'new-grade', name: 'Grade 6', nameAr: null },
            classes: { id: 'new-class', name: '6-B', nameAr: null },
          },
        ],
      },
    ]);

    const result = await service.findAll({ schoolId: 'school-1', classId: 'new-class' } as any);

    expect(repositoryMock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        studentAcademicYears: {
          some: expect.objectContaining({ academicYearId: 'year-2026', classId: 'new-class' }),
        },
      }),
      expect.any(Number),
      expect.any(Number),
      expect.any(Object),
      'year-2026',
    );
    expect(result.data[0]).toMatchObject({
      gradeLevelId: 'new-grade',
      classId: 'new-class',
      currentPlacementStatus: 'assigned',
      gradeLevel: { name: 'Grade 6' },
      class: { name: '6-B' },
    });
  });

  it('exposes an explicit unassigned state when the current year has no enrollment', async () => {
    const currentPlacement = {
      getCurrentAcademicYearId: jest.fn().mockResolvedValue('year-2026'),
    };
    const { service, repositoryMock } = createService(currentPlacement);
    repositoryMock.count.mockResolvedValue(1);
    repositoryMock.findMany.mockResolvedValue([
      {
        id: 'student-1',
        status: 'Active',
        gradeLevelId: 'old-grade',
        classId: 'old-class',
        users: { fullName: 'Student', nameAr: null },
        studentAcademicYears: [],
      },
    ]);

    const result = await service.findAll({ schoolId: 'school-1' } as any);

    expect(result.data[0]).toMatchObject({
      gradeLevelId: null,
      classId: null,
      currentPlacementStatus: 'unassigned',
    });
  });

  it('invalidates list and detail caches through bounded school version tokens', async () => {
    const store = new Map<string, unknown>();
    const cacheManagerMock = {
      get: jest.fn(async (key: string) => store.get(key)),
      set: jest.fn(async (key: string, value: unknown) => {
        store.set(key, value);
      }),
      del: jest.fn(async (key: string) => {
        store.delete(key);
      }),
    };
    const repositoryMock: any = {
      count: jest.fn().mockResolvedValue(1),
      findMany: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'student-1', users: {}, studentAcademicYears: [] }])
        .mockResolvedValueOnce([{ id: 'student-1', users: {}, studentAcademicYears: [] }]),
    };
    const service = new StudentQueryService(
      repositoryMock,
      {} as any,
      loggerMock as any,
      cacheManagerMock as any,
    );

    const query = { schoolId: 'school-1', page: 1, limit: 10 } as any;
    await service.findAll(query);
    await service.findAll(query);
    expect(repositoryMock.findMany).toHaveBeenCalledTimes(1);

    await service.clearAllCache();
    await service.findAll(query);
    expect(repositoryMock.findMany).toHaveBeenCalledTimes(2);

    const versionKeys = [...store.keys()].filter((key) => key.includes(':version:school-1'));
    expect(versionKeys).toHaveLength(1);
  });
});
