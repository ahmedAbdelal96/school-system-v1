import { NotificationSenderService } from './notification-sender.service';

describe('NotificationSenderService delivery edge cases', () => {
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };

  const createService = () => {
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
    );

    return {
      service,
      queueMock,
      validationMock,
      outboxServiceMock,
      notificationServiceMock,
    };
  };

  it('queues push only when email/sms contacts are missing', async () => {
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

    expect(outboxServiceMock.createEvent).toHaveBeenCalledTimes(1);
    expect(queueMock.add).toHaveBeenCalledTimes(1);
    expect(queueMock.add.mock.calls[0][0]).toBe('deliver-push');
  });

  it('still queues push when contact resolution fails', async () => {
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
    expect(queueMock.add).toHaveBeenCalledTimes(1);
    expect(queueMock.add.mock.calls[0][0]).toBe('deliver-push');
  });
});
