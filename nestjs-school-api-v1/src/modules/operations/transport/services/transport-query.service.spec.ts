import { TransportQueryService } from './transport-query.service';

describe('TransportQueryService pagination guards', () => {
  const createService = () => {
    const cacheManagerMock = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const busRepoMock = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'bus-1',
          schoolId: 'school-1',
          busNumber: 'B-01',
          busDriverId: null,
          capacity: 50,
          status: 'ACTIVE',
          plateNumber: null,
          model: null,
          year: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]),
      count: jest.fn().mockResolvedValue(1),
    };

    const routeRepoMock = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'route-1',
          schoolId: 'school-1',
          name: 'Route 1',
          nameAr: 'Route 1',
          busId: null,
          description: null,
          descriptionAr: null,
          startPoint: null,
          startPointAr: null,
          endPoint: null,
          endPointAr: null,
          estimatedTime: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]),
      count: jest.fn().mockResolvedValue(1),
    };

    const service = new TransportQueryService(
      cacheManagerMock as any,
      busRepoMock as any,
      routeRepoMock as any,
    );

    return {
      service,
      busRepoMock,
      routeRepoMock,
    };
  };

  it('normalizes invalid page/limit values in bus listing', async () => {
    const { service, busRepoMock } = createService();

    const result = await service.findBuses({ page: -2, limit: 0 } as any, 'school-1');

    expect(busRepoMock.findMany).toHaveBeenCalledWith(
      'school-1',
      expect.objectContaining({ skip: 0, take: 1 }),
      expect.any(Object),
    );
    expect(result.page).toBe(1);
    expect(result.limit).toBe(1);
  });

  it('returns the student code and both names in route student details', () => {
    const { service } = createService();
    const result = (service as any).mapRouteToEntity({
      id: 'route-1', schoolId: 'school-1',
      studentBusRoutes: [{ id: 'assignment-1', studentId: 'student-1', students: { id: 'student-1', studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } }],
    });
    expect(result.students[0].student).toEqual(expect.objectContaining({ studentCode: 'ST-000001', fullName: 'Student', nameAr: 'الطالب' }));
  });

  it('caps route limit to max 100', async () => {
    const { service, routeRepoMock } = createService();

    const result = await service.findRoutes({ page: 2, limit: 5000 } as any, 'school-1');

    expect(routeRepoMock.findMany).toHaveBeenCalledWith(
      'school-1',
      expect.objectContaining({ skip: 100, take: 100 }),
      expect.any(Object),
    );
    expect(result.page).toBe(2);
    expect(result.limit).toBe(100);
  });
});
