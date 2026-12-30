import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { MessageStatus } from '../../../../shared/services/message-sender';
import { NotificationSenderService } from '../services/notification-sender.service';
import { NotificationProcessor } from './notification.processor';

const logger = {
  setContext: jest.fn(),
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};

describe('notification jobs tenant scope (processor)', () => {
  const tenantContext = new TenantContextService();

  const build = () => {
    const prisma = {
      userNotifications: { findFirst: jest.fn() },
      users: { findFirst: jest.fn() },
    };
    const messageSender = {
      sendEmail: jest.fn().mockResolvedValue({ status: MessageStatus.SUCCESS }),
      sendSms: jest.fn().mockResolvedValue({ status: MessageStatus.SUCCESS }),
    };
    const outbox = {
      markProcessing: jest.fn(),
      markCompleted: jest.fn(),
      markNotConfigured: jest.fn(),
      markSuppressed: jest.fn(),
    };
    const notificationService = { create: jest.fn().mockResolvedValue({ id: 'notice-a' }) };
    const processor = new NotificationProcessor(
      {} as never,
      prisma as never,
      {} as never,
      {} as never,
      outbox as never,
      messageSender as never,
      logger as never,
      undefined,
      undefined,
      notificationService as never,
      tenantContext,
    );
    return { processor, prisma, messageSender, outbox, notificationService };
  };

  beforeEach(() => jest.clearAllMocks());

  it('rejects a deliver-email job with no schoolId and delivers nothing', async () => {
    const { processor, prisma, messageSender } = build();
    await expect(
      processor.handleDeliverEmail({
        id: 'job-1',
        data: {
          notificationId: 'notice-b',
          userId: 'user-b',
          userEmail: 'b@example.com',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).rejects.toThrow('missing schoolId');
    expect(messageSender.sendEmail).not.toHaveBeenCalled();
    expect(prisma.userNotifications.findFirst).not.toHaveBeenCalled();
    expect(prisma.users.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a send-single job with no schoolId', async () => {
    const { processor, notificationService } = build();
    await expect(
      processor.handleSendSingle({
        id: 'job-2',
        data: { userId: 'user-b', type: 'System', title: 'T', body: 'B' },
      } as never),
    ).rejects.toThrow('missing schoolId');
    expect(notificationService.create).not.toHaveBeenCalled();
  });

  it('does not deliver a school A job to a school B recipient', async () => {
    const { processor, prisma, messageSender } = build();
    // Scoped lookup: the B notification/recipient is invisible inside A.
    prisma.userNotifications.findFirst.mockResolvedValue(null);
    await expect(
      processor.handleDeliverEmail({
        id: 'job-3',
        data: {
          schoolId: 'school-a',
          notificationId: 'notice-b',
          userId: 'user-b',
          userEmail: 'b@example.com',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).rejects.toThrow('does not belong to the job school scope');
    expect(prisma.userNotifications.findFirst).toHaveBeenCalledWith({
      where: { id: 'notice-b', schoolId: 'school-a', userId: 'user-b' },
      select: { id: true },
    });
    expect(messageSender.sendEmail).not.toHaveBeenCalled();
  });

  it('rejects when the notification is in scope but the recipient user is not', async () => {
    const { processor, prisma, messageSender } = build();
    prisma.userNotifications.findFirst.mockResolvedValue({ id: 'notice-a' });
    prisma.users.findFirst.mockResolvedValue(null);
    await expect(
      processor.handleDeliverSms({
        id: 'job-4',
        data: {
          schoolId: 'school-a',
          notificationId: 'notice-a',
          userId: 'user-b',
          userPhone: '999',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).rejects.toThrow('does not belong to the job school scope');
    expect(messageSender.sendSms).not.toHaveBeenCalled();
  });

  it('ignores a payload-supplied address and delivers to the DB address in scope', async () => {
    const { processor, prisma, messageSender } = build();
    prisma.userNotifications.findFirst.mockResolvedValue({ id: 'notice-a' });
    prisma.users.findFirst.mockResolvedValue({ email: 'a@example.com', phone: null });
    await expect(
      processor.handleDeliverEmail({
        id: 'job-5',
        data: {
          schoolId: 'school-a',
          notificationId: 'notice-a',
          userId: 'user-a',
          userEmail: 'attacker@example.com',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).resolves.toEqual({ delivered: true, channel: 'email' });
    expect(messageSender.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ recipient: 'a@example.com' }),
    );
  });

  it('runs send-single inside the job school tenant context', async () => {
    const { processor, prisma, notificationService } = build();
    prisma.users.findFirst.mockResolvedValue({
      id: 'user-a',
      schoolId: 'school-a',
      status: 'Active',
      isDeleted: false,
    });
    let contextSchoolId: string | null = null;
    notificationService.create.mockImplementation(async () => {
      contextSchoolId = tenantContext.getSchoolId();
      return { id: 'notice-a' };
    });
    await processor.handleSendSingle({
      id: 'job-6',
      data: {
        schoolId: 'school-a',
        userId: 'user-a',
        type: 'System',
        title: 'T',
        body: 'B',
      },
    } as never);
    expect(contextSchoolId).toBe('school-a');
    expect(tenantContext.getSchoolId()).toBeNull();
  });

  it('rejects send-single when the recipient belongs to another school', async () => {
    const { processor, prisma, notificationService } = build();
    prisma.users.findFirst.mockResolvedValue(null);
    await expect(
      processor.handleSendSingle({
        id: 'job-7',
        data: {
          schoolId: 'school-a',
          userId: 'user-b',
          type: 'System',
          title: 'T',
          body: 'B',
        },
      } as never),
    ).rejects.toThrow('school scope mismatch');
    expect(notificationService.create).not.toHaveBeenCalled();
  });
});

describe('notification job producers tenant scope (sender)', () => {
  const tenantContext = new TenantContextService();

  const build = () => {
    const queue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };
    const sender = new NotificationSenderService(
      queue as never,
      {} as never,
      {} as never,
      { validateBulkLimit: jest.fn() } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      logger as never,
      undefined,
      tenantContext,
    );
    return { sender, queue };
  };

  beforeEach(() => jest.clearAllMocks());

  it('refuses to enqueue an async job with no producer school context', async () => {
    const { sender, queue } = build();
    await expect(
      sender.notifyUserAsync('user-a', 'System', 'T', 'B'),
    ).rejects.toThrow('schoolId is required');
    await expect(
      sender.notifyUsersAsync(['user-a'], 'System', 'T', 'B'),
    ).rejects.toThrow('schoolId is required');
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('stamps the request tenant school onto internal-event jobs', async () => {
    const { sender, queue } = build();
    await tenantContext.run('school-a', () =>
      sender.notifyUsersAsync(['user-a'], 'System', 'T', 'B'),
    );
    expect(queue.add).toHaveBeenCalledWith(
      'send-bulk',
      expect.objectContaining({ schoolId: 'school-a', userIds: ['user-a'] }),
      expect.anything(),
    );
  });

  it('stamps an explicit producer school and rejects a conflicting context', async () => {
    const { sender, queue } = build();
    await sender.notifyUserAsync('user-a', 'System', 'T', 'B', { schoolId: 'school-a' });
    expect(queue.add).toHaveBeenCalledWith(
      'send-single',
      expect.objectContaining({ schoolId: 'school-a' }),
      expect.anything(),
    );
    await expect(
      tenantContext.run('school-b', () =>
        sender.notifyUserAsync('user-a', 'System', 'T', 'B', { schoolId: 'school-a' }),
      ),
    ).rejects.toThrow('school scope mismatch');
  });
});
