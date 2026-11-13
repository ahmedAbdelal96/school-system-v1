import { ConflictException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'crypto';
import { DevicesService } from './devices.service';

describe('DevicesService', () => {
  const createPrismaMock = () => ({
    devices: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    deviceEvents: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    attendance: {
      create: jest.fn(),
    },
    feePayments: {
      create: jest.fn(),
    },
    walletTransactions: {
      create: jest.fn(),
    },
    cafeteriaOrders: {
      create: jest.fn(),
    },
  });

  const makePrismaMock = () => {
    const prismaMock: any = createPrismaMock();
    prismaMock.$transaction = jest.fn(async (callback: any) => callback(prismaMock));
    return prismaMock;
  };

  const secretHash = (secret: string) => createHash('sha256').update(secret).digest('hex');

  const createService = () => {
    const prismaMock: any = makePrismaMock();
    const service = new DevicesService(prismaMock);
    return { service, prismaMock };
  };

  it('creates a device and returns the one-time secret', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue(null);
    prismaMock.devices.create.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      deviceType: 'NFC_READER',
      locationType: null,
      locationId: null,
      status: 'active',
      secretHash: 'hashed',
      secretRotatedAt: new Date('2026-04-28T00:00:00.000Z'),
      lastSeenAt: null,
      lastOnline: null,
      createdAt: new Date('2026-04-28T00:00:00.000Z'),
      updatedAt: new Date('2026-04-28T00:00:00.000Z'),
    });

    const result = await service.createDevice('school-1', 'user-1', {
      deviceUid: 'gate-reader-01',
      deviceType: 'NFC_READER',
      status: 'ACTIVE',
    } as any);

    expect(result.secret).toBeDefined();
    expect(result.device.deviceUid).toBe('gate-reader-01');
    expect((result.device as any).secretHash).toBeUndefined();
  });

  it('rejects duplicate device codes', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
    });

    await expect(
      service.createDevice('school-1', 'user-1', {
        deviceUid: 'gate-reader-01',
        deviceType: 'NFC_READER',
      } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates lastSeenAt during heartbeat', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      secretHash: secretHash('secret'),
      lastSeenAt: null,
      lastOnline: null,
    });
    prismaMock.devices.update.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      lastSeenAt: new Date('2026-04-28T00:00:00.000Z'),
      lastOnline: new Date('2026-04-28T00:00:00.000Z'),
    });

    jest.spyOn<any, any>(service as any, 'verifySecret').mockReturnValue(true);

    const response = await service.heartbeat({
      deviceUid: 'gate-reader-01',
      secret: 'secret',
    });

    expect(response.status).toBe('ACTIVE');
    expect(prismaMock.devices.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastSeenAt: expect.any(Date),
          lastOnline: expect.any(Date),
        }),
      }),
    );
  });

  it('rejects inactive device heartbeat', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'inactive',
      secretHash: 'hashed',
    });

    await expect(
      service.heartbeat({ deviceUid: 'gate-reader-01', secret: 'secret' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not expose secret hash in list responses', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findMany.mockResolvedValue([
      {
        id: 'device-1',
        schoolId: 'school-1',
        deviceUid: 'gate-reader-01',
        deviceType: 'NFC_READER',
        locationType: null,
        locationId: null,
        status: 'active',
        secretHash: 'hashed',
        secretRotatedAt: null,
        lastSeenAt: null,
        lastOnline: null,
        createdAt: new Date('2026-04-28T00:00:00.000Z'),
        updatedAt: new Date('2026-04-28T00:00:00.000Z'),
      },
    ]);

    const devices = await service.listDevices('school-1', {} as any);

    expect(devices[0]).not.toHaveProperty('secretHash');
    expect(devices[0].status).toBe('ACTIVE');
  });

  it('rejects bad heartbeat secret', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      secretHash: secretHash('other-secret'),
    });

    await expect(
      service.heartbeat({ deviceUid: 'gate-reader-01', secret: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('allows an active device to ingest a raw event', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      secretHash: secretHash('secret'),
    });
    prismaMock.deviceEvents.findFirst.mockResolvedValue(null);
    prismaMock.deviceEvents.create.mockImplementation(async ({ data }: any) => ({
      id: 'event-1',
      schoolId: data.schoolId,
      deviceId: data.deviceId,
      device: { deviceUid: 'gate-reader-01' },
      eventType: data.eventType,
      externalEventId: data.externalEventId,
      occurredAt: data.occurredAt,
      receivedAt: data.receivedAt,
      payload: data.payload,
      status: 'RECEIVED',
      idempotencyKey: data.idempotencyKey,
      errorReason: null,
      processedAt: null,
      createdAt: data.createdAt,
    }));

    const result = await service.ingestEvent({
      deviceUid: 'gate-reader-01',
      secret: 'secret',
      eventType: 'NFC_SCAN',
      externalEventId: 'scan-1',
      occurredAt: '2026-04-29T20:55:00.000Z',
      idempotencyKey: 'gate-reader-01:scan-1',
      payload: { badge: 'A1' },
    } as any);

    expect(result.status).toBe('RECEIVED');
    expect(result.deviceUid).toBe('gate-reader-01');
    expect(prismaMock.attendance.create).not.toHaveBeenCalled();
    expect(prismaMock.feePayments.create).not.toHaveBeenCalled();
    expect(prismaMock.walletTransactions.create).not.toHaveBeenCalled();
    expect(prismaMock.cafeteriaOrders.create).not.toHaveBeenCalled();
  });

  it('returns the existing event for a duplicate idempotency key', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      secretHash: secretHash('secret'),
    });
    prismaMock.deviceEvents.findFirst.mockResolvedValue({
      id: 'event-1',
      schoolId: 'school-1',
      deviceId: 'device-1',
      device: { deviceUid: 'gate-reader-01' },
      eventType: 'NFC_SCAN',
      externalEventId: 'scan-1',
      occurredAt: new Date('2026-04-29T20:55:00.000Z'),
      receivedAt: new Date('2026-04-29T20:55:01.000Z'),
      payload: { badge: 'A1' },
      status: 'RECEIVED',
      idempotencyKey: 'gate-reader-01:scan-1',
      errorReason: null,
      processedAt: null,
      createdAt: new Date('2026-04-29T20:55:01.000Z'),
    });

    const result = await service.ingestEvent({
      deviceUid: 'gate-reader-01',
      secret: 'secret',
      eventType: 'NFC_SCAN',
      externalEventId: 'scan-1',
      occurredAt: '2026-04-29T20:55:00.000Z',
      idempotencyKey: 'gate-reader-01:scan-1',
      payload: { badge: 'A1' },
    } as any);

    expect(result.id).toBe('event-1');
    expect(prismaMock.deviceEvents.create).not.toHaveBeenCalled();
  });

  it('rejects inactive device event ingestion', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'inactive',
      secretHash: secretHash('secret'),
    });

    await expect(
      service.ingestEvent({
        deviceUid: 'gate-reader-01',
        secret: 'secret',
        eventType: 'NFC_SCAN',
        occurredAt: '2026-04-29T20:55:00.000Z',
        idempotencyKey: 'gate-reader-01:scan-1',
        payload: { badge: 'A1' },
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects invalid secret for event ingestion', async () => {
    const { service, prismaMock } = createService();

    prismaMock.devices.findUnique.mockResolvedValue({
      id: 'device-1',
      schoolId: 'school-1',
      deviceUid: 'gate-reader-01',
      status: 'active',
      secretHash: secretHash('secret'),
    });

    await expect(
      service.ingestEvent({
        deviceUid: 'gate-reader-01',
        secret: 'wrong',
        eventType: 'NFC_SCAN',
        occurredAt: '2026-04-29T20:55:00.000Z',
        idempotencyKey: 'gate-reader-01:scan-1',
        payload: { badge: 'A1' },
      } as any),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('lists device events within the school scope only', async () => {
    const { service, prismaMock } = createService();

    prismaMock.deviceEvents.findMany.mockResolvedValue([]);

    await service.listDeviceEvents('school-1', {} as any);

    expect(prismaMock.deviceEvents.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ schoolId: 'school-1' }),
      }),
    );
  });
});
