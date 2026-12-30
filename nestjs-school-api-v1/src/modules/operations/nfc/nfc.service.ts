import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Attendance,
  AttendanceContextType,
  AttendanceEventType,
  AttendanceLocationType,
  AttendanceStatus as PrismaAttendanceStatus,
  DeviceEvents,
  NfcTags,
  RecordingMethod,
  Prisma,
  StudentStatus,
} from '@prisma/client';
import { AttendanceStatus as SharedAttendanceStatus } from '../../../shared/constants/attendance-status.enum';
import { PrismaService } from '../../../database/prisma/prisma.service';
import {
  DEVICE_EVENT_STATUSES,
  DEVICE_EVENT_TYPES,
  DeviceEventStatus,
  DeviceEventType,
} from '../devices/dto/device-event.constants';
import {
  AssignNfcTagDto,
  ApplyGateAttendanceDto,
  CreateNfcTagDto,
  GateAttendanceDirection,
  NFC_TAG_STATUSES,
  NfcTagStatus,
  ProcessPendingNfcScansDto,
  QueryNfcTagsDto,
  QueryAssignableNfcStudentsDto,
  ReplaceNfcTagDto,
  UpdateNfcTagDto,
} from './dto';
import {
  NfcScanResolutionEntity,
  NfcScanStudentSummaryEntity,
  NfcCardHistoryResponseEntity,
  NfcCardLifecycleEventEntity,
  NfcCardUsageLogEntity,
  NfcUsageTimelineResponseEntity,
  NfcTagEntity,
  NfcTagReplacementResponseEntity,
} from './entities';
import { AttendanceEntity } from '../../academics/attendance/entities';
import { AttendanceConcurrencyService } from '../../academics/attendance/services/attendance-concurrency.service';

type PrismaLike = PrismaService | Prisma.TransactionClient;
type NfcTagWithRelations = NfcTags;
type NfcTagWithBrokenAt = NfcTags & { brokenAt?: Date | null };
type DeviceEventWithDevice = DeviceEvents & {
  device?: {
    id?: string;
    deviceUid: string;
    status?: string | null;
    schoolId?: string | null;
    deviceType?: string | null;
    locationType?: string | null;
  } | null;
};
type NfcScanResolutionSnapshotRecord = {
  id: string;
  schoolId: string;
  eventId: string;
  deviceId: string;
  tagId: string | null;
  tagUid: string;
  studentId: string | null;
  status: string;
  resolvedAt: Date;
  payloadSnapshot: Prisma.JsonValue;
  resolutionSnapshot: Prisma.JsonValue | null;
  tagSnapshot: Prisma.JsonValue | null;
  studentSnapshot: Prisma.JsonValue | null;
  errorReason: string | null;
  createdAt: Date;
};
type StudentCardLifecycleEventRecord = {
  id: string;
  schoolId: string;
  tagId: string;
  studentId: string | null;
  previousTagId: string | null;
  newTagId: string | null;
  eventType: string;
  eventAt: Date;
  reason: string | null;
  metadata: Prisma.JsonValue | null;
  createdBy: string | null;
  createdAt: Date;
};
type CardUsageLogRecord = {
  id: string;
  schoolId: string;
  eventId: string;
  deviceId: string;
  studentId: string;
  tagId: string;
  tagUid: string;
  usageType: string;
  locationType: string;
  locationId: string | null;
  locationName: string | null;
  occurredAt: Date;
  relatedAttendanceId: string | null;
  relatedOrderId: string | null;
  payloadSnapshot: Prisma.JsonValue | null;
  createdAt: Date;
};
type NfcPendingResolutionResult =
  | {
      tag: NfcTagWithRelations;
      student: NfcScanStudentSummaryEntity;
      tagUid: string;
    }
  | {
      reason: string;
    };

@Injectable()
export class NfcService {
  private readonly logger = new Logger(NfcService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attendanceConcurrency: AttendanceConcurrencyService,
  ) {}

  async listTags(schoolId: string, query: QueryNfcTagsDto): Promise<NfcTagEntity[]> {
    const where: Prisma.NfcTagsWhereInput = {
      schoolId,
      ...(query.status ? { status: this.toStorageStatus(query.status) } : {}),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.q
        ? {
            tagUid: {
              contains: query.q.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const tags = await this.prisma.nfcTags.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { tagUid: 'asc' }],
    });

    return tags.map((tag) => this.mapTag(tag));
  }

  async listAssignableStudents(schoolId: string, query: QueryAssignableNfcStudentsDto) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
    const search = query.search?.trim();
    const where: Prisma.StudentsWhereInput = {
      schoolId,
      isDeleted: false,
      status: { in: [StudentStatus.Active, StudentStatus.Inactive, StudentStatus.Suspended] },
      nfcTags: { none: { schoolId, status: 'ACTIVE' } },
      ...(search
        ? {
            OR: [
              { studentCode: { contains: search, mode: 'insensitive' } },
              {
                users: {
                  is: {
                    OR: [
                      { fullName: { contains: search, mode: 'insensitive' } },
                      { nameAr: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, students] = await this.prisma.$transaction([
      this.prisma.students.count({ where }),
      this.prisma.students.findMany({
        where,
        select: {
          id: true,
          studentCode: true,
          status: true,
          users: { select: { fullName: true, nameAr: true } },
          gradeLevels: { select: { name: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
        },
        orderBy: [{ studentCode: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: students.map((student) => ({
        id: student.id,
        studentCode: student.studentCode,
        status: student.status,
        fullName: student.users?.fullName ?? '',
        nameAr: student.users?.nameAr ?? '',
        gradeName: student.gradeLevels?.name ?? '',
        gradeNameAr: student.gradeLevels?.nameAr ?? '',
        className: student.classes?.name ?? '',
        classNameAr: student.classes?.nameAr ?? '',
      })),
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async getTagById(schoolId: string, id: string): Promise<NfcTagEntity> {
    const tag = await this.ensureSchoolTag(id, schoolId);
    return this.mapTag(tag);
  }

  async getTagByUid(schoolId: string, uid: string): Promise<NfcTagEntity> {
    const tag = await this.prisma.nfcTags.findFirst({
      where: {
        schoolId,
        tagUid: uid.trim(),
      },
    });

    if (!tag) {
      throw new NotFoundException(`NFC tag with UID "${uid}" not found`);
    }

    return this.mapTag(tag);
  }

  async getStudentCurrentCard(schoolId: string, studentId: string): Promise<NfcTagEntity> {
    await this.ensureSchoolStudent(studentId, schoolId);
    const tag = await this.prisma.nfcTags.findFirst({
      where: {
        schoolId,
        studentId,
        status: 'ACTIVE',
      },
      orderBy: [{ assignedAt: 'desc' }, { updatedAt: 'desc' }],
    });

    if (!tag) {
      throw new NotFoundException(`Active NFC card not found for student "${studentId}"`);
    }

    return this.mapTag(tag);
  }

  async getStudentCardHistory(
    schoolId: string,
    studentId: string,
    query: { page?: number; limit?: number; from?: string; to?: string },
  ): Promise<NfcCardHistoryResponseEntity> {
    await this.ensureSchoolStudent(studentId, schoolId);
    return this.listCardLifecycleEvents(schoolId, {
      studentId,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
  }

  async getTagLifecycleHistory(
    schoolId: string,
    tagId: string,
    query: { page?: number; limit?: number; from?: string; to?: string },
  ): Promise<NfcCardHistoryResponseEntity> {
    await this.ensureSchoolTag(tagId, schoolId);
    return this.listCardLifecycleEvents(schoolId, {
      tagId,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
  }

  async getTagUsageLogs(
    schoolId: string,
    tagId: string,
    query: { page?: number; limit?: number; from?: string; to?: string },
  ): Promise<NfcUsageTimelineResponseEntity> {
    const tag = await this.ensureSchoolTag(tagId, schoolId);
    return this.listCardUsageLogs(schoolId, {
      tagId: tag.id,
      tagUid: tag.tagUid,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
  }

  async getUsageTimeline(
    schoolId: string,
    query: {
      page?: number;
      limit?: number;
      studentId?: string;
      tagUid?: string;
      deviceId?: string;
      usageType?: 'GATE_ENTRY' | 'GATE_EXIT' | 'CAFETERIA_PURCHASE';
      from?: string;
      to?: string;
    },
  ): Promise<NfcUsageTimelineResponseEntity> {
    if (query.studentId) {
      await this.ensureSchoolStudent(query.studentId, schoolId);
    }
    if (query.tagUid) {
      const tag = await this.prisma.nfcTags.findFirst({
        where: { schoolId, tagUid: query.tagUid.trim() },
      });
      if (!tag) {
        throw new NotFoundException(`NFC tag with UID "${query.tagUid}" not found`);
      }
    }

    return this.listCardUsageLogs(schoolId, {
      studentId: query.studentId,
      tagUid: query.tagUid?.trim() || undefined,
      deviceId: query.deviceId,
      usageType: query.usageType,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
  }

  async getNfcScanEventSnapshot(
    schoolId: string,
    eventId: string,
  ): Promise<NfcScanResolutionEntity> {
    const event = await this.ensureSchoolDeviceEvent(eventId, schoolId);
    const snapshot = await this.loadStoredScanResolutionSnapshot(event.id, this.prisma);

    if (!snapshot || snapshot.schoolId !== schoolId) {
      throw new NotFoundException(`NFC scan snapshot for event "${eventId}" not found`);
    }

    return this.mapStoredScanResolution(snapshot, event);
  }

  async createTag(
    schoolId: string,
    userId: string | undefined,
    dto: CreateNfcTagDto,
  ): Promise<NfcTagEntity> {
    const tagUid = dto.tagUid.trim();
    await this.ensureTagUidAvailable(tagUid);

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.nfcTags.create({
        data: {
          schoolId,
          tagUid,
          status: 'UNASSIGNED',
          issuedAt: new Date(),
          assignedAt: null,
          activatedAt: null,
          deactivatedAt: null,
          lostAt: null,
          stolenAt: null,
          replacedAt: null,
          replacedByTagId: null,
          previousStudentId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: row.id,
        studentId: row.studentId,
        eventType: 'ISSUED',
        eventAt: row.issuedAt ?? new Date(),
        reason: 'NFC tag issued',
        createdBy: userId ?? null,
        metadata: { tagUid: row.tagUid },
      });

      return row;
    });

    this.logger.log(
      `Registered NFC tag ${tagUid} for school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return this.mapTag(created);
  }

  async updateTag(
    schoolId: string,
    id: string,
    dto: UpdateNfcTagDto,
    userId?: string,
  ): Promise<NfcTagEntity> {
    const existing = await this.ensureSchoolTag(id, schoolId);

    if (dto.tagUid && dto.tagUid.trim() !== existing.tagUid) {
      await this.ensureTagUidAvailable(dto.tagUid.trim(), existing.id);
    }

    if (!dto.tagUid) {
      return this.mapTag(existing);
    }

    const updated = await this.prisma.nfcTags.update({
      where: { id },
      data: {
        tagUid: dto.tagUid.trim(),
        updatedAt: new Date(),
      },
    });

    this.logger.log(
      `Updated NFC tag ${updated.tagUid} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
    );

    return this.mapTag(updated);
  }

  async assignTag(
    schoolId: string,
    id: string,
    dto: AssignNfcTagDto,
    userId?: string,
  ): Promise<NfcTagEntity> {
    return this.prisma.$transaction(async (tx) => {
      const tag = await this.ensureSchoolTag(id, schoolId, tx);
      const student = await this.ensureSchoolStudent(dto.studentId, schoolId, tx);
      await this.acquireStudentTagLock(tx, schoolId, student.id);
      const normalized = this.normalizeStoredStatus(tag.status);

      if (['LOST', 'STOLEN', 'REPLACED', 'BROKEN'].includes(normalized)) {
        throw new ConflictException('Lost, stolen, broken, or replaced tags cannot be assigned');
      }

      const activeOther = await this.findActiveTagForStudent(schoolId, student.id, tx, tag.id);
      if (activeOther && activeOther.id !== tag.id) {
        throw new ConflictException('Student already has an active NFC tag');
      }

      if (tag.studentId && tag.studentId !== student.id && normalized === 'ACTIVE') {
        throw new ConflictException('Tag is already assigned to another student');
      }

      const updated = await tx.nfcTags.update({
        where: { id: tag.id },
        data: {
          studentId: student.id,
          previousStudentId:
            tag.studentId && tag.studentId !== student.id
              ? tag.studentId
              : (tag.previousStudentId ?? null),
          status: 'ACTIVE',
          assignedAt: new Date(),
          activatedAt: new Date(),
          updatedAt: new Date(),
        },
      });

      const lifecycleEventAt = updated.assignedAt ?? updated.activatedAt ?? new Date();
      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: updated.id,
        studentId: updated.studentId,
        eventType: 'ASSIGNED',
        eventAt: lifecycleEventAt,
        reason: 'NFC tag assigned to student',
        createdBy: userId ?? null,
        metadata: { previousStudentId: tag.studentId ?? null },
      });
      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: updated.id,
        studentId: updated.studentId,
        eventType: 'ACTIVATED',
        eventAt: updated.activatedAt ?? new Date(),
        reason: 'NFC tag activated for student use',
        createdBy: userId ?? null,
        metadata: { previousStudentId: tag.studentId ?? null },
      });

      this.logger.log(
        `Assigned NFC tag ${updated.tagUid} to student ${student.id} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
      );

      return this.mapTag(updated);
    });
  }

  async unassignTag(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.ensureSchoolTag(id, schoolId, tx);
      const normalized = this.normalizeStoredStatus(existing.status);

      if (['LOST', 'STOLEN', 'REPLACED', 'BROKEN'].includes(normalized)) {
        throw new ConflictException('Lost, stolen, broken, or replaced tags cannot be unassigned');
      }

      if (!existing.studentId) {
        return this.mapTag(existing);
      }

      await this.acquireStudentTagLock(tx, schoolId, existing.studentId);

      const updated = await tx.nfcTags.update({
        where: { id },
        data: {
          previousStudentId: existing.studentId,
          studentId: null,
          status: 'UNASSIGNED',
          deactivatedAt: new Date(),
          updatedAt: new Date(),
        },
      });

      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: updated.id,
        studentId: existing.studentId,
        eventType: 'DEACTIVATED',
        eventAt: updated.deactivatedAt ?? new Date(),
        reason: 'NFC tag unassigned from student',
        createdBy: userId ?? null,
        metadata: { previousStudentId: existing.studentId },
      });

      this.logger.log(
        `Unassigned NFC tag ${updated.tagUid} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
      );

      return this.mapTag(updated);
    });
  }

  async activateTag(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.updateLifecycleStatus(schoolId, id, 'ACTIVE', userId);
  }

  async deactivateTag(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.updateLifecycleStatus(schoolId, id, 'INACTIVE', userId);
  }

  async markLost(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.updateLifecycleStatus(schoolId, id, 'LOST', userId);
  }

  async markStolen(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.updateLifecycleStatus(schoolId, id, 'STOLEN', userId);
  }

  async markBroken(schoolId: string, id: string, userId?: string): Promise<NfcTagEntity> {
    return this.updateLifecycleStatus(schoolId, id, 'BROKEN', userId);
  }

  async replaceTag(
    schoolId: string,
    id: string,
    dto: ReplaceNfcTagDto,
    userId?: string,
  ): Promise<NfcTagReplacementResponseEntity> {
    return this.prisma.$transaction(async (tx) => {
      const initialTag = await this.ensureSchoolTag(id, schoolId, tx);

      if (!initialTag.studentId) {
        throw new BadRequestException('Only assigned tags can be replaced');
      }

      await this.acquireStudentTagLock(tx, schoolId, initialTag.studentId);
      const oldTag = await this.ensureSchoolTag(id, schoolId, tx);
      if (oldTag.studentId !== initialTag.studentId || this.normalizeStoredStatus(oldTag.status) === 'REPLACED' || oldTag.replacedByTagId) {
        throw new ConflictException('The tag assignment has changed or the tag was already replaced');
      }

      await this.ensureTagUidAvailable(dto.newTagUid.trim(), undefined, tx);
      await this.ensureNoOtherActiveTag(schoolId, initialTag.studentId, tx, oldTag.id);

      const now = new Date();
      const newTag = await tx.nfcTags.create({
        data: {
          schoolId,
          studentId: initialTag.studentId,
          previousStudentId: initialTag.studentId,
          tagUid: dto.newTagUid.trim(),
          status: 'ACTIVE',
          issuedAt: now,
          assignedAt: now,
          activatedAt: now,
          deactivatedAt: null,
          lostAt: null,
          stolenAt: null,
          replacedAt: null,
          replacedByTagId: null,
          createdAt: now,
          updatedAt: now,
        },
      });

      const updatedOldTag = await tx.nfcTags.update({
        where: { id: oldTag.id },
        data: {
          status: 'REPLACED',
          replacedAt: now,
          replacedByTagId: newTag.id,
          previousStudentId: oldTag.studentId,
          deactivatedAt: now,
          updatedAt: now,
        },
      });

      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: oldTag.id,
        studentId: oldTag.studentId,
        newTagId: newTag.id,
        eventType: 'REPLACED',
        eventAt: now,
        reason: 'NFC tag replaced',
        createdBy: userId ?? null,
        metadata: { oldTagUid: oldTag.tagUid, newTagUid: newTag.tagUid },
      });
      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: newTag.id,
        studentId: newTag.studentId,
        previousTagId: oldTag.id,
        eventType: 'ISSUED',
        eventAt: now,
        reason: 'Replacement NFC tag issued',
        createdBy: userId ?? null,
        metadata: { oldTagUid: oldTag.tagUid, newTagUid: newTag.tagUid },
      });
      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: newTag.id,
        studentId: newTag.studentId,
        previousTagId: oldTag.id,
        eventType: 'ASSIGNED',
        eventAt: now,
        reason: 'Replacement NFC tag assigned',
        createdBy: userId ?? null,
        metadata: { oldTagUid: oldTag.tagUid, newTagUid: newTag.tagUid },
      });
      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: newTag.id,
        studentId: newTag.studentId,
        previousTagId: oldTag.id,
        eventType: 'ACTIVATED',
        eventAt: now,
        reason: 'Replacement NFC tag activated',
        createdBy: userId ?? null,
        metadata: { oldTagUid: oldTag.tagUid, newTagUid: newTag.tagUid },
      });

      this.logger.log(
        `Replaced NFC tag ${oldTag.tagUid} with ${newTag.tagUid} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
      );

      return {
        oldTag: this.mapTag(updatedOldTag),
        newTag: this.mapTag(newTag),
      };
    });
  }

  async resolveNfcScanEvent(
    schoolId: string,
    eventId: string,
    options?: { retry?: boolean; userId?: string },
  ): Promise<NfcScanResolutionEntity> {
    const event = await this.ensureSchoolDeviceEvent(eventId, schoolId);
    if (this.normalizeEventType(event.eventType) !== 'NFC_SCAN') {
      throw new BadRequestException('Only NFC_SCAN events can be resolved');
    }

    const retry = options?.retry ?? false;
    const currentStatus = this.normalizeEventStatus(event.status);
    if (currentStatus === 'FAILED' && !retry) {
      return this.buildScanResolution(schoolId, event);
    }

    if (currentStatus === 'PROCESSED' && !retry) {
      return this.buildScanResolution(schoolId, event);
    }

    return this.prisma.$transaction(async (tx) => {
      const freshEvent = await this.ensureSchoolDeviceEvent(eventId, schoolId, tx);

      if (this.normalizeEventType(freshEvent.eventType) !== 'NFC_SCAN') {
        throw new BadRequestException('Only NFC_SCAN events can be resolved');
      }

      const payload = this.normalizeJsonObject(freshEvent.payload);
      const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';

      if (!tagUid) {
        return this.failResolution(tx, freshEvent, 'Missing tagUid in NFC scan payload');
      }

      const tag = await tx.nfcTags.findFirst({
        where: {
          schoolId,
          tagUid,
        },
      });

      if (!tag) {
        return this.failResolution(tx, freshEvent, `NFC tag with UID "${tagUid}" not found`);
      }

      const normalizedTagStatus = this.normalizeStoredStatus(tag.status);
      if (!['ACTIVE'].includes(normalizedTagStatus)) {
        return this.failResolution(tx, freshEvent, `NFC tag "${tagUid}" is not active`);
      }

      if (!tag.studentId) {
        return this.failResolution(
          tx,
          freshEvent,
          `NFC tag "${tagUid}" is not assigned to a student`,
        );
      }

      const student = await tx.students.findFirst({
        where: {
          id: tag.studentId,
          schoolId,
          isDeleted: false,
        },
        select: {
          id: true,
          schoolId: true,
          userId: true,
          gradeLevelId: true,
          classId: true,
          status: true,
        },
      });

      if (!student) {
        return this.failResolution(
          tx,
          freshEvent,
          `Student linked to NFC tag "${tagUid}" not found in school`,
        );
      }

      const updated = await tx.deviceEvents.update({
        where: { id: freshEvent.id },
        data: {
          status: 'PROCESSED',
          processedAt: new Date(),
          errorReason: null,
        },
        include: {
          device: {
            select: { deviceUid: true },
          },
        },
      });

      await this.recordScanResolutionSnapshot(tx, {
        schoolId,
        event: updated as DeviceEventWithDevice,
        status: 'RESOLVED',
        tag,
        student,
        reason: null,
        resolvedAt: updated.processedAt ?? new Date(),
      });

      this.logger.log(
        `Resolved NFC scan event ${freshEvent.id} for tag ${tagUid}${options?.userId ? ` by user ${options.userId}` : ''}`,
      );

      return this.buildScanResolution(
        schoolId,
        updated as DeviceEventWithDevice,
        tag,
        student,
        null,
        tx,
      );
    });
  }

  async getNfcScanEventResolution(
    schoolId: string,
    eventId: string,
  ): Promise<NfcScanResolutionEntity> {
    const event = await this.ensureSchoolDeviceEvent(eventId, schoolId);
    return this.buildScanResolution(schoolId, event);
  }

  async applyGateAttendance(
    schoolId: string,
    eventId: string,
    dto: ApplyGateAttendanceDto,
    userId?: string,
  ): Promise<AttendanceEntity> {
    const event = await this.ensureSchoolDeviceEvent(eventId, schoolId);
    if (this.normalizeEventType(event.eventType) !== 'NFC_SCAN') {
      throw new BadRequestException('Only NFC_SCAN events can be applied to gate attendance');
    }

    const existing = await this.findAttendanceBySourceEvent(schoolId, event.id);
    if (existing) {
      return this.mapAttendance(existing);
    }

    const currentDeviceStatus = this.normalizeStoredDeviceStatus(event.device?.status);
    if (currentDeviceStatus !== 'active') {
      throw new ForbiddenException('Device is not active');
    }

    if (this.normalizeEventStatus(event.status) === 'FAILED') {
      throw new BadRequestException(event.errorReason ?? 'NFC scan event failed resolution');
    }

    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : event.occurredAt;
    if (Number.isNaN(occurredAt.getTime())) {
      throw new BadRequestException('Valid occurredAt is required');
    }

    const direction = this.normalizeGateDirection(dto.direction);
    const isEntry = direction === 'ENTRY';

    const pendingResolution =
      this.normalizeEventStatus(event.status) === 'PROCESSED'
        ? await this.loadProcessedScanContext(schoolId, event)
        : await this.inspectPendingScanContext(schoolId, event);

    if ('reason' in pendingResolution) {
      if (this.normalizeEventStatus(event.status) !== 'PROCESSED') {
        await this.failResolution(this.prisma, event, pendingResolution.reason);
      }

      throw new BadRequestException(pendingResolution.reason);
    }

    return this.prisma.$transaction(async (tx) => {
      await this.attendanceConcurrency.lockStudentsForUpdate(tx, [pendingResolution.student.id], schoolId);

      const txEvent = await this.ensureSchoolDeviceEvent(eventId, schoolId, tx);
      if (this.normalizeEventType(txEvent.eventType) !== 'NFC_SCAN') {
        throw new BadRequestException('Only NFC_SCAN events can be applied to gate attendance');
      }

      const txExisting = await this.findAttendanceBySourceEvent(schoolId, txEvent.id, tx);
      if (txExisting) {
        await this.recordCardUsageLog(tx, {
          schoolId,
          eventId: txEvent.id,
          deviceId: txEvent.deviceId,
          studentId: txExisting.studentId,
          tagId: pendingResolution.tag.id,
          tagUid: pendingResolution.tag.tagUid,
          usageType: isEntry ? 'GATE_ENTRY' : 'GATE_EXIT',
          locationType: AttendanceLocationType.SchoolGate,
          locationName: this.extractReaderLocation(txEvent.payload),
          occurredAt,
          relatedAttendanceId: txExisting.id,
          payloadSnapshot: txEvent.payload,
        });

        if (this.normalizeEventStatus(txEvent.status) !== 'PROCESSED') {
          await tx.deviceEvents.update({
            where: { id: txEvent.id },
            data: {
              status: 'PROCESSED',
              processedAt: new Date(),
              errorReason: null,
            },
          });
        }

        return this.mapAttendance(txExisting);
      }

      const student = await tx.students.findFirst({
        where: {
          id: pendingResolution.student.id,
          schoolId,
          isDeleted: false,
        },
        select: {
          id: true,
          schoolId: true,
        },
      });

      if (!student) {
        throw new BadRequestException(
          `Student linked to NFC tag "${pendingResolution.tagUid}" not found in school`,
        );
      }

      const attendanceData: Prisma.AttendanceUncheckedCreateInput = {
        sessionId: txEvent.id,
        schoolId,
        studentId: student.id,
        contextType: AttendanceContextType.DAILY_MOVEMENT,
        attendanceDate: this.toUtcDateOnly(occurredAt),
        eventType: isEntry ? AttendanceEventType.CheckIn : AttendanceEventType.CheckOut,
        timestamp: occurredAt,
        locationType: AttendanceLocationType.SchoolGate,
        locationName: this.extractReaderLocation(txEvent.payload),
        method: RecordingMethod.NFC,
        deviceId: txEvent.deviceId,
        recordedBy: userId ?? null,
        sourceDeviceEventId: txEvent.id,
        note: dto.note ?? null,
        status: isEntry ? PrismaAttendanceStatus.Present : PrismaAttendanceStatus.Left,
        isDeleted: false,
      };

      try {
        const created = await tx.attendance.create({
          data: attendanceData,
        });

        await this.recordCardUsageLog(tx, {
          schoolId,
          eventId: txEvent.id,
          deviceId: txEvent.deviceId,
          studentId: created.studentId,
          tagId: pendingResolution.tag.id,
          tagUid: pendingResolution.tag.tagUid,
          usageType: isEntry ? 'GATE_ENTRY' : 'GATE_EXIT',
          locationType: AttendanceLocationType.SchoolGate,
          locationName: this.extractReaderLocation(txEvent.payload),
          occurredAt,
          relatedAttendanceId: created.id,
          payloadSnapshot: txEvent.payload,
        });

        if (this.normalizeEventStatus(txEvent.status) !== 'PROCESSED') {
          await tx.deviceEvents.update({
            where: { id: txEvent.id },
            data: {
              status: 'PROCESSED',
              processedAt: new Date(),
              errorReason: null,
            },
          });
        }

        return this.mapAttendance(created);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const conflicted = await this.findAttendanceBySourceEvent(schoolId, txEvent.id, tx);
          if (conflicted) {
            if (this.normalizeEventStatus(txEvent.status) !== 'PROCESSED') {
              await tx.deviceEvents.update({
                where: { id: txEvent.id },
                data: {
                  status: 'PROCESSED',
                  processedAt: new Date(),
                  errorReason: null,
                },
              });
            }

            return this.mapAttendance(conflicted);
          }
        }

        throw error;
      }
    });
  }

  async processPendingNfcScans(
    schoolId: string,
    dto: ProcessPendingNfcScansDto,
    userId?: string,
  ): Promise<{
    processedCount: number;
    results: Array<{
      eventId: string;
      status:
        | 'ATTENDANCE_CREATED'
        | 'ALREADY_PROCESSED'
        | 'SKIPPED_CANNOT_INFER_DIRECTION'
        | 'IGNORED'
        | 'FAILED_RESOLUTION'
        | 'FAILED_ATTENDANCE';
      attendanceId?: string | null;
      reason?: string | null;
    }>;
  }> {
    const limit = Math.min(Math.max(dto.limit ?? 50, 1), 500);
    const retryFailed = dto.retryFailed ?? false;

    const statuses: DeviceEventStatus[] = retryFailed ? ['RECEIVED', 'FAILED'] : ['RECEIVED'];
    const events = await this.prisma.deviceEvents.findMany({
      where: {
        schoolId,
        eventType: 'NFC_SCAN',
        status: { in: statuses },
        ...(dto.deviceId ? { deviceId: dto.deviceId } : {}),
        ...(dto.dateFrom || dto.dateTo
          ? {
              occurredAt: {
                ...(dto.dateFrom ? { gte: new Date(dto.dateFrom) } : {}),
                ...(dto.dateTo ? { lte: new Date(dto.dateTo) } : {}),
              },
            }
          : {}),
      },
      include: {
        device: {
          select: { id: true, deviceUid: true, status: true, deviceType: true, locationType: true },
        },
      },
      orderBy: [{ occurredAt: 'asc' }, { receivedAt: 'asc' }],
      take: limit,
    });

    const results: Array<{
      eventId: string;
      status:
        | 'ATTENDANCE_CREATED'
        | 'ALREADY_PROCESSED'
        | 'SKIPPED_CANNOT_INFER_DIRECTION'
        | 'IGNORED'
        | 'FAILED_RESOLUTION'
        | 'FAILED_ATTENDANCE';
      attendanceId?: string | null;
      reason?: string | null;
    }> = [];

    for (const event of events as DeviceEventWithDevice[]) {
      const attendance = await this.findAttendanceBySourceEvent(schoolId, event.id);
      if (attendance) {
        results.push({
          eventId: event.id,
          status: 'ALREADY_PROCESSED',
          attendanceId: attendance.id,
          reason: null,
        });
        continue;
      }

      const inferredDirection =
        dto.direction === 'AUTO' ? this.inferGateDirectionForEvent(event) : dto.direction;

      if (!inferredDirection) {
        await this.markEventIgnored(
          this.prisma,
          event,
          'Unable to infer gate direction from device metadata or payload',
        );
        results.push({
          eventId: event.id,
          status: 'IGNORED',
          attendanceId: null,
          reason: 'Unable to infer gate direction from device metadata or payload',
        });
        continue;
      }

      try {
        const resolution = await this.resolveNfcScanEvent(schoolId, event.id, {
          retry: event.status === 'FAILED' && retryFailed,
          userId,
        });

        if (resolution.status !== 'PROCESSED') {
          results.push({
            eventId: event.id,
            status: 'FAILED_RESOLUTION',
            attendanceId: null,
            reason: resolution.errorReason ?? 'NFC resolution did not complete successfully',
          });
          continue;
        }

        const attendanceRecord = await this.applyGateAttendance(
          schoolId,
          event.id,
          {
            direction: inferredDirection,
            occurredAt: event.occurredAt.toISOString(),
            note: undefined,
          },
          userId,
        );

        results.push({
          eventId: event.id,
          status: 'ATTENDANCE_CREATED',
          attendanceId: attendanceRecord.id,
          reason: null,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to process NFC scan event';
        const resolutionFailure =
          message.includes('Missing tagUid') ||
          message.includes('not found') ||
          message.includes('not active') ||
          message.includes('not assigned to a student') ||
          message.includes('not found in school');

        results.push({
          eventId: event.id,
          status: resolutionFailure ? 'FAILED_RESOLUTION' : 'FAILED_ATTENDANCE',
          attendanceId: null,
          reason: message,
        });
      }
    }

    return {
      processedCount: results.length,
      results,
    };
  }

  private async updateLifecycleStatus(
    schoolId: string,
    id: string,
    status: Exclude<NfcTagStatus, 'UNASSIGNED'>,
    userId?: string,
  ): Promise<NfcTagEntity> {
    return this.prisma.$transaction(async (tx) => {
      const tag = await this.ensureSchoolTag(id, schoolId, tx);
      const normalized = this.normalizeStoredStatus(tag.status);

      if (normalized === status) {
        return this.mapTag(tag);
      }

      if (['LOST', 'STOLEN', 'REPLACED', 'BROKEN'].includes(normalized) && normalized !== status) {
        throw new ConflictException(
          'Lost, stolen, broken, or replaced tags cannot change lifecycle state',
        );
      }

      if (status === 'ACTIVE' && !tag.studentId) {
        throw new BadRequestException('Assigned student is required before activating a tag');
      }

      if (status === 'ACTIVE' && tag.studentId) {
        await this.acquireStudentTagLock(tx, schoolId, tag.studentId);
        await this.ensureNoOtherActiveTag(schoolId, tag.studentId, tx, tag.id);
      }

      const updated = (await tx.nfcTags.update({
        where: { id },
        data: {
          status,
          ...(status === 'ACTIVE' ? { activatedAt: new Date() } : {}),
          ...(status === 'INACTIVE' ? { deactivatedAt: new Date() } : {}),
          ...(status === 'BROKEN' ? { brokenAt: new Date(), deactivatedAt: new Date() } : {}),
          ...(status === 'LOST' ? { lostAt: new Date(), deactivatedAt: new Date() } : {}),
          ...(status === 'STOLEN' ? { stolenAt: new Date(), deactivatedAt: new Date() } : {}),
          updatedAt: new Date(),
        },
      })) as NfcTagWithBrokenAt;

      const eventTypeMap = {
        ACTIVE: 'ACTIVATED',
        INACTIVE: 'DEACTIVATED',
        LOST: 'LOST',
        STOLEN: 'STOLEN',
        BROKEN: 'BROKEN',
      } as const;

      await this.recordCardLifecycleEvent(tx, {
        schoolId,
        tagId: updated.id,
        studentId: updated.studentId,
        eventType: eventTypeMap[status] ?? 'DEACTIVATED',
        eventAt:
          status === 'ACTIVE'
            ? (updated.activatedAt ?? new Date())
            : status === 'INACTIVE'
              ? (updated.deactivatedAt ?? new Date())
              : status === 'BROKEN'
                ? (updated.brokenAt ?? new Date())
                : status === 'LOST'
                  ? (updated.lostAt ?? new Date())
                  : status === 'STOLEN'
                    ? (updated.stolenAt ?? new Date())
                    : new Date(),
        reason: `NFC tag lifecycle updated to ${status.toLowerCase()}`,
        createdBy: userId ?? null,
      });

      this.logger.log(
        `Set NFC tag ${updated.tagUid} status to ${status} in school ${schoolId}${userId ? ` by user ${userId}` : ''}`,
      );

      return this.mapTag(updated);
    });
  }

  private async ensureSchoolTag(
    id: string,
    schoolId: string,
    client: PrismaLike = this.prisma,
  ): Promise<NfcTagWithRelations> {
    const tag = (await client.nfcTags.findFirst({
      where: {
        id,
        schoolId,
      },
    })) as NfcTagWithRelations | null;

    if (!tag) {
      throw new NotFoundException(`NFC tag with ID "${id}" not found`);
    }

    return tag;
  }

  private async ensureSchoolStudent(
    studentId: string,
    schoolId: string,
    client: PrismaLike = this.prisma,
  ): Promise<{ id: string; schoolId: string }> {
    const student = await client.students.findFirst({
      where: {
        id: studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        schoolId: true,
      },
    });

    if (!student) {
      throw new ForbiddenException(`Student with ID "${studentId}" not found in this school`);
    }

    return student;
  }

  private async ensureSchoolDeviceEvent(
    eventId: string,
    schoolId: string,
    client: PrismaLike = this.prisma,
  ): Promise<DeviceEventWithDevice> {
    const event = (await client.deviceEvents.findFirst({
      where: {
        id: eventId,
        schoolId,
      },
      include: {
        device: {
          select: {
            id: true,
            deviceUid: true,
            status: true,
            schoolId: true,
            deviceType: true,
            locationType: true,
          },
        },
      },
    })) as DeviceEventWithDevice | null;

    if (!event) {
      throw new NotFoundException(`Device event with ID "${eventId}" not found`);
    }

    return event;
  }

  private async failResolution(
    client: PrismaLike,
    event: DeviceEventWithDevice,
    reason: string,
  ): Promise<NfcScanResolutionEntity> {
    const updated = await client.deviceEvents.update({
      where: { id: event.id },
      data: {
        status: 'FAILED',
        processedAt: new Date(),
        errorReason: reason,
      },
      include: {
        device: {
          select: {
            id: true,
            deviceUid: true,
            status: true,
            schoolId: true,
            deviceType: true,
            locationType: true,
          },
        },
      },
    });

    const payload = this.normalizeJsonObject(updated.payload);
    const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';

    await this.recordScanResolutionSnapshot(client, {
      schoolId: event.schoolId,
      event: updated as DeviceEventWithDevice,
      status: 'FAILED',
      tagUid,
      reason,
      resolvedAt: updated.processedAt ?? new Date(),
      payloadSnapshot: payload as Prisma.JsonValue,
    });

    return this.buildScanResolution(
      event.schoolId,
      updated as DeviceEventWithDevice,
      null,
      null,
      reason,
      client,
    );
  }

  private async inspectPendingScanContext(
    schoolId: string,
    event: DeviceEventWithDevice,
    client: PrismaLike = this.prisma,
  ): Promise<NfcPendingResolutionResult> {
    const payload = this.normalizeJsonObject(event.payload);
    const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';

    if (!tagUid) {
      return { reason: 'Missing tagUid in NFC scan payload' };
    }

    const tag = (await client.nfcTags.findFirst({
      where: {
        schoolId,
        tagUid,
      },
    })) as NfcTagWithRelations | null;

    if (!tag) {
      return { reason: `NFC tag with UID "${tagUid}" not found` };
    }

    const normalizedTagStatus = this.normalizeStoredStatus(tag.status);
    if (normalizedTagStatus !== 'ACTIVE') {
      return { reason: `NFC tag "${tagUid}" is not active` };
    }

    if (!tag.studentId) {
      return { reason: `NFC tag "${tagUid}" is not assigned to a student` };
    }

    const student = await client.students.findFirst({
      where: {
        id: tag.studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        schoolId: true,
        userId: true,
        gradeLevelId: true,
        classId: true,
        status: true,
      },
    });

    if (!student) {
      return { reason: `Student linked to NFC tag "${tagUid}" not found in school` };
    }

    return {
      tag,
      student: {
        id: student.id,
        schoolId: student.schoolId,
        userId: student.userId,
        gradeLevelId: student.gradeLevelId,
        classId: student.classId,
        status: String(student.status),
      },
      tagUid,
    };
  }

  private async loadProcessedScanContext(
    schoolId: string,
    event: DeviceEventWithDevice,
    client: PrismaLike = this.prisma,
  ): Promise<NfcPendingResolutionResult> {
    const snapshot = await this.loadStoredScanResolutionSnapshot(event.id, client);
    if (snapshot && snapshot.schoolId === schoolId) {
      if (snapshot.status === 'RESOLVED') {
        const tagUid = snapshot.tagUid?.trim?.() ?? '';
        if (tagUid && snapshot.tagSnapshot && snapshot.studentSnapshot) {
          return {
            tag: snapshot.tagSnapshot as unknown as NfcTagWithRelations,
            student: snapshot.studentSnapshot as unknown as NfcScanStudentSummaryEntity,
            tagUid,
          };
        }
      }

      return {
        reason: snapshot.errorReason ?? 'NFC scan resolution is not available for this event',
      };
    }

    const payload = this.normalizeJsonObject(event.payload);
    const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';

    if (!tagUid) {
      return { reason: 'Missing tagUid in NFC scan payload' };
    }

    const tag = (await client.nfcTags.findFirst({
      where: {
        schoolId,
        tagUid,
      },
    })) as NfcTagWithRelations | null;

    if (!tag) {
      return { reason: `NFC tag with UID "${tagUid}" not found` };
    }

    if (!tag.studentId) {
      return { reason: `NFC tag "${tagUid}" is not assigned to a student` };
    }

    const student = await client.students.findFirst({
      where: {
        id: tag.studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        schoolId: true,
        userId: true,
        gradeLevelId: true,
        classId: true,
        status: true,
      },
    });

    if (!student) {
      return { reason: `Student linked to NFC tag "${tagUid}" not found in school` };
    }

    return {
      tag,
      student: {
        id: student.id,
        schoolId: student.schoolId,
        userId: student.userId,
        gradeLevelId: student.gradeLevelId,
        classId: student.classId,
        status: String(student.status),
      },
      tagUid,
    };
  }

  private async findAttendanceBySourceEvent(
    schoolId: string,
    sourceDeviceEventId: string,
    client: PrismaLike = this.prisma,
  ): Promise<Attendance | null> {
    return client.attendance.findFirst({
      where: {
        schoolId,
        sourceDeviceEventId,
        isDeleted: false,
      },
    });
  }

  private mapAttendance(attendance: Attendance): AttendanceEntity {
    return new AttendanceEntity({
      id: attendance.id,
      schoolId: attendance.schoolId,
      studentId: attendance.studentId,
      deviceId: attendance.deviceId ?? undefined,
      sourceDeviceEventId: attendance.sourceDeviceEventId ?? undefined,
      note: attendance.note ?? null,
      timestamp: attendance.timestamp,
      status: attendance.status
        ? (attendance.status as unknown as SharedAttendanceStatus)
        : SharedAttendanceStatus.Present,
      createdAt: attendance.createdAt,
      updatedAt: attendance.updatedAt,
    });
  }

  private normalizeGateDirection(
    direction: GateAttendanceDirection | string,
  ): GateAttendanceDirection {
    const normalized = direction.trim().toUpperCase();
    if (normalized !== 'ENTRY' && normalized !== 'EXIT') {
      throw new BadRequestException(`Unsupported gate direction: ${direction}`);
    }

    return normalized as GateAttendanceDirection;
  }

  private inferGateDirectionForEvent(event: DeviceEventWithDevice): GateAttendanceDirection | null {
    const payload = this.normalizeJsonObject(event.payload);
    const candidates = [
      payload.direction,
      payload.gateDirection,
      payload.eventDirection,
      payload.movement,
      payload.action,
    ];

    for (const candidate of candidates) {
      if (typeof candidate !== 'string') {
        continue;
      }

      const normalized = candidate.trim().toUpperCase();
      if (
        normalized === 'ENTRY' ||
        normalized === 'IN' ||
        normalized === 'CHECKIN' ||
        normalized === 'CHECK_IN'
      ) {
        return 'ENTRY';
      }
      if (
        normalized === 'EXIT' ||
        normalized === 'OUT' ||
        normalized === 'CHECKOUT' ||
        normalized === 'CHECK_OUT'
      ) {
        return 'EXIT';
      }
    }

    const deviceType =
      typeof event.device?.deviceType === 'string'
        ? event.device.deviceType.trim().toUpperCase()
        : '';
    const locationType =
      typeof event.device?.locationType === 'string'
        ? event.device.locationType.trim().toUpperCase()
        : '';

    if (deviceType === 'GATE_TERMINAL' || locationType === 'SchoolGate'.toUpperCase()) {
      return null;
    }

    return null;
  }

  private normalizeStoredDeviceStatus(status?: string | null): string {
    return (status ?? 'active').trim().toLowerCase();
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
        typeof metadataRecord.readerLocation === 'string'
          ? metadataRecord.readerLocation.trim()
          : '';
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

  private toUtcDateOnly(value: Date): Date {
    return new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 0, 0, 0, 0),
    );
  }

  private async loadStoredScanResolutionSnapshot(
    eventId: string,
    client: PrismaLike = this.prisma,
  ): Promise<NfcScanResolutionSnapshotRecord | null> {
    const auditClient = client as PrismaLike & {
      nfcScanResolutionSnapshots: {
        findFirst(args: Record<string, unknown>): Promise<NfcScanResolutionSnapshotRecord | null>;
      };
    };

    return (await auditClient.nfcScanResolutionSnapshots.findFirst({
      where: { eventId },
      orderBy: [{ resolvedAt: 'desc' }, { createdAt: 'desc' }],
    })) as NfcScanResolutionSnapshotRecord | null;
  }

  private async recordScanResolutionSnapshot(
    client: PrismaLike,
    params: {
      schoolId: string;
      event: DeviceEventWithDevice;
      status: 'RESOLVED' | 'FAILED' | 'IGNORED';
      tagUid?: string | null;
      tag?: NfcTagWithRelations | null;
      student?: NfcScanStudentSummaryEntity | null;
      reason?: string | null;
      payloadSnapshot?: Prisma.JsonValue;
      resolvedAt?: Date;
    },
  ): Promise<NfcScanResolutionSnapshotRecord | null> {
    const payloadSnapshot = (params.payloadSnapshot ??
      this.normalizeJsonObject(params.event.payload)) as Prisma.JsonValue;
    try {
      const auditClient = client as PrismaLike & {
        nfcScanResolutionSnapshots: {
          create(args: Record<string, unknown>): Promise<NfcScanResolutionSnapshotRecord>;
        };
      };

      const created = (await auditClient.nfcScanResolutionSnapshots.create({
        data: {
          schoolId: params.schoolId,
          eventId: params.event.id,
          deviceId: params.event.deviceId,
          tagId: params.tag?.id ?? null,
          tagUid: (params.tagUid ?? params.tag?.tagUid ?? '').trim(),
          studentId: params.student?.id ?? params.tag?.studentId ?? null,
          status: params.status,
          resolvedAt: params.resolvedAt ?? new Date(),
          payloadSnapshot,
          resolutionSnapshot: {
            tag: params.tag ? this.mapTag(params.tag) : null,
            student: params.student ?? null,
            reason: params.reason ?? null,
          },
          tagSnapshot: params.tag ? this.mapTag(params.tag) : null,
          studentSnapshot: params.student ?? null,
          errorReason: params.reason ?? null,
          createdAt: new Date(),
        },
      })) as NfcScanResolutionSnapshotRecord;

      return created;
    } catch (error) {
      this.logger.warn(
        `Failed to store NFC scan resolution snapshot for event ${params.event.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private async recordCardLifecycleEvent(
    client: PrismaLike,
    params: {
      schoolId: string;
      tagId: string;
      studentId?: string | null;
      previousTagId?: string | null;
      newTagId?: string | null;
      eventType:
        | 'ISSUED'
        | 'ASSIGNED'
        | 'ACTIVATED'
        | 'DEACTIVATED'
        | 'LOST'
        | 'STOLEN'
        | 'BROKEN'
        | 'REPLACED';
      eventAt?: Date;
      reason?: string | null;
      metadata?: Prisma.JsonValue | null;
      createdBy?: string | null;
    },
  ): Promise<void> {
    try {
      const auditClient = client as PrismaLike & {
        studentCardLifecycleEvents: {
          create(args: Record<string, unknown>): Promise<unknown>;
        };
      };

      await auditClient.studentCardLifecycleEvents.create({
        data: {
          schoolId: params.schoolId,
          studentId: params.studentId ?? null,
          tagId: params.tagId,
          previousTagId: params.previousTagId ?? null,
          newTagId: params.newTagId ?? null,
          eventType: params.eventType,
          eventAt: params.eventAt ?? new Date(),
          reason: params.reason ?? null,
          metadata: params.metadata ?? null,
          createdBy: params.createdBy ?? null,
          createdAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to store NFC lifecycle event for tag ${params.tagId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async recordCardUsageLog(
    client: PrismaLike,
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
      const auditClient = client as PrismaLike & {
        cardUsageLogs: {
          findUnique(args: Record<string, unknown>): Promise<{ id: string } | null>;
          create(args: Record<string, unknown>): Promise<unknown>;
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
        `Failed to store NFC usage log for event ${params.eventId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async listCardLifecycleEvents(
    schoolId: string,
    query: {
      studentId?: string;
      tagId?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<NfcCardHistoryResponseEntity> {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 10)));
    const skip = (page - 1) * limit;
    const where: Prisma.StudentCardLifecycleEventsWhereInput = {
      schoolId,
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.tagId ? { tagId: query.tagId } : {}),
      ...(query.from || query.to
        ? {
            eventAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.studentCardLifecycleEvents.count({ where }),
      this.prisma.studentCardLifecycleEvents.findMany({
        where,
        orderBy: [{ eventAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((row) => this.mapLifecycleEvent(row as StudentCardLifecycleEventRecord)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private async listCardUsageLogs(
    schoolId: string,
    query: {
      studentId?: string;
      tagId?: string;
      tagUid?: string;
      deviceId?: string;
      usageType?: 'GATE_ENTRY' | 'GATE_EXIT' | 'CAFETERIA_PURCHASE';
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<NfcUsageTimelineResponseEntity> {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 10)));
    const skip = (page - 1) * limit;
    const where: Prisma.CardUsageLogsWhereInput = {
      schoolId,
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.tagId ? { tagId: query.tagId } : {}),
      ...(query.tagUid ? { tagUid: query.tagUid } : {}),
      ...(query.deviceId ? { deviceId: query.deviceId } : {}),
      ...(query.usageType ? { usageType: query.usageType } : {}),
      ...(query.from || query.to
        ? {
            occurredAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.cardUsageLogs.count({ where }),
      this.prisma.cardUsageLogs.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((row) => this.mapCardUsageLog(row as CardUsageLogRecord)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private mapLifecycleEvent(row: StudentCardLifecycleEventRecord): NfcCardLifecycleEventEntity {
    return {
      id: row.id,
      schoolId: row.schoolId,
      tagId: row.tagId,
      studentId: row.studentId,
      previousTagId: row.previousTagId,
      newTagId: row.newTagId,
      eventType: row.eventType,
      eventAt: row.eventAt.toISOString(),
      reason: row.reason,
      metadata: row.metadata ? (row.metadata as unknown as Record<string, unknown>) : null,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private mapCardUsageLog(row: CardUsageLogRecord): NfcCardUsageLogEntity {
    return {
      id: row.id,
      schoolId: row.schoolId,
      eventId: row.eventId,
      deviceId: row.deviceId,
      studentId: row.studentId,
      tagId: row.tagId,
      tagUid: row.tagUid,
      usageType: row.usageType,
      locationType: row.locationType,
      locationId: row.locationId,
      locationName: row.locationName,
      occurredAt: row.occurredAt.toISOString(),
      relatedAttendanceId: row.relatedAttendanceId,
      relatedOrderId: row.relatedOrderId,
      payloadSnapshot: row.payloadSnapshot
        ? (row.payloadSnapshot as unknown as Record<string, unknown>)
        : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private mapStoredScanResolution(
    snapshot: NfcScanResolutionSnapshotRecord,
    event: DeviceEventWithDevice,
  ): NfcScanResolutionEntity {
    return {
      event: {
        id: event.id,
        schoolId: snapshot.schoolId,
        deviceId: snapshot.deviceId,
        deviceUid: event.device?.deviceUid ?? null,
        eventType: this.normalizeEventType(event.eventType),
        externalEventId: event.externalEventId ?? null,
        occurredAt: event.occurredAt.toISOString(),
        receivedAt: event.receivedAt.toISOString(),
        payload: (snapshot.payloadSnapshot ?? event.payload ?? {}) as Record<string, unknown>,
        status: this.normalizeEventStatus(event.status),
        idempotencyKey: event.idempotencyKey,
        errorReason: snapshot.errorReason ?? event.errorReason ?? null,
        processedAt: snapshot.resolvedAt
          ? snapshot.resolvedAt.toISOString()
          : event.processedAt
            ? event.processedAt.toISOString()
            : null,
        createdAt: event.createdAt.toISOString(),
      },
      tag: snapshot.tagSnapshot ? (snapshot.tagSnapshot as unknown as NfcTagEntity) : undefined,
      student: snapshot.studentSnapshot
        ? (snapshot.studentSnapshot as unknown as NfcScanStudentSummaryEntity)
        : undefined,
      status: this.normalizeEventStatus(event.status),
      errorReason: snapshot.errorReason ?? event.errorReason ?? null,
    };
  }

  private async buildScanResolution(
    schoolId: string,
    event: DeviceEventWithDevice,
    tag?: NfcTagWithRelations | null,
    student?: NfcScanStudentSummaryEntity | null,
    errorReason?: string | null,
    client: PrismaLike = this.prisma,
  ): Promise<NfcScanResolutionEntity> {
    const storedSnapshot = await this.loadStoredScanResolutionSnapshot(event.id, client);
    if (storedSnapshot && storedSnapshot.schoolId === schoolId) {
      return this.mapStoredScanResolution(storedSnapshot, event);
    }

    let resolvedTag = tag ?? null;
    let resolvedStudent = student ?? null;

    if (!resolvedTag && this.normalizeEventStatus(event.status) === 'PROCESSED') {
      const payload = this.normalizeJsonObject(event.payload);
      const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';
      if (tagUid) {
        resolvedTag = (await this.prisma.nfcTags.findFirst({
          where: {
            schoolId,
            tagUid,
          },
        })) as NfcTagWithRelations | null;

        if (resolvedTag?.studentId) {
          const studentRow = await this.prisma.students.findFirst({
            where: {
              id: resolvedTag.studentId,
              schoolId,
              isDeleted: false,
            },
            select: {
              id: true,
              schoolId: true,
              userId: true,
              gradeLevelId: true,
              classId: true,
              status: true,
            },
          });

          resolvedStudent = studentRow
            ? {
                id: studentRow.id,
                schoolId: studentRow.schoolId,
                userId: studentRow.userId,
                gradeLevelId: studentRow.gradeLevelId,
                classId: studentRow.classId,
                status: String(studentRow.status),
              }
            : null;
        }
      }
    }

    return {
      event: {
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
        errorReason: event.errorReason ?? errorReason ?? null,
        processedAt: event.processedAt ? event.processedAt.toISOString() : null,
        createdAt: event.createdAt.toISOString(),
      },
      tag: resolvedTag ? this.mapTag(resolvedTag) : undefined,
      student: resolvedStudent ?? undefined,
      status: this.normalizeEventStatus(event.status),
      errorReason: event.errorReason ?? errorReason ?? null,
    };
  }

  private normalizeJsonObject(value: Prisma.JsonValue): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }

    return {};
  }

  private normalizeEventType(value: string): DeviceEventType {
    const normalized = value.trim().toUpperCase();
    if (!DEVICE_EVENT_TYPES.includes(normalized as DeviceEventType)) {
      throw new BadRequestException(`Unsupported device event type: ${value}`);
    }
    return normalized as DeviceEventType;
  }

  private normalizeEventStatus(value: string): DeviceEventStatus {
    const normalized = value.trim().toUpperCase();
    if (!DEVICE_EVENT_STATUSES.includes(normalized as DeviceEventStatus)) {
      throw new BadRequestException(`Unsupported device event status: ${value}`);
    }
    return normalized as DeviceEventStatus;
  }

  private async ensureTagUidAvailable(
    tagUid: string,
    currentTagId?: string,
    client: PrismaLike = this.prisma,
  ): Promise<void> {
    const existing = await client.nfcTags.findUnique({
      where: { tagUid },
    });

    if (existing && existing.id !== currentTagId) {
      throw new ConflictException(`NFC tag UID "${tagUid}" already exists`);
    }
  }

  private async findActiveTagForStudent(
    schoolId: string,
    studentId: string,
    client: PrismaLike = this.prisma,
    excludeTagId?: string,
  ): Promise<NfcTagWithRelations | null> {
    return (await client.nfcTags.findFirst({
      where: {
        schoolId,
        studentId,
        status: 'ACTIVE',
        ...(excludeTagId ? { NOT: { id: excludeTagId } } : {}),
      },
    })) as NfcTagWithRelations | null;
  }

  private async ensureNoOtherActiveTag(
    schoolId: string,
    studentId: string,
    client: PrismaLike = this.prisma,
    excludeTagId?: string,
  ): Promise<void> {
    const active = await this.findActiveTagForStudent(schoolId, studentId, client, excludeTagId);
    if (active && active.id !== excludeTagId) {
      throw new ConflictException('Student already has an active NFC tag');
    }
  }

  private async acquireStudentTagLock(
    client: PrismaLike,
    schoolId: string,
    studentId: string,
  ): Promise<void> {
    if (!studentId) {
      return;
    }

    const executor = client as PrismaLike & {
      $executeRaw?: (...args: unknown[]) => Promise<unknown>;
    };

    if (typeof executor.$executeRaw !== 'function') {
      return;
    }

    const lockKey = `nfc-student:${schoolId}:${studentId}`;
    await executor.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  }

  private async markEventIgnored(
    client: PrismaLike,
    event: DeviceEventWithDevice,
    reason: string,
  ): Promise<void> {
    try {
      const updated = await client.deviceEvents.update({
        where: { id: event.id },
        data: {
          status: 'IGNORED',
          processedAt: new Date(),
          errorReason: reason,
        },
      });

      const payload = this.normalizeJsonObject(updated.payload);
      const tagUid = typeof payload.tagUid === 'string' ? payload.tagUid.trim() : '';
      await this.recordScanResolutionSnapshot(client, {
        schoolId: event.schoolId,
        event: updated as DeviceEventWithDevice,
        status: 'IGNORED',
        tagUid,
        reason,
        payloadSnapshot: payload as Prisma.JsonValue,
        resolvedAt: updated.processedAt ?? new Date(),
      });
    } catch (error) {
      this.logger.warn(
        `Failed to mark NFC event ${event.id} as ignored: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private mapTag(tag: NfcTagWithRelations | NfcTagWithBrokenAt): NfcTagEntity {
    return {
      id: tag.id,
      schoolId: tag.schoolId ?? null,
      studentId: tag.studentId ?? null,
      previousStudentId: tag.previousStudentId ?? null,
      tagUid: tag.tagUid,
      status: this.normalizeStoredStatus(tag.status),
      issuedAt: this.toIso(tag.issuedAt),
      assignedAt: this.toIso(tag.assignedAt),
      activatedAt: this.toIso(tag.activatedAt),
      deactivatedAt: this.toIso(tag.deactivatedAt),
      brokenAt: this.toIso((tag as NfcTagWithBrokenAt).brokenAt ?? null),
      lostAt: this.toIso(tag.lostAt),
      stolenAt: this.toIso(tag.stolenAt),
      replacedAt: this.toIso(tag.replacedAt),
      replacedByTagId: tag.replacedByTagId ?? null,
      createdAt: this.toIso(tag.createdAt),
      updatedAt: this.toIso(tag.updatedAt),
    };
  }

  private normalizeStoredStatus(value?: string | null): NfcTagStatus {
    const normalized = (value ?? 'UNASSIGNED').trim().toUpperCase();
    if (!NFC_TAG_STATUSES.includes(normalized as NfcTagStatus)) {
      return 'UNASSIGNED';
    }
    return normalized as NfcTagStatus;
  }

  private toStorageStatus(value: NfcTagStatus | string): string {
    const normalized = value.trim().toUpperCase();
    if (!NFC_TAG_STATUSES.includes(normalized as NfcTagStatus)) {
      throw new BadRequestException(`Unsupported NFC tag status: ${value}`);
    }
    return normalized;
  }

  private toIso(value?: Date | null): string | null {
    return value ? value.toISOString() : null;
  }
}
