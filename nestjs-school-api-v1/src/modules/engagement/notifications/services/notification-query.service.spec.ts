import { NotificationQueryService } from './notification-query.service';

describe('NotificationQueryService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const cacheManagerMock = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const notificationRepoMock = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      getUnreadCount: jest.fn().mockResolvedValue(0),
    };

    const templateRepoMock = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findById: jest.fn(),
    };

    const service = new NotificationQueryService(
      cacheManagerMock as any,
      {} as any,
      notificationRepoMock as any,
      templateRepoMock as any,
      loggerMock as any,
    );

    return {
      service,
      notificationRepoMock,
      templateRepoMock,
    };
  };

  it('normalizes invalid page/limit values in user notifications listing', async () => {
    const { service, notificationRepoMock } = createService();

    const result = await service.findUserNotifications('user-1', {
      page: -1,
      limit: 0,
    } as any);

    expect(notificationRepoMock.findMany).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ skip: 0, take: 1 }),
    );
    expect(result.page).toBe(1);
    expect(result.limit).toBe(1);
  });

  it('caps templates listing limit to max 100', async () => {
    const { service, templateRepoMock } = createService();

    const result = await service.findTemplates({ page: 2, limit: 5000 } as any);

    expect(templateRepoMock.findMany).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ skip: 100, take: 100 }),
    );
    expect(result.page).toBe(2);
    expect(result.limit).toBe(100);
  });
});
