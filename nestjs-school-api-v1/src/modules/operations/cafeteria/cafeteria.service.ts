import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AttendanceLocationType,
  CafeteriaStatus,
  ItemRestrictionType,
  OrderStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { assertCurrencyMatches, resolveSchoolCurrency } from '../../../common/finance/school-currency';
import { DevicesService } from '../devices/devices.service';
import { NfcService } from '../nfc/nfc.service';
import { WalletService } from '../wallet/wallet.service';
import {
  CafeteriaItemEntity,
  CafeteriaOrderEntity,
  CafeteriaOrderItemEntity,
} from './entities';
import {
  CreateCafeteriaItemDto,
  CreateCafeteriaOrderDto,
  PosCafeteriaCheckoutDto,
  QueryCafeteriaItemsDto,
  QueryCafeteriaOrdersDto,
  RefundCafeteriaOrderDto,
  UpdateCafeteriaItemDto,
} from './dto';

type CafeteriaItemRecord = {
  id: string;
  schoolId: string;
  name: string;
  nameAr: string | null;
  price: Prisma.Decimal | number | string;
  currency: string;
  category: string | null;
  stock: number | null;
  status: CafeteriaStatus;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type CafeteriaOrderItemRecord = {
  id: string;
  schoolId: string | null;
  orderId: string | null;
  itemId: string | null;
  quantity: number | null;
  price: Prisma.Decimal | number | string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  cafeteriaItems?: CafeteriaItemRecord | null;
};

type CafeteriaOrderRecord = {
  id: string;
  schoolId: string | null;
  studentId: string | null;
  deviceId: string | null;
  sourceDeviceEventId: string | null;
  totalPrice: Prisma.Decimal | number | string | null;
  status: OrderStatus | null;
  idempotencyKey: string | null;
  note: string | null;
  walletTransactionId: string | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  refundedAt: Date | null;
  failedReason: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  cafeteriaOrderItems?: CafeteriaOrderItemRecord[];
};

@Injectable()
export class CafeteriaService {
  private readonly logger = new Logger(CafeteriaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
    private readonly devicesService: DevicesService,
    private readonly nfcService: NfcService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}

  async listItems(schoolId: string, query: QueryCafeteriaItemsDto): Promise<CafeteriaItemEntity[]> {
    const where: Prisma.CafeteriaItemsWhereInput = {
      schoolId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: { contains: query.category, mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { nameAr: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.cafeteriaItems.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return rows.map((row) => this.mapItem(row as CafeteriaItemRecord));
  }

  async getItem(schoolId: string, itemId: string): Promise<CafeteriaItemEntity> {
    const row = await this.prisma.cafeteriaItems.findFirst({
      where: { id: itemId, schoolId },
    });
    if (!row) {
      throw new NotFoundException('Cafeteria item not found');
    }
    return this.mapItem(row as CafeteriaItemRecord);
  }

  async createItem(
    schoolId: string,
    dto: CreateCafeteriaItemDto,
  ): Promise<CafeteriaItemEntity> {
    this.ensureNonNegativePrice(dto.price);
    this.ensureNonNegativeStock(dto.stock);
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    assertCurrencyMatches(currency, dto.currency);

    const row = await this.prisma.cafeteriaItems.create({
      data: {
        schoolId,
        name: dto.name,
        nameAr: dto.nameAr ?? null,
        price: new Prisma.Decimal(dto.price),
        currency,
        category: dto.category ?? null,
        stock: dto.stock ?? 0,
        status: dto.status ?? CafeteriaStatus.Available,
        imageUrl: dto.imageUrl ?? null,
      },
    });

    return this.mapItem(row as CafeteriaItemRecord);
  }

  async updateItem(
    schoolId: string,
    itemId: string,
    dto: UpdateCafeteriaItemDto,
  ): Promise<CafeteriaItemEntity> {
    await this.requireItem(schoolId, itemId);
    const currency = await resolveSchoolCurrency(this.prisma, schoolId);
    assertCurrencyMatches(currency, dto.currency);

    if (dto.price !== undefined) {
      this.ensureNonNegativePrice(dto.price);
    }
    if (dto.stock !== undefined) {
      this.ensureNonNegativeStock(dto.stock);
    }

    const row = await this.prisma.cafeteriaItems.update({
      where: { id: itemId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr } : {}),
        ...(dto.price !== undefined ? { price: new Prisma.Decimal(dto.price) } : {}),
        ...(dto.currency !== undefined ? { currency } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.stock !== undefined ? { stock: dto.stock } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
      },
    });

    return this.mapItem(row as CafeteriaItemRecord);
  }

  async activateItem(schoolId: string, itemId: string): Promise<CafeteriaItemEntity> {
    const row = await this.prisma.cafeteriaItems.update({
      where: { id: (await this.requireItem(schoolId, itemId)).id },
      data: { status: CafeteriaStatus.Available },
    });
    return this.mapItem(row as CafeteriaItemRecord);
  }

  async deactivateItem(schoolId: string, itemId: string): Promise<CafeteriaItemEntity> {
    const row = await this.prisma.cafeteriaItems.update({
      where: { id: (await this.requireItem(schoolId, itemId)).id },
      data: { status: CafeteriaStatus.Unavailable },
    });
    return this.mapItem(row as CafeteriaItemRecord);
  }

  async listOrders(schoolId: string, query: QueryCafeteriaOrdersDto): Promise<CafeteriaOrderEntity[]> {
    const where: Prisma.CafeteriaOrdersWhereInput = {
      schoolId,
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            createdAt: {
              ...(query.dateFrom ? { gte: this.startOfDay(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: this.endOfDay(query.dateTo) } : {}),
            },
          }
        : {}),
    };

    const rows = await this.prisma.cafeteriaOrders.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        cafeteriaOrderItems: {
          include: { cafeteriaItems: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return rows.map((row) => this.mapOrder(row as CafeteriaOrderRecord));
  }

  async getOrder(schoolId: string, orderId: string): Promise<CafeteriaOrderEntity> {
    const row = await this.findOrderOrThrow(schoolId, orderId);
    return this.mapOrder(row);
  }

  async listOrderItems(schoolId: string, orderId: string): Promise<CafeteriaOrderItemEntity[]> {
    await this.findOrderOrThrow(schoolId, orderId);
    const rows = await this.prisma.cafeteriaOrderItems.findMany({
      where: { schoolId, orderId },
      orderBy: { createdAt: 'asc' },
      include: { cafeteriaItems: true },
    });

    return rows.map((row) => this.mapOrderItem(row as CafeteriaOrderItemRecord));
  }

  async createOrder(
    schoolId: string,
    userId: string | undefined,
    dto: CreateCafeteriaOrderDto,
    options?: { deviceId?: string | null },
  ): Promise<CafeteriaOrderEntity> {
    const student = await this.prisma.students.findFirst({
      where: { id: dto.studentId, schoolId, isDeleted: false },
      select: { id: true, schoolId: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found in current school');
    }

    const idempotencyKey = this.normalizeIdempotencyKey(dto.idempotencyKey);
    if (idempotencyKey) {
      const existing = await this.findOrderByIdempotencyKey(schoolId, idempotencyKey);
      if (existing) {
        return this.mapOrder(existing);
      }
    }

    const normalizedItems = this.normalizeOrderItems(dto.items);
    const itemIds = Array.from(new Set(normalizedItems.map((entry) => entry.itemId)));
    const itemRows = (await this.prisma.cafeteriaItems.findMany({
      where: {
        id: { in: itemIds },
        schoolId,
      },
    })) as CafeteriaItemRecord[];

    if (itemRows.length !== itemIds.length) {
      throw new NotFoundException('One or more cafeteria items were not found in the current school');
    }

    const itemMap = new Map(itemRows.map((item) => [item.id, item]));
    for (const entry of normalizedItems) {
      const item = itemMap.get(entry.itemId);
      if (!item) {
        throw new NotFoundException('Cafeteria item not found');
      }
      if (item.status !== CafeteriaStatus.Available) {
        throw new ConflictException(`Cafeteria item ${item.name} is unavailable`);
      }
      this.ensureNonNegativePrice(this.toNumber(item.price));
    }

    const blockedRestrictions = (await this.prisma.studentRestrictions.findMany({
      where: {
        schoolId,
        studentId: dto.studentId,
        itemId: { in: itemIds },
        restrictionType: ItemRestrictionType.BlackList,
      },
      select: { itemId: true, restrictionType: true },
    })) as Array<{ itemId: string; restrictionType: ItemRestrictionType }>;

    if (blockedRestrictions.length > 0) {
      throw new ForbiddenException('Student is restricted from purchasing one or more cafeteria items');
    }

    const lineItems = normalizedItems.map((entry) => {
      const item = itemMap.get(entry.itemId)!;
      const unitPrice = this.toNumber(item.price);
      return {
        itemId: item.id,
        quantity: entry.quantity,
        unitPrice,
        lineTotal: unitPrice * entry.quantity,
      };
    });
    const total = lineItems.reduce((sum, line) => sum + line.lineTotal, 0);

    let order = await this.createPendingOrder({
      schoolId,
      studentId: dto.studentId,
      total,
      note: dto.note ?? null,
      idempotencyKey,
      deviceId: options?.deviceId ?? null,
      lineItems,
    });

    if (total <= 0) {
      order = await this.prisma.cafeteriaOrders.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.Completed,
          paidAt: new Date(),
          failedReason: null,
        },
        include: {
          cafeteriaOrderItems: {
            include: { cafeteriaItems: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }) as CafeteriaOrderRecord;

      return this.mapOrder(order);
    }

    const wallet = await this.walletService.getWalletByStudent(schoolId, dto.studentId);
    const paymentIdempotencyKey = `cafeteria-order:${order.id}`;

    try {
      const walletTx = await this.walletService.deduct(
        schoolId,
        wallet.id,
        {
          amount: total,
          note: dto.note ?? `Cafeteria order ${order.id}`,
          idempotencyKey: paymentIdempotencyKey,
        } as any,
        userId,
      );

      try {
        order = await this.prisma.cafeteriaOrders.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.Completed,
            walletTransactionId: walletTx.id,
            paidAt: new Date(),
            failedReason: null,
          },
          include: {
            cafeteriaOrderItems: {
              include: { cafeteriaItems: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        }) as CafeteriaOrderRecord;
      } catch (completionError) {
        this.logger.error(
          `Cafeteria order ${order.id} completed wallet deduction but failed to finalize order. Attempting refund.`,
          completionError as Error,
        );
        try {
          await this.walletService.refundTransaction(
            schoolId,
            walletTx.id,
            { reason: 'Cafeteria order completion failed after wallet deduction' },
            userId,
          );
        } catch (refundError) {
          this.logger.error(
            `Failed to refund wallet transaction ${walletTx.id} after cafeteria order completion failure.`,
            refundError as Error,
          );
        }

        await this.markOrderFailed(order.id, 'Order completion failed after wallet deduction');
        throw completionError;
      }
    } catch (error) {
      await this.markOrderFailed(order.id, this.extractErrorMessage(error));
      throw error;
    }

    return this.mapOrder(order);
  }

  // =========================================================================
  // REGISTERED POS TERMINAL (register once, sell without typing credentials)
  // =========================================================================

  /**
   * The school's registered cafeteria terminal, if any. A device counts
   * as registered only when it belongs to this school, is a CAFETERIA_POS,
   * is active, and has a stored secret hash (set at one-time registration).
   */
  async getPosDeviceStatus(schoolId: string): Promise<{
    registered: boolean;
    deviceUid: string | null;
    status: string | null;
    lastSeenAt: string | null;
  }> {
    const device = await this.findRegisteredPosDevice(schoolId);
    if (!device) {
      return { registered: false, deviceUid: null, status: null, lastSeenAt: null };
    }
    return {
      registered: true,
      deviceUid: device.deviceUid,
      status: 'ACTIVE',
      lastSeenAt: device.lastSeenAt ? new Date(device.lastSeenAt).toISOString() : null,
    };
  }

  /**
   * One-time registration of the cafeteria terminal for this school.
   * Delegates to DevicesService, which generates the secret and stores
   * only its hash; the plaintext secret is returned once here so the
   * physical reader can be configured and is never typed at sale time.
   * Re-registering the same terminal is a no-op status reply (no secret
   * is re-issued); a UID owned by another school/type fails closed.
   */
  async registerPosDevice(
    schoolId: string,
    userId: string | undefined,
    deviceUid: string,
  ): Promise<{
    registered: boolean;
    deviceUid: string;
    secret: string | null;
    alreadyRegistered: boolean;
  }> {
    const uid = deviceUid.trim();
    if (uid.length < 2) {
      throw new BadRequestException('أدخل اسمًا/كودًا لجهاز الكافتيريا (حرفان على الأقل)');
    }

    const existing = await this.prisma.devices.findUnique({ where: { deviceUid: uid } });
    if (existing) {
      const isOurs =
        existing.schoolId === schoolId &&
        (existing.deviceType ?? '').trim().toUpperCase() === 'CAFETERIA_POS';
      if (!isOurs) {
        throw new ConflictException(
          'كود الجهاز هذا مسجل بالفعل لجهاز آخر. اختر كودًا مختلفًا لجهاز الكافتيريا.',
        );
      }
      if (!existing.secretHash || (existing.status ?? 'active').trim().toLowerCase() !== 'active') {
        throw new ConflictException(
          'جهاز الكافتيريا مسجل لكنه غير مفعّل. فعّله من إعدادات الأجهزة أو أعد تدوير سرّه.',
        );
      }
      return { registered: true, deviceUid: uid, secret: null, alreadyRegistered: true };
    }

    const provisioned = await this.devicesService.createDevice(schoolId, userId, {
      deviceUid: uid,
      deviceType: 'CAFETERIA_POS',
    } as Parameters<DevicesService['createDevice']>[2]);

    return {
      registered: true,
      deviceUid: uid,
      secret: provisioned.secret,
      alreadyRegistered: false,
    };
  }

  /**
   * Staff POS sale: authenticated user + school scope from the session,
   * terminal verified server-side (registered/active/hashed secret for
   * this school), student by tapped card UID or combobox selection.
   * Fails closed with an Arabic message when no terminal is registered.
   * The public device-event checkout (createNfcCheckout) is unchanged
   * for readers that push signed scan events themselves.
   */
  async createPosCheckout(
    schoolId: string,
    userId: string | undefined,
    dto: PosCafeteriaCheckoutDto,
  ): Promise<CafeteriaOrderEntity> {
    const device = await this.findRegisteredPosDevice(schoolId);
    if (!device) {
      throw new ForbiddenException(
        'لا يوجد جهاز كافتيريا مسجل ومفعّل لهذه المدرسة. سجّل الجهاز مرة واحدة من إعدادات نقطة البيع قبل البيع.',
      );
    }

    const studentId = dto.studentId?.trim() || null;
    const tagUid = dto.tagUid?.trim() || null;
    if (Boolean(studentId) === Boolean(tagUid)) {
      throw new BadRequestException('مرّر بطاقة الطالب أو اختر الطالب من البحث، وليس الاثنين معًا.');
    }

    let resolvedStudentId = studentId;
    if (tagUid) {
      const tag = await this.prisma.nfcTags.findFirst({
        where: { tagUid, schoolId },
        select: { studentId: true, status: true },
      });
      if (!tag) {
        throw new NotFoundException('هذه البطاقة غير مسجلة في المدرسة الحالية.');
      }
      if ((tag.status ?? '').trim().toUpperCase() !== 'ACTIVE' || !tag.studentId) {
        throw new ConflictException('هذه البطاقة غير مفعّلة أو غير مرتبطة بطالب.');
      }
      resolvedStudentId = tag.studentId;
    }

    return this.createOrder(
      schoolId,
      userId,
      {
        studentId: resolvedStudentId as string,
        items: dto.items,
        idempotencyKey: dto.idempotencyKey,
        note: tagUid
          ? `POS checkout via ${device.deviceUid} (card tap)`
          : `POS checkout via ${device.deviceUid} (student search)`,
      },
      { deviceId: device.id },
    );
  }


  /**
   * Server-side student search for the POS combobox (name or student
   * code), school-scoped and bounded — the cashier never scrolls a
   * capped full list. Lives under cafeteria so CafeteriaStaff can use
   * it without broad student-list access.
   */
  async searchPosStudents(
    schoolId: string,
    search: string,
  ): Promise<
    Array<{
      id: string;
      fullName: string | null;
      nameAr: string | null;
      studentCode: string;
      className: string | null;
      classNameAr: string | null;
    }>
  > {
    const term = search.trim();
    if (term.length < 2) {
      return [];
    }
    const rows = await this.prisma.students.findMany({
      where: {
        schoolId,
        isDeleted: false,
        OR: [
          { studentCode: { contains: term, mode: 'insensitive' } },
          { users: { fullName: { contains: term, mode: 'insensitive' } } },
          { users: { nameAr: { contains: term, mode: 'insensitive' } } },
        ],
      },
      select: {
        id: true,
        studentCode: true,
        users: { select: { fullName: true, nameAr: true } },
        classes: { select: { name: true, nameAr: true } },
      },
      orderBy: { studentCode: 'asc' },
      take: 20,
    });
    return rows.map((row) => ({
      id: row.id,
      fullName: row.users?.fullName ?? null,
      nameAr: row.users?.nameAr ?? null,
      studentCode: row.studentCode,
      className: row.classes?.name ?? null,
      classNameAr: row.classes?.nameAr ?? null,
    }));
  }

  private async findRegisteredPosDevice(schoolId: string): Promise<{
    id: string;
    deviceUid: string;
    lastSeenAt: Date | null;
  } | null> {
    const devices = await this.prisma.devices.findMany({
      where: { schoolId, deviceType: 'CAFETERIA_POS' },
      select: {
        id: true,
        deviceUid: true,
        status: true,
        secretHash: true,
        lastSeenAt: true,
        createdAt: true,
      },
      orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'desc' }],
    });

    const active = devices.find(
      (device) =>
        Boolean(device.secretHash) &&
        (device.status ?? 'active').trim().toLowerCase() === 'active',
    );
    return active
      ? { id: active.id, deviceUid: active.deviceUid, lastSeenAt: active.lastSeenAt ?? null }
      : null;
  }


  async createNfcCheckout(
    deviceUid: string,
    secret: string,
    dto: { eventId: string; items: CreateCafeteriaOrderDto['items']; idempotencyKey?: string | null },
    userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    // Public device endpoint: resolve + authenticate the device under a
    // narrow system scope (unique deviceUid, secret verified inside),
    // then run the whole checkout scoped to the device's school.
    const authenticate = async () => {
      const deviceRecord = await this.prisma.devices.findUnique({
        where: { deviceUid: deviceUid.trim() },
        select: { schoolId: true },
      });

      if (!deviceRecord?.schoolId) {
        throw new ForbiddenException('Device does not belong to a school');
      }

      return this.devicesService.authenticateDeviceForSchool(
        deviceRecord.schoolId,
        deviceUid,
        secret,
        'CAFETERIA_POS',
      );
    };
    const device = this.tenantContext
      ? await this.tenantContext.runAsSystem(
          authenticate,
          'cafeteria POS device authentication by unique deviceUid',
        )
      : await authenticate();
    const schoolId = device.schoolId as string;

    if (this.tenantContext) {
      return this.tenantContext.run(schoolId, () =>
        this.createNfcCheckoutInternal(device, dto, userId),
      );
    }
    return this.createNfcCheckoutInternal(device, dto, userId);
  }

  private async createNfcCheckoutInternal(
    device: { id: string; schoolId: string | null; deviceUid: string },
    dto: { eventId: string; items: CreateCafeteriaOrderDto['items']; idempotencyKey?: string | null },
    userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    const schoolId = device.schoolId as string;

    const resolution = await this.nfcService.resolveNfcScanEvent(schoolId, dto.eventId, {
      retry: false,
      userId,
    });

    if (resolution.status !== 'PROCESSED' || !resolution.student || !resolution.tag) {
      throw new ConflictException(resolution.errorReason ?? 'Unable to resolve NFC scan for checkout');
    }

    const resolvedEventDeviceId = resolution.event?.deviceId ?? null;
    if (resolvedEventDeviceId !== device.id) {
      throw new ForbiddenException('NFC scan event was not captured by the authenticated cafeteria POS device');
    }

    const existing = await this.findOrderBySourceDeviceEventId(schoolId, dto.eventId);
    if (existing) {
      await this.recordCardUsageLog(this.prisma, {
        schoolId,
        eventId: dto.eventId,
        deviceId: device.id,
        studentId: resolution.student.id,
        tagId: resolution.tag.id,
        tagUid: resolution.tag.tagUid,
        usageType: 'CAFETERIA_PURCHASE',
        locationType: AttendanceLocationType.Cafeteria,
        locationName: this.extractReaderLocation((resolution.event?.payload ?? {}) as Prisma.JsonValue),
        occurredAt: resolution.event?.occurredAt ? new Date(resolution.event.occurredAt) : new Date(),
        relatedOrderId: existing.id,
        payloadSnapshot: (resolution.event?.payload ?? null) as Prisma.JsonValue,
      });

      return this.mapOrder(existing);
    }

    const idempotencyKey =
      this.normalizeIdempotencyKey(dto.idempotencyKey ?? undefined) ?? `nfc-checkout:${dto.eventId}`;
    const normalizedItems = this.normalizeOrderItems(dto.items);
    const itemIds = Array.from(new Set(normalizedItems.map((entry) => entry.itemId)));
    const itemRows = (await this.prisma.cafeteriaItems.findMany({
      where: {
        id: { in: itemIds },
        schoolId,
      },
    })) as CafeteriaItemRecord[];

    if (itemRows.length !== itemIds.length) {
      throw new NotFoundException('One or more cafeteria items were not found in the current school');
    }

    const itemMap = new Map(itemRows.map((item) => [item.id, item]));
    for (const entry of normalizedItems) {
      const item = itemMap.get(entry.itemId);
      if (!item) {
        throw new NotFoundException('Cafeteria item not found');
      }
      if (item.status !== CafeteriaStatus.Available) {
        throw new ConflictException(`Cafeteria item ${item.name} is unavailable`);
      }
      this.ensureNonNegativePrice(this.toNumber(item.price));
    }

    const blockedRestrictions = (await this.prisma.studentRestrictions.findMany({
      where: {
        schoolId,
        studentId: resolution.student.id,
        itemId: { in: itemIds },
        restrictionType: ItemRestrictionType.BlackList,
      },
      select: { itemId: true, restrictionType: true },
    })) as Array<{ itemId: string; restrictionType: ItemRestrictionType }>;

    if (blockedRestrictions.length > 0) {
      throw new ForbiddenException('Student is restricted from purchasing one or more cafeteria items');
    }

    const lineItems = normalizedItems.map((entry) => {
      const item = itemMap.get(entry.itemId)!;
      const unitPrice = this.toNumber(item.price);
      return {
        itemId: item.id,
        quantity: entry.quantity,
        unitPrice,
        lineTotal: unitPrice * entry.quantity,
      };
    });
    const total = lineItems.reduce((sum, line) => sum + line.lineTotal, 0);

    if (!resolution.tag || !resolution.student) {
      throw new ConflictException('Resolved NFC scan is missing tag or student information');
    }

    const resolvedTag = resolution.tag;
    const resolvedStudent = resolution.student;

    let order = await this.createPendingOrder({
      schoolId,
      studentId: resolvedStudent.id,
      total,
      note: `NFC checkout via ${device.deviceUid}`,
      idempotencyKey,
      deviceId: device.id,
      sourceDeviceEventId: dto.eventId,
      lineItems,
    });

    const wallet = await this.walletService.getWalletByStudent(schoolId, resolvedStudent.id);
    const paymentIdempotencyKey = dto.idempotencyKey
      ? `cafeteria-nfc:${dto.eventId}:${dto.idempotencyKey}`
      : `cafeteria-nfc:${dto.eventId}`;

    try {
      const walletTx = await this.walletService.deduct(
        schoolId,
        wallet.id,
        {
          amount: total,
          note: `NFC cafeteria checkout ${order.id}`,
          idempotencyKey: paymentIdempotencyKey,
        } as any,
        userId,
      );

      try {
        order = await this.prisma.$transaction(async (tx) => {
          const updatedOrder = (await tx.cafeteriaOrders.update({
            where: { id: order.id },
            data: {
              status: OrderStatus.Completed,
              deviceId: device.id,
              sourceDeviceEventId: dto.eventId,
              walletTransactionId: walletTx.id,
              paidAt: new Date(),
              failedReason: null,
            },
            include: {
              cafeteriaOrderItems: {
                include: { cafeteriaItems: true },
                orderBy: { createdAt: 'asc' },
              },
            },
          })) as CafeteriaOrderRecord;

          await this.recordCardUsageLog(tx, {
            schoolId,
            eventId: dto.eventId,
            deviceId: device.id,
            studentId: resolvedStudent.id,
            tagId: resolvedTag.id,
            tagUid: resolvedTag.tagUid,
            usageType: 'CAFETERIA_PURCHASE',
            locationType: AttendanceLocationType.Cafeteria,
            locationName: this.extractReaderLocation((resolution.event?.payload ?? {}) as Prisma.JsonValue) ?? device.deviceUid,
            occurredAt: resolution.event?.occurredAt ? new Date(resolution.event.occurredAt) : new Date(),
            relatedOrderId: updatedOrder.id,
            payloadSnapshot: (resolution.event?.payload ?? null) as Prisma.JsonValue,
          });

          return updatedOrder;
        }) as CafeteriaOrderRecord;
      } catch (completionError) {
        this.logger.error(
          `NFC cafeteria checkout ${order.id} completed wallet deduction but failed to finalize order. Attempting refund.`,
          completionError as Error,
        );
        try {
          await this.walletService.refundTransaction(
            schoolId,
            walletTx.id,
            { reason: 'NFC cafeteria checkout completion failed after wallet deduction' },
            userId,
          );
        } catch (refundError) {
          this.logger.error(
            `Failed to refund wallet transaction ${walletTx.id} after NFC cafeteria checkout failure.`,
            refundError as Error,
          );
        }

        await this.markOrderFailed(order.id, 'NFC checkout completion failed after wallet deduction');
        throw completionError;
      }
    } catch (error) {
      await this.markOrderFailed(order.id, this.extractErrorMessage(error));
      throw error;
    }

    return this.mapOrder(order);
  }

  async refundOrder(
    schoolId: string,
    orderId: string,
    userId: string | undefined,
    dto: RefundCafeteriaOrderDto,
  ): Promise<CafeteriaOrderEntity> {
    const order = await this.findOrderOrThrow(schoolId, orderId);

    if (order.status === OrderStatus.Refunded || order.status === OrderStatus.Canceled) {
      return this.mapOrder(order);
    }

    if (order.status === OrderStatus.Pending) {
      const updated = await this.prisma.cafeteriaOrders.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.Canceled,
          cancelledAt: new Date(),
          failedReason: null,
        },
        include: {
          cafeteriaOrderItems: {
            include: { cafeteriaItems: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }) as CafeteriaOrderRecord;

      return this.mapOrder(updated);
    }

    if (!order.walletTransactionId) {
      if (this.toNumber(order.totalPrice) <= 0) {
        const updated = await this.prisma.cafeteriaOrders.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.Refunded,
            refundedAt: new Date(),
          },
          include: {
            cafeteriaOrderItems: {
              include: { cafeteriaItems: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        }) as CafeteriaOrderRecord;
        return this.mapOrder(updated);
      }

      throw new ConflictException('Paid cafeteria order does not have a wallet transaction to refund');
    }

    await this.walletService.refundTransaction(
      schoolId,
      order.walletTransactionId,
      {
        reason: dto.reason ?? 'Cafeteria order refund',
      },
      userId,
    );

    try {
      const updated = (await this.prisma.cafeteriaOrders.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.Refunded,
          refundedAt: new Date(),
          failedReason: null,
        },
        include: {
          cafeteriaOrderItems: {
            include: { cafeteriaItems: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      })) as CafeteriaOrderRecord;

      return this.mapOrder(updated);
      } catch (error) {
        this.logger.error(
          `Failed to finalize cafeteria order ${order.id} refund after wallet reversal; attempting compensation.`,
          error as Error,
        );

      try {
        if (!order.studentId) {
          throw new ConflictException('Cafeteria order is missing a student link for refund compensation');
        }
        const wallet = await this.walletService.getWalletByStudent(schoolId, order.studentId);
        await this.walletService.deduct(
          schoolId,
          wallet.id,
          {
            amount: this.toNumber(order.totalPrice),
            note: `Refund compensation for cafeteria order ${order.id}`,
            idempotencyKey: `cafeteria-refund-compensation:${order.id}`,
          } as any,
          userId,
        );
      } catch (compensationError) {
        this.logger.error(
          `Failed to compensate wallet after cafeteria refund finalization failure for order ${order.id}.`,
          compensationError as Error,
        );
        await this.markRefundCompensationIssue(
          order.id,
          this.extractErrorMessage(compensationError),
        );
      }

      throw error;
    }
  }

  private async createPendingOrder(params: {
    schoolId: string;
    studentId: string;
    total: number;
    note: string | null;
    idempotencyKey: string | null;
    deviceId?: string | null;
    sourceDeviceEventId?: string | null;
    lineItems: Array<{ itemId: string; quantity: number; unitPrice: number; lineTotal: number }>;
  }): Promise<CafeteriaOrderRecord> {
    const { schoolId, studentId, total, note, idempotencyKey, deviceId, sourceDeviceEventId, lineItems } = params;
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        if (idempotencyKey) {
          const duplicate = await tx.cafeteriaOrders.findFirst({
            where: { schoolId, idempotencyKey },
            include: {
              cafeteriaOrderItems: {
                include: { cafeteriaItems: true },
                orderBy: { createdAt: 'asc' },
              },
            },
          });
          if (duplicate) {
            return duplicate as CafeteriaOrderRecord;
          }
        }

        const order = await tx.cafeteriaOrders.create({
          data: {
            schoolId,
            studentId,
            deviceId: deviceId ?? null,
            sourceDeviceEventId: sourceDeviceEventId ?? null,
            totalPrice: new Prisma.Decimal(total),
            status: OrderStatus.Pending,
            idempotencyKey,
            note,
          },
        });

        for (const line of lineItems) {
          await tx.cafeteriaOrderItems.create({
            data: {
              schoolId,
              orderId: order.id,
              itemId: line.itemId,
              quantity: line.quantity,
              price: new Prisma.Decimal(line.unitPrice),
            },
          });
        }

        return tx.cafeteriaOrders.findFirstOrThrow({
          where: { id: order.id },
          include: {
            cafeteriaOrderItems: {
              include: { cafeteriaItems: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        }) as Promise<CafeteriaOrderRecord>;
      });

      return created;
    } catch (error) {
      if (idempotencyKey) {
        const existing = await this.findOrderByIdempotencyKey(schoolId, idempotencyKey);
        if (existing) {
          return existing;
        }
      }
      throw error;
    }
  }

  private async findOrderBySourceDeviceEventId(
    schoolId: string,
    sourceDeviceEventId: string,
  ): Promise<CafeteriaOrderRecord | null> {
    return (await this.prisma.cafeteriaOrders.findFirst({
      where: { schoolId, sourceDeviceEventId },
      include: {
        cafeteriaOrderItems: {
          include: { cafeteriaItems: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    })) as CafeteriaOrderRecord | null;
  }

  private async markOrderFailed(orderId: string, reason: string): Promise<void> {
    try {
      await this.prisma.cafeteriaOrders.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.Failed,
          failedReason: reason,
        },
      });
    } catch (error) {
      this.logger.warn(`Failed to mark cafeteria order ${orderId} as failed: ${this.extractErrorMessage(error)}`);
    }
  }

  private async markRefundCompensationIssue(orderId: string, reason: string): Promise<void> {
    try {
      await this.prisma.cafeteriaOrders.update({
        where: { id: orderId },
        data: {
          failedReason: `REFUND_COMPENSATION_FAILED: ${reason}`,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to mark cafeteria order ${orderId} with refund compensation issue: ${this.extractErrorMessage(error)}`,
      );
    }
  }

  private async requireItem(schoolId: string, itemId: string): Promise<CafeteriaItemRecord> {
    const row = (await this.prisma.cafeteriaItems.findFirst({
      where: { id: itemId, schoolId },
    })) as CafeteriaItemRecord | null;

    if (!row) {
      throw new NotFoundException('Cafeteria item not found');
    }

    return row;
  }

  private async findOrderOrThrow(schoolId: string, orderId: string): Promise<CafeteriaOrderRecord> {
    const row = (await this.prisma.cafeteriaOrders.findFirst({
      where: { id: orderId, schoolId },
      include: {
        cafeteriaOrderItems: {
          include: { cafeteriaItems: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    })) as CafeteriaOrderRecord | null;

    if (!row) {
      throw new NotFoundException('Cafeteria order not found');
    }

    return row;
  }

  private async findOrderByIdempotencyKey(
    schoolId: string,
    idempotencyKey: string,
  ): Promise<CafeteriaOrderRecord | null> {
    return (await this.prisma.cafeteriaOrders.findFirst({
      where: { schoolId, idempotencyKey },
      include: {
        cafeteriaOrderItems: {
          include: { cafeteriaItems: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    })) as CafeteriaOrderRecord | null;
  }

  private mapItem(row: CafeteriaItemRecord): CafeteriaItemEntity {
    return {
      id: row.id,
      schoolId: row.schoolId,
      name: row.name,
      nameAr: row.nameAr,
      price: this.toNumber(row.price),
      currency: row.currency,
      category: row.category,
      stock: row.stock,
      status: row.status,
      imageUrl: row.imageUrl,
      createdAt: row.createdAt?.toISOString(),
      updatedAt: row.updatedAt?.toISOString(),
    };
  }

  private mapOrderItem(row: CafeteriaOrderItemRecord): CafeteriaOrderItemEntity {
    return {
      id: row.id,
      schoolId: row.schoolId ?? '',
      orderId: row.orderId ?? '',
      itemId: row.itemId ?? '',
      quantity: row.quantity ?? 0,
      price: this.toNumber(row.price),
      item: row.cafeteriaItems ? this.mapItem(row.cafeteriaItems) : undefined,
      createdAt: row.createdAt?.toISOString() ?? '',
      updatedAt: row.updatedAt?.toISOString() ?? '',
    };
  }

  private mapOrder(row: CafeteriaOrderRecord): CafeteriaOrderEntity {
    return {
      id: row.id,
      schoolId: row.schoolId,
      studentId: row.studentId,
      deviceId: row.deviceId,
      sourceDeviceEventId: row.sourceDeviceEventId,
      totalPrice: this.toNumber(row.totalPrice),
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      note: row.note,
      walletTransactionId: row.walletTransactionId,
      paidAt: row.paidAt?.toISOString() ?? null,
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
      refundedAt: row.refundedAt?.toISOString() ?? null,
      failedReason: row.failedReason,
      items: row.cafeteriaOrderItems?.map((item) => this.mapOrderItem(item)) ?? [],
      createdAt: row.createdAt?.toISOString() ?? null,
      updatedAt: row.updatedAt?.toISOString() ?? null,
    };
  }

  private normalizeOrderItems(items: CreateCafeteriaOrderDto['items']) {
    if (!items?.length) {
      throw new ConflictException('At least one cafeteria item is required');
    }

    return items.map((item) => {
      this.ensurePositiveInteger(item.quantity, 'quantity');
      return {
        itemId: item.itemId,
        quantity: item.quantity,
      };
    });
  }

  private ensurePositiveInteger(value: number, fieldName: string): void {
    if (!Number.isInteger(value) || value <= 0) {
      throw new ConflictException(`${fieldName} must be a positive integer`);
    }
  }

  private ensureNonNegativePrice(value: number): void {
    if (Number.isNaN(value) || value < 0) {
      throw new ConflictException('Item price cannot be negative');
    }
  }

  private ensureNonNegativeStock(value?: number | null): void {
    if (value === undefined || value === null) {
      return;
    }
    if (!Number.isInteger(value) || value < 0) {
      throw new ConflictException('Stock cannot be negative');
    }
  }

  private normalizeIdempotencyKey(value?: string): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private toNumber(value: Prisma.Decimal | number | string | null | undefined): number {
    if (value === null || value === undefined) {
      return 0;
    }

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      return Number(value);
    }

    return value.toNumber();
  }

  private startOfDay(value: Date): Date {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private endOfDay(value: Date): Date {
    const date = new Date(value);
    date.setHours(23, 59, 59, 999);
    return date;
  }

  private normalizeJsonObject(value: Prisma.JsonValue): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }

    return {};
  }

  private extractReaderLocation(payload: Prisma.JsonValue): string | null {
    const record = this.normalizeJsonObject(payload);
    const direct = typeof record.readerLocation === 'string' ? record.readerLocation.trim() : '';
    if (direct) {
      return direct;
    }

    const locationName = typeof record.locationName === 'string' ? record.locationName.trim() : '';
    if (locationName) {
      return locationName;
    }

    const metadata = record.metadata;
    if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
      const metadataRecord = metadata as Record<string, unknown>;
      const nestedReaderLocation =
        typeof metadataRecord.readerLocation === 'string' ? metadataRecord.readerLocation.trim() : '';
      if (nestedReaderLocation) {
        return nestedReaderLocation;
      }

      const nestedLocationName =
        typeof metadataRecord.locationName === 'string' ? metadataRecord.locationName.trim() : '';
      if (nestedLocationName) {
        return nestedLocationName;
      }
    }

    return null;
  }

  private async recordCardUsageLog(
    client: PrismaService | Prisma.TransactionClient,
    params: {
      schoolId: string;
      eventId: string;
      deviceId: string;
      studentId: string;
      tagId: string;
      tagUid: string;
      usageType: 'GATE_ENTRY' | 'GATE_EXIT' | 'CAFETERIA_PURCHASE';
      locationType: AttendanceLocationType;
      locationId?: string | null;
      locationName?: string | null;
      occurredAt: Date;
      relatedAttendanceId?: string | null;
      relatedOrderId?: string | null;
      payloadSnapshot?: Prisma.JsonValue | null;
    },
  ): Promise<void> {
    try {
      const auditClient = client as PrismaService & {
        cardUsageLogs: {
          findUnique(args: { where: { eventId: string } }): Promise<{ id: string } | null>;
          create(args: { data: Record<string, unknown> }): Promise<unknown>;
        };
      };

      const existing = await auditClient.cardUsageLogs.findUnique({
        where: { eventId: params.eventId },
      });
      if (existing) {
        return;
      }

      await auditClient.cardUsageLogs.create({
        data: {
          schoolId: params.schoolId,
          eventId: params.eventId,
          deviceId: params.deviceId,
          studentId: params.studentId,
          tagId: params.tagId,
          tagUid: params.tagUid,
          usageType: params.usageType,
          locationType: params.locationType,
          locationId: params.locationId ?? null,
          locationName: params.locationName ?? null,
          occurredAt: params.occurredAt,
          relatedAttendanceId: params.relatedAttendanceId ?? null,
          relatedOrderId: params.relatedOrderId ?? null,
          payloadSnapshot: params.payloadSnapshot ?? null,
          createdAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to store cafeteria card usage log for event ${params.eventId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return 'Unknown cafeteria error';
  }
}
