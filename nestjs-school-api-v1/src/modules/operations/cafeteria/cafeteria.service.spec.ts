import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CafeteriaStatus, ItemRestrictionType, OrderStatus } from '@prisma/client';
import { CafeteriaService } from './cafeteria.service';

describe('CafeteriaService', () => {
  const makePrismaMock = () => {
    const prismaMock: any = {
      schoolSettings: { findUnique: jest.fn().mockResolvedValue({ currency: 'EGP' }) },
      students: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      cafeteriaItems: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      studentRestrictions: {
        findMany: jest.fn(),
      },
      cafeteriaOrders: {
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      cafeteriaOrderItems: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      devices: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      nfcTags: {
        findFirst: jest.fn(),
      },
      cardUsageLogs: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };

    prismaMock.$transaction = jest.fn(async (callback: any) => callback(prismaMock));
    return prismaMock;
  };

  const createWalletMock = () => ({
    getWalletByStudent: jest.fn(),
    deduct: jest.fn(),
    refundTransaction: jest.fn(),
  });

  const createDevicesMock = () => ({
    authenticateDevice: jest.fn(),
    authenticateDeviceForSchool: jest.fn(),
    createDevice: jest.fn(),
  });

  const createNfcMock = () => ({
    resolveNfcScanEvent: jest.fn(),
  });

  const createService = () => {
    const prismaMock = makePrismaMock();
    prismaMock.devices.findUnique.mockResolvedValue({ schoolId: 'school-1' });
    const walletMock = createWalletMock();
    const devicesMock = createDevicesMock();
    const nfcMock = createNfcMock();
    const service = new CafeteriaService(prismaMock, walletMock as any, devicesMock as any, nfcMock as any);
    return { service, prismaMock, walletMock, devicesMock, nfcMock };
  };

  const makeItem = (overrides: Record<string, unknown> = {}) => ({
    id: 'item-1',
    schoolId: 'school-1',
    name: 'Sandwich',
    nameAr: 'ساندوتش',
    price: 10,
    currency: 'EGP',
    category: 'Food',
    stock: 50,
    status: CafeteriaStatus.Available,
    imageUrl: null,
    createdAt: new Date('2026-04-29T00:00:00.000Z'),
    updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    ...overrides,
  });

  const makeOrder = (overrides: Record<string, unknown> = {}) => ({
    id: 'order-1',
    schoolId: 'school-1',
    studentId: 'student-1',
    deviceId: null,
    sourceDeviceEventId: null,
    totalPrice: 20,
    status: OrderStatus.Pending,
    idempotencyKey: 'idem-1',
    note: 'Lunch',
    walletTransactionId: null,
    paidAt: null,
    cancelledAt: null,
    refundedAt: null,
    failedReason: null,
    createdAt: new Date('2026-04-29T00:00:00.000Z'),
    updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    cafeteriaOrderItems: [],
    ...overrides,
  });

  const makeOrderItem = (overrides: Record<string, unknown> = {}) => ({
    id: 'order-item-1',
    schoolId: 'school-1',
    orderId: 'order-1',
    itemId: 'item-1',
    quantity: 2,
    price: 10,
    createdAt: new Date('2026-04-29T00:00:00.000Z'),
    updatedAt: new Date('2026-04-29T00:00:00.000Z'),
    cafeteriaItems: makeItem(),
    ...overrides,
  });

  const makeDevice = (overrides: Record<string, unknown> = {}) => ({
    id: 'device-1',
    schoolId: 'school-1',
    deviceUid: 'CAF-001',
    deviceType: 'CAFETERIA_POS',
    status: 'ACTIVE',
    ...overrides,
  });

  const makeNfcResolution = (overrides: Record<string, unknown> = {}) => ({
    id: 'event-1',
    schoolId: 'school-1',
    status: 'PROCESSED',
    errorReason: null,
    event: {
      id: 'event-1',
      schoolId: 'school-1',
      deviceId: 'device-1',
      deviceUid: 'CAF-001',
      eventType: 'NFC_SCAN',
      externalEventId: 'scan-1',
      occurredAt: new Date('2026-04-29T20:55:00.000Z'),
      receivedAt: new Date('2026-04-29T20:55:01.000Z'),
      payload: { tagUid: 'CARD-2026-0001' },
      status: 'PROCESSED',
      idempotencyKey: 'gate-reader-01:scan-1',
      errorReason: null,
      processedAt: new Date('2026-04-29T20:56:00.000Z'),
      createdAt: new Date('2026-04-29T20:55:01.000Z'),
    },
    tag: { id: 'tag-1', tagUid: 'TAG-1', studentId: 'student-1', status: 'ACTIVE' },
    student: { id: 'student-1', schoolId: 'school-1' },
    attendance: null,
    ...overrides,
  });

  it('creates a cafeteria item', async () => {
    const { service, prismaMock } = createService();

    prismaMock.cafeteriaItems.create.mockResolvedValue(
      makeItem({ id: 'item-2', name: 'Juice', price: 12 }),
    );

    const item = await service.createItem('school-1', {
      name: 'Juice',
      price: 12,
    } as any);

    expect(item.name).toBe('Juice');
    expect(item.price).toBe(12);
    expect(item.status).toBe(CafeteriaStatus.Available);
  });

  it('uses the school currency and rejects another currency', async () => {
    const { service, prismaMock } = createService();
    prismaMock.schoolSettings.findUnique.mockResolvedValue({ currency: 'AED' });
    prismaMock.cafeteriaItems.create.mockResolvedValue(makeItem({ currency: 'AED' }));
    await service.createItem('school-1', { name: 'Juice', price: 12 } as any);
    expect(prismaMock.cafeteriaItems.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ currency: 'AED' }) }));
    await expect(service.createItem('school-1', { name: 'Juice', price: 12, currency: 'SAR' } as any)).rejects.toThrow("Currency must match the school's currency");
  });

  it('blocks purchase of inactive items', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ status: CafeteriaStatus.Unavailable })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);

    await expect(
      service.createOrder(
        'school-1',
        'user-1',
        {
          studentId: 'student-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(walletMock.deduct).not.toHaveBeenCalled();
  });

  it('calculates the order total from server-side prices', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 15 })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
    prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 15 }));
    prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 15, quantity: 1 }));
    prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
      makeOrder({
        totalPrice: 15,
        cafeteriaOrderItems: [makeOrderItem({ price: 15, quantity: 1 })],
      }),
    );
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 15,
        status: OrderStatus.Completed,
        walletTransactionId: 'wallet-tx-1',
        paidAt: new Date('2026-04-29T00:00:00.000Z'),
        cafeteriaOrderItems: [makeOrderItem({ price: 15, quantity: 1 })],
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockResolvedValue({ id: 'wallet-tx-1' });

    const order = await service.createOrder(
      'school-1',
      'user-1',
      {
        studentId: 'student-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
        note: 'server total',
      } as any,
    );

    expect(walletMock.deduct).toHaveBeenCalledWith(
      'school-1',
      'wallet-1',
      expect.objectContaining({ amount: 15 }),
      'user-1',
    );
    expect(order.totalPrice).toBe(15);
  });

  it('completes an order after wallet deduction succeeds', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 8 })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
    prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 8 }));
    prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 8, quantity: 1 }));
    prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
      makeOrder({
        totalPrice: 8,
        cafeteriaOrderItems: [makeOrderItem({ price: 8, quantity: 1 })],
      }),
    );
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 8,
        status: OrderStatus.Completed,
        walletTransactionId: 'wallet-tx-1',
        paidAt: new Date('2026-04-29T00:00:00.000Z'),
        cafeteriaOrderItems: [makeOrderItem({ price: 8, quantity: 1 })],
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockResolvedValue({ id: 'wallet-tx-1' });

    const order = await service.createOrder(
      'school-1',
      'user-1',
      {
        studentId: 'student-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
      } as any,
    );

    expect(order.status).toBe(OrderStatus.Completed);
    expect(walletMock.deduct).toHaveBeenCalledTimes(1);
  });

  it('fails an order when wallet balance is insufficient', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 100 })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
    prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 100 }));
    prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 100, quantity: 1 }));
    prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
      makeOrder({
        totalPrice: 100,
        cafeteriaOrderItems: [makeOrderItem({ price: 100, quantity: 1 })],
      }),
    );
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 100,
        status: OrderStatus.Failed,
        failedReason: 'Insufficient wallet balance',
        cafeteriaOrderItems: [makeOrderItem({ price: 100, quantity: 1 })],
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockRejectedValue(new ConflictException('Insufficient wallet balance'));

    await expect(
      service.createOrder(
        'school-1',
        'user-1',
        {
          studentId: 'student-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prismaMock.cafeteriaOrders.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: OrderStatus.Failed }),
      }),
    );
  });

  it('returns the existing order for a duplicate idempotency key', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(
      makeOrder({
        status: OrderStatus.Completed,
        cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
      }),
    );

    const order = await service.createOrder(
      'school-1',
      'user-1',
      {
        studentId: 'student-1',
        idempotencyKey: 'idem-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
      } as any,
    );

    expect(order.id).toBe('order-1');
    expect(walletMock.deduct).not.toHaveBeenCalled();
  });

  it('refunds a completed order and restores wallet balance if supported', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(
      makeOrder({
        status: OrderStatus.Completed,
        totalPrice: 10,
        walletTransactionId: 'wallet-tx-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
      }),
    );
    walletMock.refundTransaction.mockResolvedValue({ id: 'wallet-refund-1' });
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 10,
        status: OrderStatus.Refunded,
        refundedAt: new Date('2026-04-29T00:00:00.000Z'),
        walletTransactionId: 'wallet-tx-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
      }),
    );

    const order = await service.refundOrder('school-1', 'order-1', 'user-1', { reason: 'void' });

    expect(order.status).toBe(OrderStatus.Refunded);
    expect(walletMock.refundTransaction).toHaveBeenCalledWith(
      'school-1',
      'wallet-tx-1',
      expect.objectContaining({ reason: 'void' }),
      'user-1',
    );
  });

  it('compensates the wallet if refund finalization fails', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(
      makeOrder({
        status: OrderStatus.Completed,
        totalPrice: 10,
        walletTransactionId: 'wallet-tx-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
      }),
    );
    walletMock.refundTransaction.mockResolvedValue({ id: 'wallet-refund-1' });
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockResolvedValue({ id: 'wallet-compensation-1' });
    prismaMock.cafeteriaOrders.update.mockRejectedValue(new Error('database unavailable'));

    await expect(service.refundOrder('school-1', 'order-1', 'user-1', { reason: 'void' })).rejects.toBeInstanceOf(
      Error,
    );

    expect(walletMock.deduct).toHaveBeenCalledWith(
      'school-1',
      'wallet-1',
      expect.objectContaining({
        amount: 10,
        idempotencyKey: 'cafeteria-refund-compensation:order-1',
      }),
      'user-1',
    );
  });

  it('marks the order when refund compensation also fails', async () => {
    const { service, prismaMock, walletMock } = createService();

    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(
      makeOrder({
        status: OrderStatus.Completed,
        totalPrice: 10,
        walletTransactionId: 'wallet-tx-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
      }),
    );
    walletMock.refundTransaction.mockResolvedValue({ id: 'wallet-refund-1' });
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockRejectedValue(new Error('compensation unavailable'));
    prismaMock.cafeteriaOrders.update
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce(
        makeOrder({
          status: OrderStatus.Completed,
          totalPrice: 10,
          walletTransactionId: 'wallet-tx-1',
          failedReason: 'REFUND_COMPENSATION_FAILED: compensation unavailable',
          cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })],
        }),
      );

    await expect(service.refundOrder('school-1', 'order-1', 'user-1', { reason: 'void' })).rejects.toBeInstanceOf(
      Error,
    );

    expect(prismaMock.cafeteriaOrders.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          failedReason: expect.stringContaining('REFUND_COMPENSATION_FAILED'),
        }),
      }),
    );
  });

  it('blocks cross-school student access', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue(null);

    await expect(
      service.createOrder(
        'school-1',
        'user-1',
        {
          studentId: 'student-x',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('blocks cross-school item access', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([]);

    await expect(
      service.createOrder(
        'school-1',
        'user-1',
        {
          studentId: 'student-1',
          items: [{ itemId: 'item-x', quantity: 1 }],
        } as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not allow blacklisted items', async () => {
    const { service, prismaMock } = createService();

    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem()]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([
      { itemId: 'item-1', restrictionType: ItemRestrictionType.BlackList },
    ]);

    await expect(
      service.createOrder(
        'school-1',
        'user-1',
        {
          studentId: 'student-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates a cafeteria order from an NFC checkout event', async () => {
    const { service, prismaMock, walletMock, devicesMock, nfcMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockResolvedValue(makeDevice());
    nfcMock.resolveNfcScanEvent.mockResolvedValue(makeNfcResolution());

    prismaMock.cafeteriaOrders.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 12 })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
    prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 12 }));
    prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 12, quantity: 1 }));
    prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
      makeOrder({
        totalPrice: 12,
        deviceId: 'device-1',
        sourceDeviceEventId: 'event-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 12, quantity: 1 })],
      }),
    );
    prismaMock.cardUsageLogs.findUnique.mockResolvedValue(null);
    prismaMock.cardUsageLogs.create.mockResolvedValue({ id: 'usage-1' });
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 12,
        status: OrderStatus.Completed,
        deviceId: 'device-1',
        sourceDeviceEventId: 'event-1',
        walletTransactionId: 'wallet-tx-1',
        paidAt: new Date('2026-04-29T00:00:00.000Z'),
        cafeteriaOrderItems: [makeOrderItem({ price: 12, quantity: 1 })],
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockResolvedValue({ id: 'wallet-tx-1' });

    const order = await service.createNfcCheckout(
      'CAF-001',
      'device-secret',
      {
        eventId: 'event-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
      } as any,
      'user-1',
    );

    expect(order.status).toBe(OrderStatus.Completed);
    expect(order.sourceDeviceEventId).toBe('event-1');
    expect(devicesMock.authenticateDeviceForSchool).toHaveBeenCalledWith(
      'school-1',
      'CAF-001',
      'device-secret',
      'CAFETERIA_POS',
    );
    expect(walletMock.deduct).toHaveBeenCalledTimes(1);
    expect(prismaMock.cardUsageLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventId: 'event-1',
          usageType: 'CAFETERIA_PURCHASE',
          relatedOrderId: 'order-1',
        }),
      }),
    );
  });

  it('rejects an NFC checkout when the scan came from a different device', async () => {
    const { service, walletMock, devicesMock, nfcMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockResolvedValue(makeDevice({ id: 'device-1' }));
    nfcMock.resolveNfcScanEvent.mockResolvedValue(
      makeNfcResolution({
        event: {
          id: 'event-1',
          schoolId: 'school-1',
          deviceId: 'device-other',
          deviceUid: 'gate-reader-01',
          eventType: 'NFC_SCAN',
          externalEventId: 'scan-1',
          occurredAt: new Date('2026-04-29T20:55:00.000Z'),
          receivedAt: new Date('2026-04-29T20:55:01.000Z'),
          payload: { tagUid: 'CARD-2026-0001' },
          status: 'PROCESSED',
          idempotencyKey: 'gate-reader-01:scan-1',
          errorReason: null,
          processedAt: new Date('2026-04-29T20:56:00.000Z'),
          createdAt: new Date('2026-04-29T20:55:01.000Z'),
        },
      }),
    );

    await expect(
      service.createNfcCheckout(
        'CAF-001',
        'device-secret',
        {
          eventId: 'event-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(walletMock.deduct).not.toHaveBeenCalled();
  });

  it('rejects an NFC checkout when the authenticated device is not CAFETERIA_POS', async () => {
    const { service, devicesMock, walletMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockRejectedValue(
      new ForbiddenException('Device must be of type CAFETERIA_POS'),
    );

    await expect(
      service.createNfcCheckout(
        'CAF-001',
        'device-secret',
        {
          eventId: 'event-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(walletMock.deduct).not.toHaveBeenCalled();
  });

  it('rejects an NFC checkout from a device in another school', async () => {
    const { service, devicesMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockRejectedValue(
      new ForbiddenException('Device does not belong to the current school'),
    );

    await expect(
      service.createNfcCheckout(
        'CAF-001',
        'device-secret',
        {
          eventId: 'event-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects an NFC checkout with an invalid device secret', async () => {
    const { service, devicesMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockRejectedValue(
      new UnauthorizedException('Invalid device credentials'),
    );

    await expect(
      service.createNfcCheckout(
        'CAF-001',
        'bad-secret',
        {
          eventId: 'event-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns the existing order for a duplicate NFC event checkout', async () => {
    const { service, prismaMock, walletMock, devicesMock, nfcMock } = createService();

    devicesMock.authenticateDeviceForSchool.mockResolvedValue(makeDevice());
    nfcMock.resolveNfcScanEvent.mockResolvedValue(makeNfcResolution());

    prismaMock.cafeteriaOrders.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue(
        makeOrder({
          status: OrderStatus.Completed,
          deviceId: 'device-1',
          sourceDeviceEventId: 'event-1',
          cafeteriaOrderItems: [makeOrderItem({ price: 12, quantity: 1 })],
        }),
      );
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
    prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 12 })]);
    prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
    prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 12 }));
    prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 12, quantity: 1 }));
    prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
      makeOrder({
        totalPrice: 12,
        deviceId: 'device-1',
        sourceDeviceEventId: 'event-1',
        cafeteriaOrderItems: [makeOrderItem({ price: 12, quantity: 1 })],
      }),
    );
    prismaMock.cardUsageLogs.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: 'usage-2' });
    prismaMock.cardUsageLogs.create.mockResolvedValue({ id: 'usage-2' });
    prismaMock.cafeteriaOrders.update.mockResolvedValue(
      makeOrder({
        totalPrice: 12,
        status: OrderStatus.Completed,
        deviceId: 'device-1',
        sourceDeviceEventId: 'event-1',
        walletTransactionId: 'wallet-tx-1',
        paidAt: new Date('2026-04-29T00:00:00.000Z'),
        cafeteriaOrderItems: [makeOrderItem({ price: 12, quantity: 1 })],
      }),
    );
    walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
    walletMock.deduct.mockResolvedValue({ id: 'wallet-tx-1' });

    const first = await service.createNfcCheckout(
      'CAF-001',
      'device-secret',
      {
        eventId: 'event-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
      } as any,
      'user-1',
    );

    const second = await service.createNfcCheckout(
      'CAF-001',
      'device-secret',
      {
        eventId: 'event-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
      } as any,
      'user-1',
    );

    expect(first.id).toBe(second.id);
    expect(walletMock.deduct).toHaveBeenCalledTimes(1);
    expect(prismaMock.cardUsageLogs.create).toHaveBeenCalledTimes(1);
  });
  describe('registered POS terminal (register once, no credentials per sale)', () => {
    const registeredDeviceRow = (overrides: Record<string, unknown> = {}) => ({
      id: 'device-1',
      deviceUid: 'cafeteria-pos-01',
      status: 'active',
      secretHash: 'hashed-secret',
      lastSeenAt: null,
      createdAt: new Date('2026-04-29T00:00:00.000Z'),
      ...overrides,
    });

    it('fails closed in Arabic when no terminal is registered for the school', async () => {
      const { service, prismaMock, walletMock } = createService();
      prismaMock.devices.findMany.mockResolvedValue([]);

      await expect(
        service.createPosCheckout('school-1', 'user-1', {
          studentId: 'student-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any),
      ).rejects.toThrow(/لا يوجد جهاز كافتيريا مسجل/);
      expect(prismaMock.devices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { schoolId: 'school-1', deviceType: 'CAFETERIA_POS' },
        }),
      );
      expect(walletMock.deduct).not.toHaveBeenCalled();
    });

    it('does not count an inactive or secret-less device as registered', async () => {
      const { service, prismaMock } = createService();
      prismaMock.devices.findMany.mockResolvedValue([
        registeredDeviceRow({ status: 'inactive' }),
        registeredDeviceRow({ id: 'device-2', secretHash: null }),
      ]);

      await expect(service.getPosDeviceStatus('school-1')).resolves.toEqual({
        registered: false,
        deviceUid: null,
        status: null,
        lastSeenAt: null,
      });
    });

    it('registers once via DevicesService (hashed secret) and returns the secret once', async () => {
      const { service, prismaMock, devicesMock } = createService();
      prismaMock.devices.findUnique.mockResolvedValue(null);
      devicesMock.createDevice.mockResolvedValue({
        device: makeDevice({ deviceUid: 'cafeteria-pos-01' }),
        secret: 'one-time-secret',
      });

      const result = await service.registerPosDevice('school-1', 'admin-1', ' cafeteria-pos-01 ');

      expect(devicesMock.createDevice).toHaveBeenCalledWith('school-1', 'admin-1', {
        deviceUid: 'cafeteria-pos-01',
        deviceType: 'CAFETERIA_POS',
      });
      expect(result).toEqual({
        registered: true,
        deviceUid: 'cafeteria-pos-01',
        secret: 'one-time-secret',
        alreadyRegistered: false,
      });
    });

    it('re-registering the same terminal does not re-issue a secret', async () => {
      const { service, prismaMock, devicesMock } = createService();
      prismaMock.devices.findUnique.mockResolvedValue({
        ...registeredDeviceRow(),
        schoolId: 'school-1',
        deviceType: 'CAFETERIA_POS',
      });

      const result = await service.registerPosDevice('school-1', 'admin-1', 'cafeteria-pos-01');

      expect(result.alreadyRegistered).toBe(true);
      expect(result.secret).toBeNull();
      expect(devicesMock.createDevice).not.toHaveBeenCalled();
    });

    it("rejects a device UID owned by another school (tenant isolation)", async () => {
      const { service, prismaMock, devicesMock } = createService();
      prismaMock.devices.findUnique.mockResolvedValue({
        ...registeredDeviceRow(),
        schoolId: 'school-2',
        deviceType: 'CAFETERIA_POS',
      });

      await expect(
        service.registerPosDevice('school-1', 'admin-1', 'cafeteria-pos-01'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(devicesMock.createDevice).not.toHaveBeenCalled();
    });

    it('sells by tapped card UID with the registered device linked, no credentials in the sale', async () => {
      const { service, prismaMock, walletMock } = createService();
      prismaMock.devices.findMany.mockResolvedValue([registeredDeviceRow()]);
      prismaMock.nfcTags.findFirst.mockResolvedValue({ studentId: 'student-1', status: 'ACTIVE' });
      prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-1' });
      prismaMock.cafeteriaOrders.findFirst.mockResolvedValue(null);
      prismaMock.cafeteriaItems.findMany.mockResolvedValue([makeItem({ price: 10 })]);
      prismaMock.studentRestrictions.findMany.mockResolvedValue([]);
      prismaMock.cafeteriaOrders.create.mockResolvedValue(makeOrder({ totalPrice: 10 }));
      prismaMock.cafeteriaOrderItems.create.mockResolvedValue(makeOrderItem({ price: 10, quantity: 1 }));
      prismaMock.cafeteriaOrders.findFirstOrThrow.mockResolvedValue(
        makeOrder({ totalPrice: 10, deviceId: 'device-1', cafeteriaOrderItems: [makeOrderItem({ price: 10, quantity: 1 })] }),
      );
      prismaMock.cafeteriaOrders.update.mockResolvedValue(
        makeOrder({ totalPrice: 10, status: OrderStatus.Completed, deviceId: 'device-1', walletTransactionId: 'wallet-tx-1' }),
      );
      walletMock.getWalletByStudent.mockResolvedValue({ id: 'wallet-1' });
      walletMock.deduct.mockResolvedValue({ id: 'wallet-tx-1' });

      const order = await service.createPosCheckout('school-1', 'staff-1', {
        tagUid: 'CARD-1',
        items: [{ itemId: 'item-1', quantity: 1 }],
        idempotencyKey: 'pos-1',
      } as any);

      expect(order.status).toBe(OrderStatus.Completed);
      expect(order.deviceId).toBe('device-1');
      expect(prismaMock.nfcTags.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tagUid: 'CARD-1', schoolId: 'school-1' } }),
      );
      expect(prismaMock.cafeteriaOrders.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ deviceId: 'device-1', studentId: 'student-1' }) }),
      );
    });


    it('searches POS students server-side, school-scoped and bounded', async () => {
      const { service, prismaMock } = createService();
      prismaMock.students.findMany.mockResolvedValue([
        {
          id: 'student-1',
          studentCode: 'S-100',
          users: { fullName: 'Omar Adel', nameAr: 'عمر عادل' },
          classes: { name: '1A', nameAr: '١/أ' },
        },
      ]);

      const results = await service.searchPosStudents('school-1', 'عمر');

      expect(results).toEqual([
        {
          id: 'student-1',
          fullName: 'Omar Adel',
          nameAr: 'عمر عادل',
          studentCode: 'S-100',
          className: '1A',
          classNameAr: '١/أ',
        },
      ]);
      expect(prismaMock.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ schoolId: 'school-1', isDeleted: false }),
          take: 20,
        }),
      );
      await expect(service.searchPosStudents('school-1', 'ع')).resolves.toEqual([]);
    });

    it('rejects a card from another school and a sale with both card and student', async () => {
      const { service, prismaMock } = createService();
      prismaMock.devices.findMany.mockResolvedValue([registeredDeviceRow()]);
      prismaMock.nfcTags.findFirst.mockResolvedValue(null);

      await expect(
        service.createPosCheckout('school-1', 'staff-1', {
          tagUid: 'CARD-OTHER-SCHOOL',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any),
      ).rejects.toThrow(/غير مسجلة في المدرسة الحالية/);

      await expect(
        service.createPosCheckout('school-1', 'staff-1', {
          tagUid: 'CARD-1',
          studentId: 'student-1',
          items: [{ itemId: 'item-1', quantity: 1 }],
        } as any),
      ).rejects.toThrow(/وليس الاثنين/);
    });
  });

});
