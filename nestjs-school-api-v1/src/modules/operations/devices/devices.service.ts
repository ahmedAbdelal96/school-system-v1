import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  Logger,
  Optional,
} from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { Prisma, DeviceEvents, Devices } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import {
  CreateDeviceDto,
  DEVICE_STATUSES,
  DEVICE_TYPES,
  DeviceStatus,
  DeviceType,
  DEVICE_EVENT_STATUSES,
  DEVICE_EVENT_TYPES,
  DeviceEventStatus as DeviceEventStatusDto,
  DeviceEventType,
  IngestDeviceEventDto,
  QueryDeviceEventsDto,
  QueryDevicesDto,
  UpdateDeviceDto,
} from './dto';
import {
  DeviceEntity,
  DeviceEventEntity,
  DeviceHeartbeatResponseEntity,
  DeviceProvisioningResponseEntity,
} from './entities';

type DeviceWithTimestamps = Devices & {
  deviceType?: string | null;
  secretRotatedAt?: Date | null;
  lastSeenAt?: Date | null;
  lastOnline?: Date | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

type DeviceEventWithRelations = DeviceEvents & {
  device?: {
    deviceUid: string;
  } | null;
};

@Injectable()
export class DevicesService {
  private readonly logger = new Logger(DevicesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}

  private runSystem<T>(callback: () => Promise<T>, reason: string): Promise<T> {
    return this.tenantContext ? this.tenantContext.runAsSystem(callback, reason) : callback();
  }

  private runSchool<T>(schoolId: string, callback: () => Promise<T>): Promise<T> {
    return this.tenantContext ? this.tenantContext.run(schoolId, callback) : callback();
  }

  async listDevices(schoolId: string, query: QueryDevicesDto): Promise<DeviceEntity[]> {
    const where: Prisma.DevicesWhereInput = {
      schoolId,
      ...(query.status ? { status: this.toStorageStatus(query.status) } : {}),
      ...(query.deviceType ? { deviceType: this.normalizeDeviceType(query.deviceType) } : {}),
      ...(query.locationType ? { locationType: query.locationType } : {}),
      ...(query.q
        ? {
            deviceUid: {
              contains: query.q.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const devices = await this.prisma.devices.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { deviceUid: 'asc' }],
    });

    return devices.map((device) => this.mapDevice(device as DeviceWithTimestamps));
  }

  async getDeviceById(schoolId: string, id: string): Promise<DeviceEntity> {
    const device = await this.prisma.devices.findFirst({
      where: { id, schoolId },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID "${id}" not found`);
    }

    return this.mapDevice(device as DeviceWithTimestamps);
  }

  async createDevice(
    schoolId: string,
    userId: string | undefined,
    dto: CreateDeviceDto,
  ): Promise<DeviceProvisioningResponseEntity> {
    const deviceUid = dto.deviceUid.trim();
    const deviceType = this.normalizeDeviceType(dto.deviceType);
    const status = this.toStorageStatus(dto.status ?? 'ACTIVE');
    this.warnIfMissingLocationMetadata(deviceType, dto.locationType ?? null, dto.locationId ?? null, deviceUid);

    const existing = await this.prisma.devices.findUnique({
      where: { deviceUid },
    });
    if (existing) {
      throw new ConflictException(`Device code "${deviceUid}" already exists`);
    }

    const secret = this.generateSecret();
    const secretHash = this.hashSecret(secret);

    const device = await this.prisma.devices.create({
      data: {
        schoolId,
        deviceUid,
        deviceType,
        locationType: dto.locationType ?? null,
        locationId: dto.locationId ?? null,
        status,
        secretHash,
        secretRotatedAt: new Date(),
        lastSeenAt: null,
        lastOnline: null,
      },
    });

    this.logger.log(
      `Registered device ${deviceUid} for school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return {
      device: this.mapDevice(device as DeviceWithTimestamps),
      secret,
    };
  }

  async updateDevice(
    schoolId: string,
    id: string,
    dto: UpdateDeviceDto,
    userId?: string,
  ): Promise<DeviceEntity> {
    const existing = await this.ensureSchoolDevice(id, schoolId);

    if (dto.deviceUid && dto.deviceUid.trim() !== existing.deviceUid) {
      const duplicate = await this.prisma.devices.findUnique({
        where: { deviceUid: dto.deviceUid.trim() },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`Device code "${dto.deviceUid.trim()}" already exists`);
      }
    }

    const updated = await this.prisma.devices.update({
      where: { id },
      data: {
        ...(dto.deviceUid ? { deviceUid: dto.deviceUid.trim() } : {}),
        ...(dto.deviceType ? { deviceType: this.normalizeDeviceType(dto.deviceType) } : {}),
        ...(dto.locationType !== undefined ? { locationType: dto.locationType } : {}),
        ...(dto.locationId !== undefined ? { locationId: dto.locationId } : {}),
        ...(dto.status ? { status: this.toStorageStatus(dto.status) } : {}),
      },
    });

    this.warnIfMissingLocationMetadata(
      this.normalizeDeviceType(updated.deviceType ?? existing.deviceType ?? ''),
      updated.locationType ?? null,
      updated.locationId ?? null,
      updated.deviceUid,
    );

    this.logger.log(
      `Updated device ${updated.deviceUid} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return this.mapDevice(updated as DeviceWithTimestamps);
  }

  async activateDevice(schoolId: string, id: string, userId?: string): Promise<DeviceEntity> {
    return this.setStatus(schoolId, id, 'ACTIVE', userId);
  }

  async deactivateDevice(schoolId: string, id: string, userId?: string): Promise<DeviceEntity> {
    return this.setStatus(schoolId, id, 'INACTIVE', userId);
  }

  async rotateSecret(
    schoolId: string,
    id: string,
    userId?: string,
  ): Promise<DeviceProvisioningResponseEntity> {
    const device = await this.ensureSchoolDevice(id, schoolId);
    const secret = this.generateSecret();
    const secretHash = this.hashSecret(secret);

    const updated = await this.prisma.devices.update({
      where: { id },
      data: {
        secretHash,
        secretRotatedAt: new Date(),
      },
    });

    this.logger.log(
      `Rotated secret for device ${device.deviceUid} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return {
      device: this.mapDevice(updated as DeviceWithTimestamps),
      secret,
    };
  }

  async heartbeat(
    payload: { deviceUid: string; secret: string },
  ): Promise<DeviceHeartbeatResponseEntity> {
    const device = await this.authenticateDevice(payload.deviceUid, payload.secret);
    return this.runSchool(device.schoolId!, () => this.heartbeatInternal(device));
  }

  private async heartbeatInternal(
    device: DeviceWithTimestamps & { secretHash: string },
  ): Promise<DeviceHeartbeatResponseEntity> {
    const now = new Date();
    const updated = await this.prisma.devices.update({
      where: { id: device.id },
      data: {
        lastSeenAt: now,
        lastOnline: now,
      },
    });

    return {
      deviceId: updated.id,
      deviceUid: updated.deviceUid,
      status: this.toApiStatus(updated.status),
      lastSeenAt: now.toISOString(),
    };
  }

  async authenticateDeviceForSchool(
    schoolId: string,
    deviceUid: string,
    secret: string,
    requiredType?: DeviceType,
  ): Promise<DeviceWithTimestamps & { secretHash: string }> {
    const device = await this.authenticateDevice(deviceUid, secret);

    if (!device.schoolId || device.schoolId !== schoolId) {
      throw new ForbiddenException('Device does not belong to the current school');
    }

    if (requiredType) {
      const actualType = this.normalizeDeviceType(device.deviceType ?? '');
      if (actualType !== requiredType) {
        throw new ForbiddenException(`Device must be of type ${requiredType}`);
      }
    }

    return device;
  }

  async listDeviceEvents(schoolId: string, query: QueryDeviceEventsDto): Promise<DeviceEventEntity[]> {
    const where: Prisma.DeviceEventsWhereInput = {
      schoolId,
      ...(query.deviceId ? { deviceId: query.deviceId } : {}),
      ...(query.eventType ? { eventType: this.normalizeEventType(query.eventType) } : {}),
      ...(query.status ? { status: this.normalizeEventStatus(query.status) } : {}),
      ...(query.externalEventId
        ? { externalEventId: { equals: query.externalEventId.trim() } }
        : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            occurredAt: {
              ...(query.dateFrom ? { gte: this.startOfDayUtc(new Date(query.dateFrom)) } : {}),
              ...(query.dateTo ? { lte: this.endOfDayUtc(new Date(query.dateTo)) } : {}),
            },
          }
        : {}),
    };

    const events = await this.prisma.deviceEvents.findMany({
      where,
      include: {
        device: {
          select: { deviceUid: true },
        },
      },
      orderBy: [{ occurredAt: 'desc' }, { receivedAt: 'desc' }],
    });

    return events.map((event) => this.mapDeviceEvent(event as DeviceEventWithRelations));
  }

  async getDeviceEventById(schoolId: string, id: string): Promise<DeviceEventEntity> {
    const event = (await this.prisma.deviceEvents.findFirst({
      where: { id, schoolId },
      include: {
        device: {
          select: { deviceUid: true },
        },
      },
    })) as DeviceEventWithRelations | null;

    if (!event) {
      throw new NotFoundException(`Device event with ID "${id}" not found`);
    }

    return this.mapDeviceEvent(event);
  }

  async ingestEvent(dto: IngestDeviceEventDto): Promise<DeviceEventEntity> {
    const device = await this.authenticateDevice(dto.deviceUid, dto.secret);
    return this.runSchool(device.schoolId!, () => this.ingestEventInternal(device, dto));
  }

  private async ingestEventInternal(
    device: DeviceWithTimestamps & { secretHash: string },
    dto: IngestDeviceEventDto,
  ): Promise<DeviceEventEntity> {
    const eventType = this.normalizeEventType(dto.eventType);
    const occurredAt = new Date(dto.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new BadRequestException('Valid occurredAt is required');
    }

    this.validateEventPayloadSize(dto.payload);

    const existing = (await this.prisma.deviceEvents.findFirst({
      where: {
        schoolId: device.schoolId!,
        deviceId: device.id,
        idempotencyKey: dto.idempotencyKey,
      },
      include: {
        device: {
          select: { deviceUid: true },
        },
      },
    })) as DeviceEventWithRelations | null;
    if (existing) {
      return this.mapDeviceEvent(existing);
    }

    try {
      const created = (await this.prisma.$transaction(async (tx) => {
        const row = await tx.deviceEvents.create({
          data: {
            schoolId: device.schoolId!,
            deviceId: device.id,
            eventType,
            externalEventId: dto.externalEventId ?? null,
            occurredAt,
            receivedAt: new Date(),
            payload: dto.payload as Prisma.InputJsonValue,
            status: 'RECEIVED',
            idempotencyKey: dto.idempotencyKey,
            errorReason: null,
            processedAt: null,
            createdAt: new Date(),
          },
          include: {
            device: {
              select: { deviceUid: true },
            },
          },
        });

        return row as DeviceEventWithRelations;
      })) as DeviceEventWithRelations;

      return this.mapDeviceEvent(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existingConflict = (await this.prisma.deviceEvents.findFirst({
          where: {
            schoolId: device.schoolId!,
            deviceId: device.id,
            idempotencyKey: dto.idempotencyKey,
          },
          include: {
            device: {
              select: { deviceUid: true },
            },
          },
        })) as DeviceEventWithRelations | null;

        if (existingConflict) {
          return this.mapDeviceEvent(existingConflict);
        }
      }

      throw error;
    }
  }

  private async setStatus(
    schoolId: string,
    id: string,
    status: DeviceStatus,
    userId?: string,
  ): Promise<DeviceEntity> {
    await this.ensureSchoolDevice(id, schoolId);
    const updated = await this.prisma.devices.update({
      where: { id },
      data: { status: this.toStorageStatus(status) },
    });

    this.logger.log(
      `Set device ${updated.deviceUid} status to ${status} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return this.mapDevice(updated as DeviceWithTimestamps);
  }

  private async ensureSchoolDevice(id: string, schoolId: string): Promise<DeviceWithTimestamps> {
    const device = (await this.prisma.devices.findFirst({
      where: { id, schoolId },
    })) as DeviceWithTimestamps | null;

    if (!device) {
      throw new NotFoundException(`Device with ID "${id}" not found`);
    }

    return device;
  }

  private async authenticateDevice(deviceUid: string, secret: string): Promise<DeviceWithTimestamps & { secretHash: string }> {
    const device = (await this.runSystem(
      () =>
        this.prisma.devices.findUnique({
          where: { deviceUid: deviceUid.trim() },
        }),
      'device authentication lookup by unique deviceUid before secret verification',
    )) as (DeviceWithTimestamps & { secretHash?: string | null }) | null;

    if (!device || !device.schoolId || !device.secretHash) {
      throw new UnauthorizedException('Invalid device credentials');
    }

    const status = this.normalizeStoredStatus(device.status);
    if (status !== 'active') {
      throw new ForbiddenException('Device is not active');
    }

    if (!this.verifySecret(secret, device.secretHash)) {
      throw new UnauthorizedException('Invalid device credentials');
    }

    return device as DeviceWithTimestamps & { secretHash: string };
  }

  private mapDevice(device: DeviceWithTimestamps): DeviceEntity {
    return {
      id: device.id,
      schoolId: device.schoolId ?? null,
      deviceUid: device.deviceUid,
      deviceType: device.deviceType ? (device.deviceType.trim().toUpperCase() as DeviceType) : null,
      locationType: device.locationType ?? null,
      locationId: device.locationId ?? null,
      status: this.toApiStatus(device.status),
      lastSeenAt: this.toIso(device.lastSeenAt ?? null),
      lastOnline: this.toIso(device.lastOnline ?? null),
      secretRotatedAt: this.toIso(device.secretRotatedAt ?? null),
      createdAt: this.toIso(device.createdAt ?? null),
      updatedAt: this.toIso(device.updatedAt ?? null),
    };
  }

  private mapDeviceEvent(event: DeviceEventWithRelations): DeviceEventEntity {
    return {
      id: event.id,
      schoolId: event.schoolId,
      deviceId: event.deviceId,
      deviceUid: event.device?.deviceUid ?? null,
      eventType: this.normalizeEventType(event.eventType),
      externalEventId: event.externalEventId ?? null,
      occurredAt: event.occurredAt.toISOString(),
      receivedAt: event.receivedAt.toISOString(),
      payload: (event.payload ?? {}) as Record<string, unknown>,
      status: this.normalizeEventStatus(event.status),
      idempotencyKey: event.idempotencyKey,
      errorReason: event.errorReason ?? null,
      processedAt: event.processedAt ? event.processedAt.toISOString() : null,
      createdAt: event.createdAt.toISOString(),
    };
  }

  private normalizeDeviceType(value: string): DeviceType {
    const normalized = value.trim().toUpperCase();
    if (!DEVICE_TYPES.includes(normalized as DeviceType)) {
      throw new BadRequestException(`Unsupported device type: ${value}`);
    }
    return normalized as DeviceType;
  }

  private toStorageStatus(status: DeviceStatus | string): string {
    const normalized = status.trim().toLowerCase();
    const mapped = normalized.toUpperCase() as DeviceStatus;
    if (!DEVICE_STATUSES.includes(mapped)) {
      throw new BadRequestException(`Unsupported device status: ${status}`);
    }
    return normalized;
  }

  private toApiStatus(status?: string | null): DeviceStatus {
    const normalized = this.normalizeStoredStatus(status);
    return normalized.toUpperCase() as DeviceStatus;
  }

  private normalizeStoredStatus(status?: string | null): string {
    return (status ?? 'active').trim().toLowerCase();
  }

  private normalizeEventType(value: string): DeviceEventType {
    const normalized = value.trim().toUpperCase();
    if (!DEVICE_EVENT_TYPES.includes(normalized as DeviceEventType)) {
      throw new BadRequestException(`Unsupported device event type: ${value}`);
    }
    return normalized as DeviceEventType;
  }

  private normalizeEventStatus(value: string): DeviceEventStatusDto {
    const normalized = value.trim().toUpperCase();
    if (!DEVICE_EVENT_STATUSES.includes(normalized as DeviceEventStatusDto)) {
      throw new BadRequestException(`Unsupported device event status: ${value}`);
    }
    return normalized as DeviceEventStatusDto;
  }

  private validateEventPayloadSize(payload: Record<string, unknown>): void {
    const serialized = JSON.stringify(payload ?? {});
    const byteLength = Buffer.byteLength(serialized, 'utf8');
    if (byteLength > 64 * 1024) {
      throw new BadRequestException('Device event payload is too large');
    }
  }

  private warnIfMissingLocationMetadata(
    deviceType: DeviceType,
    locationType: string | null,
    locationId: string | null,
    deviceUid: string,
  ): void {
    const requiresLocation = deviceType === 'CAFETERIA_POS' || deviceType === 'GATE_TERMINAL';
    if (!requiresLocation) {
      return;
    }

    if (locationType && locationId) {
      return;
    }

    this.logger.warn(
      `Device ${deviceUid} of type ${deviceType} is missing location metadata. Future terminal/location modules should populate locationType/locationId.`,
    );
  }

  private startOfDayUtc(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
  }

  private endOfDayUtc(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
  }

  private generateSecret(): string {
    return randomBytes(24).toString('hex');
  }

  private hashSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  private verifySecret(secret: string, storedHash: string): boolean {
    const provided = Buffer.from(this.hashSecret(secret), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (provided.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(provided, expected);
  }

  private toIso(value: Date | null | undefined): string | null {
    return value ? value.toISOString() : null;
  }
}
