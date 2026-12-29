import { NotificationSenderService } from './notification-sender.service';

describe('NotificationSenderService delivery edge cases', () => {
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };

  const createService = (policy?: any) => {
    const queueMock = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const repositoryMock = {};
    const templateRepoMock = {};
    const validationMock = {
      validateBulkLimit: jest.fn(),
      validateUsersExist: jest.fn(),
      validateTemplateAccess: jest.fn(),
      validateTemplateActive: jest.fn(),
      validateTemplateVariables: jest.fn(),
      validateUserExists: jest.fn(),
    };
    const notificationServiceMock = {
      create: jest.fn().mockResolvedValue({
        id: 'notification-1',
        schoolId: 'school-1',
        userId: 'user-1',
        title: 'Title',
        titleAr: '',
        body: 'Body',
        data: null,
        actionUrl: null,
        imageUrl: null,
      }),
      markAsSent: jest.fn(),
    };
    const queryServiceMock = {
      invalidateUnreadCountCache: jest.fn(),
    };
    const idempotencyServiceMock = {
      execute: jest.fn(async ({ handler }) => ({
        result: await handler(),
        replayed: false,
      })),
    };
    const outboxServiceMock = {
      createEvent: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    };

    const service = new NotificationSenderService(
      queueMock as any,
      repositoryMock as any,
      templateRepoMock as any,
      validationMock as any,
      notificationServiceMock as any,
      queryServiceMock as any,
      idempotencyServiceMock as any,
      outboxServiceMock as any,
      loggerMock as any,
      policy,
    );

    return {
      service,
      queueMock,
      validationMock,
      outboxServiceMock,
      notificationServiceMock,
    };
  };

  it('does not wait for Redis or look up external contacts while creating a notification', async () => {
    const { service, queueMock, validationMock, outboxServiceMock, notificationServiceMock } = createService();
    queueMock.add.mockRejectedValue(new Error('Redis unavailable'));
    await service.send({ userId: 'user-1', type: 'General' as any, title: 'Hello', body: 'Body', sendPushEnabled: true, sendEmailEnabled: true, sendSmsEnabled: true });
    expect(notificationServiceMock.create).toHaveBeenCalled();
    expect(validationMock.validateUserExists).not.toHaveBeenCalled();
    expect(outboxServiceMock.createEvent).not.toHaveBeenCalled();
    expect(queueMock.add).not.toHaveBeenCalled();
  });

  it('does not access the external queue on the request path', async () => {
    const { service, queueMock, validationMock, outboxServiceMock } = createService();
    validationMock.validateUserExists.mockResolvedValue({
      id: 'user-1',
      email: null,
      phone: null,
    });

    await service.send({
      userId: 'user-1',
      type: 'General' as any,
      title: 'Hello',
      body: 'Body',
      sendPushEnabled: true,
      sendEmailEnabled: true,
      sendSmsEnabled: true,
    });

    expect(outboxServiceMock.createEvent).not.toHaveBeenCalled();
    expect(queueMock.add).not.toHaveBeenCalled();
  });

  it('does not resolve contacts on the request path', async () => {
    const { service, queueMock, validationMock, notificationServiceMock } = createService();
    validationMock.validateUserExists.mockRejectedValue(new Error('User lookup failed'));

    const result = await service.send({
      userId: 'user-1',
      type: 'General' as any,
      title: 'Hello',
      body: 'Body',
      sendPushEnabled: true,
      sendEmailEnabled: true,
      sendSmsEnabled: true,
    });

    expect(result.id).toBe('notification-1');
    expect(notificationServiceMock.create).toHaveBeenCalled();
    expect(queueMock.add).not.toHaveBeenCalled();
  });
});
