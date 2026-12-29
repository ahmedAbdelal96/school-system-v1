import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AbsenceType, LeaveStatus, Prisma, RequestStatus, StaffRequestType } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { AuditAction, AuditEntity, AuditLogsService } from '../../platform/audit-logs';
import { OutboxService } from '../../engagement/notifications/services/outbox.service';
import {
  CancelRequestDto,
  CreateEarlyLeaveDto,
  CreateParentAbsenceDto,
  CreateStaffRequestDto,
  OperationalRequestStatus,
  ParentRequestKind,
  QueryOperationalRequestsDto,
  ReviewRequestDto,
  StaffRequestKind,
} from './dto/operational-request.dto';

export interface OperationalRequestResponse {
  id: string;
  kind: 'STUDENT_ABSENCE' | 'STUDENT_EARLY_LEAVE' | 'STAFF_LEAVE' | 'STAFF_GENERAL_REQUEST';
  status: OperationalRequestStatus;
  schoolId: string;
  requester: { id: string; fullName: string; nameAr?: string | null };
  student?: { id: string; studentCode: string; fullName: string; nameAr?: string | null } | null;
  fromDate: string;
  toDate: string;
  requestedLeaveTime?: string | null;
  reason: string;
  note?: string | null;
  details?: string | null;
  pickupDetails?: string | null;
  academicContext?: {
    academicYearId: string;
    gradeLevelId: string;
    classId?: string | null;
  } | null;
  review?: {
    reviewedBy?: string | null;
    reviewedAt?: string | null;
    comment?: string | null;
  } | null;
  attachments: Array<{ id: string; uploadId: string; name: string; url: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedOperationalRequestsResponse {
  data: OperationalRequestResponse[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const absenceSelect = Prisma.validator<Prisma.AbsenceRequestsSelect>()({
  id: true,
  schoolId: true,
  type: true,
  fromDate: true,
  toDate: true,
  requestedLeaveTime: true,
  reason: true,
  note: true,
  pickupDetails: true,
  academicYearId: true,
  gradeLevelId: true,
  classId: true,
  status: true,
  reviewedBy: true,
  reviewedAt: true,
  reviewNotes: true,
  createdAt: true,
  updatedAt: true,
  parent: {
    select: {
      id: true,
      userId: true,
      users: { select: { id: true, fullName: true, nameAr: true } },
    },
  },
  student: {
    select: {
      id: true,
      studentCode: true,
      users: { select: { fullName: true, nameAr: true } },
    },
  },
  attachments: {
    select: {
      id: true,
      uploadId: true,
      upload: { select: { originalName: true, url: true } },
    },
  },
});

const leaveSelect = Prisma.validator<Prisma.LeavesSelect>()({
  id: true,
  schoolId: true,
  userId: true,
  requestType: true,
  startDate: true,
  endDate: true,
  status: true,
  reason: true,
  details: true,
  reviewedBy: true,
  reviewedAt: true,
  reviewNotes: true,
  createdAt: true,
  updatedAt: true,
  users: { select: { id: true, fullName: true, nameAr: true } },
  attachments: {
    select: {
      id: true,
      uploadId: true,
      upload: { select: { originalName: true, url: true } },
    },
  },
});

type AbsenceRecord = Prisma.AbsenceRequestsGetPayload<{ select: typeof absenceSelect }>;
type LeaveRecord = Prisma.LeavesGetPayload<{ select: typeof leaveSelect }>;

@Injectable()
export class OperationalRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly outbox: OutboxService,
  ) {}

  async createParentAbsence(
    dto: CreateParentAbsenceDto,
    studentId: string,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<OperationalRequestResponse> {
    if (!studentId) throw new BadRequestException('studentId is required');
    const parent = await this.getParentForUser(user.sub, schoolId);
    await this.assertParentOwnsStudent(user.sub, studentId, schoolId);
    const context = await this.getStudentAcademicContext(studentId, schoolId);
    const fromDate = this.parseDateOnly(dto.fromDate);
    const toDate = dto.toDate ? this.parseDateOnly(dto.toDate) : fromDate;
    this.assertDateRange(fromDate, toDate);
    this.assertInsideAcademicYear(fromDate, toDate, context.academicYear);
    const attachmentIds = await this.validateAttachments(dto.attachmentIds, user.sub, schoolId);

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.idempotencyKey) {
        const existing = await tx.absenceRequests.findFirst({
          where: { schoolId, parentId: parent.id, idempotencyKey: dto.idempotencyKey },
          select: { id: true },
        });
        if (existing) return existing;
      }

      const duplicate = await tx.absenceRequests.findFirst({
        where: {
          schoolId,
          parentId: parent.id,
          studentId,
          type: AbsenceType.Absence,
          fromDate,
          toDate,
          status: { in: [RequestStatus.Pending, RequestStatus.Approved] },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('A matching absence request already exists');

      const request = await tx.absenceRequests.create({
        data: {
          schoolId,
          studentId,
          parentId: parent.id,
          type: AbsenceType.Absence,
          fromDate,
          toDate,
          reason: dto.reason.trim(),
          note: dto.note?.trim(),
          academicYearId: context.academicYear.id,
          gradeLevelId: context.enrollment.gradeLevelId,
          classId: context.enrollment.classId,
          idempotencyKey: dto.idempotencyKey?.trim(),
        },
        select: { id: true },
      });
      if (attachmentIds.length)
        await tx.absenceRequestAttachments.createMany({
          data: attachmentIds.map((uploadId) => ({
            schoolId,
            requestId: request.id,
            uploadId,
            addedByUserId: user.sub,
          })),
        });
      return request;
    });

    const response = await this.getAbsence(created.id, schoolId);
    await this.auditCreate(user.sub, schoolId, response);
    await this.publish('operational-request.created', response, schoolId);
    return response;
  }

  async createEarlyLeave(
    dto: CreateEarlyLeaveDto,
    studentId: string,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<OperationalRequestResponse> {
    if (!studentId) throw new BadRequestException('studentId is required');
    const parent = await this.getParentForUser(user.sub, schoolId);
    await this.assertParentOwnsStudent(user.sub, studentId, schoolId);
    const context = await this.getStudentAcademicContext(studentId, schoolId);
    const date = this.parseDateOnly(dto.date);
    this.assertInsideAcademicYear(date, date, context.academicYear);
    const requestedLeaveTime = this.parseTime(dto.requestedLeaveTime);
    const attachmentIds = await this.validateAttachments(dto.attachmentIds, user.sub, schoolId);

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.idempotencyKey) {
        const existing = await tx.absenceRequests.findFirst({
          where: { schoolId, parentId: parent.id, idempotencyKey: dto.idempotencyKey },
          select: { id: true },
        });
        if (existing) return existing;
      }
      const duplicate = await tx.absenceRequests.findFirst({
        where: {
          schoolId,
          parentId: parent.id,
          studentId,
          type: AbsenceType.EarlyLeave,
          fromDate: date,
          status: { in: [RequestStatus.Pending, RequestStatus.Approved] },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('A matching early-leave request already exists');

      const request = await tx.absenceRequests.create({
        data: {
          schoolId,
          studentId,
          parentId: parent.id,
          type: AbsenceType.EarlyLeave,
          fromDate: date,
          reason: dto.reason.trim(),
          pickupDetails: dto.pickupDetails?.trim(),
          requestedLeaveTime,
          academicYearId: context.academicYear.id,
          gradeLevelId: context.enrollment.gradeLevelId,
          classId: context.enrollment.classId,
          idempotencyKey: dto.idempotencyKey?.trim(),
        },
        select: { id: true },
      });
      if (attachmentIds.length)
        await tx.absenceRequestAttachments.createMany({
          data: attachmentIds.map((uploadId) => ({
            schoolId,
            requestId: request.id,
            uploadId,
            addedByUserId: user.sub,
          })),
        });
      return request;
    });

    const response = await this.getAbsence(created.id, schoolId);
    await this.auditCreate(user.sub, schoolId, response);
    await this.publish('operational-request.created', response, schoolId);
    return response;
  }

  async createStaffRequest(
    dto: CreateStaffRequestDto,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<OperationalRequestResponse> {
    await this.assertStaffOrTeacher(user.sub, schoolId);
    const startDate = this.parseDateOnly(dto.startDate);
    const endDate = this.parseDateOnly(dto.endDate);
    this.assertDateRange(startDate, endDate);
    const attachmentIds = await this.validateAttachments(dto.attachmentIds, user.sub, schoolId);
    const requestType =
      dto.requestType === StaffRequestKind.LEAVE
        ? StaffRequestType.LEAVE
        : StaffRequestType.GENERAL_REQUEST;

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.idempotencyKey) {
        const existing = await tx.leaves.findFirst({
          where: { schoolId, userId: user.sub, idempotencyKey: dto.idempotencyKey },
          select: { id: true },
        });
        if (existing) return existing;
      }
      const duplicate = await tx.leaves.findFirst({
        where: {
          schoolId,
          userId: user.sub,
          requestType,
          startDate,
          endDate,
          status: { in: [LeaveStatus.Pending, LeaveStatus.Approved] },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('A matching staff request already exists');

      const request = await tx.leaves.create({
        data: {
          schoolId,
          userId: user.sub,
          requestType,
          startDate,
          endDate,
          reason: dto.reason.trim(),
          details: dto.details?.trim(),
          idempotencyKey: dto.idempotencyKey?.trim(),
          submittedAt: new Date(),
        },
        select: { id: true },
      });
      if (attachmentIds.length)
        await tx.staffRequestAttachments.createMany({
          data: attachmentIds.map((uploadId) => ({
            schoolId,
            requestId: request.id,
            uploadId,
            addedByUserId: user.sub,
          })),
        });
      return request;
    });

    const response = await this.getLeave(created.id, schoolId);
    await this.auditCreate(user.sub, schoolId, response);
    await this.publish('operational-request.created', response, schoolId);
    return response;
  }

  async listParentRequests(
    query: QueryOperationalRequestsDto,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<PaginatedOperationalRequestsResponse> {
    const parent = await this.getParentForUser(user.sub, schoolId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.AbsenceRequestsWhereInput = {
      schoolId,
      parentId: parent.id,
      ...(query.status ? { status: this.mapAbsenceStatus(query.status) } : {}),
      ...(query.parentType
        ? {
            type:
              query.parentType === ParentRequestKind.ABSENCE
                ? AbsenceType.Absence
                : AbsenceType.EarlyLeave,
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.absenceRequests.findMany({
        where,
        select: absenceSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.absenceRequests.count({ where }),
    ]);
    return this.paginate(
      rows.map((row) => this.mapAbsence(row)),
      page,
      limit,
      total,
    );
  }

  async listStaffRequests(
    query: QueryOperationalRequestsDto,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<PaginatedOperationalRequestsResponse> {
    await this.assertStaffOrTeacher(user.sub, schoolId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.LeavesWhereInput = {
      schoolId,
      userId: user.sub,
      ...(query.status ? { status: this.mapLeaveStatus(query.status) } : {}),
      ...(query.staffType
        ? {
            requestType:
              query.staffType === StaffRequestKind.LEAVE
                ? StaffRequestType.LEAVE
                : StaffRequestType.GENERAL_REQUEST,
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.leaves.findMany({
        where,
        select: leaveSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.leaves.count({ where }),
    ]);
    return this.paginate(
      rows.map((row) => this.mapLeave(row)),
      page,
      limit,
      total,
    );
  }

  async listManagementRequests(
    query: QueryOperationalRequestsDto,
    schoolId: string,
  ): Promise<PaginatedOperationalRequestsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const take = Math.min(100, page * limit + limit);
    const absenceWhere: Prisma.AbsenceRequestsWhereInput = {
      schoolId,
      ...(query.status ? { status: this.mapAbsenceStatus(query.status) } : {}),
      ...(query.parentType
        ? {
            type:
              query.parentType === ParentRequestKind.ABSENCE
                ? AbsenceType.Absence
                : AbsenceType.EarlyLeave,
          }
        : {}),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.requesterId ? { parent: { userId: query.requesterId } } : {}),
      ...(!query.staffType
        ? {
            fromDate: {
              ...(query.fromDate ? { gte: this.parseDateOnly(query.fromDate) } : {}),
              ...(query.toDate ? { lte: this.parseDateOnly(query.toDate) } : {}),
            },
          }
        : {}),
    };
    const leaveWhere: Prisma.LeavesWhereInput = {
      schoolId,
      ...(query.status ? { status: this.mapLeaveStatus(query.status) } : {}),
      ...(query.staffType
        ? {
            requestType:
              query.staffType === StaffRequestKind.LEAVE
                ? StaffRequestType.LEAVE
                : StaffRequestType.GENERAL_REQUEST,
          }
        : {}),
      ...(query.requesterId ? { userId: query.requesterId } : {}),
      ...(!query.parentType
        ? {
            startDate: {
              ...(query.fromDate ? { gte: this.parseDateOnly(query.fromDate) } : {}),
              ...(query.toDate ? { lte: this.parseDateOnly(query.toDate) } : {}),
            },
          }
        : {}),
    };
    const [[absenceRows, absenceTotal], [leaveRows, leaveTotal]] = await Promise.all([
      query.staffType
        ? Promise.resolve([[], 0] as const)
        : Promise.all([
            this.prisma.absenceRequests.findMany({
              where: absenceWhere,
              select: absenceSelect,
              orderBy: { createdAt: 'desc' },
              take,
            }),
            this.prisma.absenceRequests.count({ where: absenceWhere }),
          ]),
      query.parentType
        ? Promise.resolve([[], 0] as const)
        : Promise.all([
            this.prisma.leaves.findMany({
              where: leaveWhere,
              select: leaveSelect,
              orderBy: { createdAt: 'desc' },
              take,
            }),
            this.prisma.leaves.count({ where: leaveWhere }),
          ]),
    ]);
    const merged = [
      ...absenceRows.map((row) => this.mapAbsence(row)),
      ...leaveRows.map((row) => this.mapLeave(row)),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return this.paginate(
      merged.slice((page - 1) * limit, page * limit),
      page,
      limit,
      absenceTotal + leaveTotal,
    );
  }

  async getParentRequest(
    id: string,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<OperationalRequestResponse> {
    const parent = await this.getParentForUser(user.sub, schoolId);
    const request = await this.prisma.absenceRequests.findFirst({
      where: { id, schoolId, parentId: parent.id },
      select: absenceSelect,
    });
    if (!request) throw new NotFoundException('Request not found');
    return this.mapAbsence(request);
  }

  async getStaffRequest(
    id: string,
    user: AuthUserContext,
    schoolId: string,
  ): Promise<OperationalRequestResponse> {
    await this.assertStaffOrTeacher(user.sub, schoolId);
    const request = await this.prisma.leaves.findFirst({
      where: { id, schoolId, userId: user.sub },
      select: leaveSelect,
    });
    if (!request) throw new NotFoundException('Request not found');
    return this.mapLeave(request);
  }

  async getManagementRequest(id: string, schoolId: string): Promise<OperationalRequestResponse> {
    const absence = await this.prisma.absenceRequests.findFirst({
      where: { id, schoolId },
      select: absenceSelect,
    });
    if (absence) return this.mapAbsence(absence);
    const leave = await this.prisma.leaves.findFirst({
      where: { id, schoolId },
      select: leaveSelect,
    });
    if (leave) return this.mapLeave(leave);
    throw new NotFoundException('Request not found');
  }

  async cancelParentRequest(
    id: string,
    dto: CancelRequestDto,
    user: AuthUserContext,
    schoolId: string,
  ) {
    const current = await this.getParentRequest(id, user, schoolId);
    const result = await this.prisma.absenceRequests.updateMany({
      where: { id, schoolId, status: RequestStatus.Pending },
      data: {
        status: RequestStatus.Cancelled,
        reviewedBy: user.sub,
        reviewedAt: new Date(),
        reviewNotes: dto.reason?.trim(),
      },
    });
    if (result.count !== 1) throw new ConflictException('Only pending requests can be cancelled');
    const updated = await this.getParentRequest(id, user, schoolId);
    await this.auditTransition(
      user.sub,
      schoolId,
      updated,
      current.status,
      updated.status,
      dto.reason,
    );
    return updated;
  }

  async cancelStaffRequest(
    id: string,
    dto: CancelRequestDto,
    user: AuthUserContext,
    schoolId: string,
  ) {
    const current = await this.getStaffRequest(id, user, schoolId);
    const result = await this.prisma.leaves.updateMany({
      where: { id, schoolId, userId: user.sub, status: LeaveStatus.Pending },
      data: {
        status: LeaveStatus.Cancelled,
        cancelledBy: user.sub,
        cancelledAt: new Date(),
        reviewNotes: dto.reason?.trim(),
      },
    });
    if (result.count !== 1) throw new ConflictException('Only pending requests can be cancelled');
    const updated = await this.getStaffRequest(id, user, schoolId);
    await this.auditTransition(
      user.sub,
      schoolId,
      updated,
      current.status,
      updated.status,
      dto.reason,
    );
    return updated;
  }

  async approve(id: string, dto: ReviewRequestDto, user: AuthUserContext, schoolId: string) {
    return this.review(id, dto, user, schoolId, true);
  }

  async reject(id: string, dto: ReviewRequestDto, user: AuthUserContext, schoolId: string) {
    if (!dto.comment?.trim()) throw new BadRequestException('A rejection comment is required');
    return this.review(id, dto, user, schoolId, false);
  }

  private async review(
    id: string,
    dto: ReviewRequestDto,
    user: AuthUserContext,
    schoolId: string,
    approve: boolean,
  ) {
    const current = await this.getManagementRequest(id, schoolId);
    const next = approve ? OperationalRequestStatus.APPROVED : OperationalRequestStatus.REJECTED;
    if (current.kind === 'STUDENT_ABSENCE' || current.kind === 'STUDENT_EARLY_LEAVE') {
      const result = await this.prisma.absenceRequests.updateMany({
        where: { id, schoolId, status: RequestStatus.Pending },
        data: {
          status: approve ? RequestStatus.Approved : RequestStatus.Rejected,
          reviewedBy: user.sub,
          reviewedAt: new Date(),
          reviewNotes: dto.comment?.trim(),
        },
      });
      if (result.count !== 1) throw new ConflictException('Only pending requests can be reviewed');
    } else {
      const result = await this.prisma.leaves.updateMany({
        where: { id, schoolId, status: LeaveStatus.Pending },
        data: {
          status: approve ? LeaveStatus.Approved : LeaveStatus.Rejected,
          reviewedBy: user.sub,
          reviewedAt: new Date(),
          reviewNotes: dto.comment?.trim(),
        },
      });
      if (result.count !== 1) throw new ConflictException('Only pending requests can be reviewed');
    }
    const updated = await this.getManagementRequest(id, schoolId);
    await this.auditTransition(user.sub, schoolId, updated, current.status, next, dto.comment);
    await this.publish(
      `operational-request.${approve ? 'approved' : 'rejected'}`,
      updated,
      schoolId,
    );
    return updated;
  }

  private async getParentForUser(userId: string, schoolId: string) {
    const parent = await this.prisma.parents.findFirst({
      where: { userId, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!parent) throw new ForbiddenException('The current user is not a parent in this school');
    return parent;
  }

  private async assertParentOwnsStudent(userId: string, studentId: string, schoolId: string) {
    const link = await this.prisma.parentStudents.findFirst({
      where: { parentId: userId, studentId, schoolId },
      select: { id: true },
    });
    if (!link) throw new ForbiddenException('The student is not linked to this parent');
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found in this school');
  }

  private async assertStaffOrTeacher(userId: string, schoolId: string) {
    const [staff, teacher] = await Promise.all([
      this.prisma.staff.findFirst({
        where: { userId, schoolId, isDeleted: false },
        select: { id: true },
      }),
      this.prisma.teachers.findFirst({
        where: { userId, schoolId, isDeleted: false },
        select: { id: true },
      }),
    ]);
    if (!staff && !teacher)
      throw new ForbiddenException('The current user is not staff or teacher in this school');
  }

  private async getStudentAcademicContext(studentId: string, schoolId: string) {
    const academicYear = await this.prisma.academicYears.findFirst({
      where: { schoolId, status: 'active', deletedAt: null },
      orderBy: { startDate: 'desc' },
    });
    if (!academicYear)
      throw new BadRequestException('No active academic year is configured for this school');
    const enrollment = await this.prisma.studentAcademicYears.findFirst({
      where: { studentId, schoolId, academicYearId: academicYear.id },
      select: { gradeLevelId: true, classId: true },
    });
    if (!enrollment)
      throw new BadRequestException('The student has no enrollment in the active academic year');
    return { academicYear, enrollment };
  }

  private async validateAttachments(
    attachmentIds: string[] | undefined,
    userId: string,
    schoolId: string,
  ) {
    const ids = [...new Set(attachmentIds ?? [])];
    if (!ids.length) return [];
    const uploads = await this.prisma.uploads.findMany({
      where: { id: { in: ids }, schoolId, uploadedBy: userId, isDeleted: false },
      select: { id: true },
    });
    if (uploads.length !== ids.length)
      throw new BadRequestException('One or more attachments are not owned by this school/user');
    return ids;
  }

  private parseDateOnly(value: string) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Invalid date');
    return date;
  }

  private parseTime(value: string) {
    const [hours, minutes] = value.split(':').map(Number);
    const date = new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Invalid time');
    return date;
  }

  private assertDateRange(start: Date, end: Date) {
    if (start > end)
      throw new BadRequestException('The end date must be on or after the start date');
  }

  private assertInsideAcademicYear(
    start: Date,
    end: Date,
    year: { startDate: Date; endDate: Date },
  ) {
    if (start < year.startDate || end > year.endDate)
      throw new BadRequestException('The request dates must be inside the active academic year');
  }

  private mapAbsenceStatus(status: OperationalRequestStatus): RequestStatus {
    return RequestStatus[(status[0] + status.slice(1).toLowerCase()) as keyof typeof RequestStatus];
  }

  private mapLeaveStatus(status: OperationalRequestStatus): LeaveStatus {
    return LeaveStatus[(status[0] + status.slice(1).toLowerCase()) as keyof typeof LeaveStatus];
  }

  private paginate(
    data: OperationalRequestResponse[],
    page: number,
    limit: number,
    total: number,
  ): PaginatedOperationalRequestsResponse {
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  private mapAbsence(row: AbsenceRecord): OperationalRequestResponse {
    return {
      id: row.id,
      kind: row.type === AbsenceType.Absence ? 'STUDENT_ABSENCE' : 'STUDENT_EARLY_LEAVE',
      status: row.status.toUpperCase() as OperationalRequestStatus,
      schoolId: row.schoolId,
      requester: row.parent.users,
      student: {
        id: row.student.id,
        studentCode: row.student.studentCode,
        fullName: row.student.users?.fullName ?? '',
        nameAr: row.student.users?.nameAr,
      },
      fromDate: this.dateString(row.fromDate),
      toDate: this.dateString(row.toDate ?? row.fromDate),
      requestedLeaveTime: row.requestedLeaveTime ? this.timeString(row.requestedLeaveTime) : null,
      reason: row.reason,
      note: row.note,
      pickupDetails: row.pickupDetails,
      academicContext:
        row.academicYearId && row.gradeLevelId
          ? {
              academicYearId: row.academicYearId,
              gradeLevelId: row.gradeLevelId,
              classId: row.classId,
            }
          : null,
      review:
        row.reviewedAt || row.reviewedBy || row.reviewNotes
          ? {
              reviewedBy: row.reviewedBy,
              reviewedAt: row.reviewedAt?.toISOString() ?? null,
              comment: row.reviewNotes,
            }
          : null,
      attachments: row.attachments.map((attachment) => ({
        id: attachment.id,
        uploadId: attachment.uploadId,
        name: attachment.upload.originalName,
        url: attachment.upload.url,
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapLeave(row: LeaveRecord): OperationalRequestResponse {
    const kind =
      row.requestType === StaffRequestType.LEAVE ? 'STAFF_LEAVE' : 'STAFF_GENERAL_REQUEST';
    return {
      id: row.id,
      kind,
      status: (row.status ?? LeaveStatus.Pending).toUpperCase() as OperationalRequestStatus,
      schoolId: row.schoolId ?? '',
      requester: row.users ?? { id: row.userId ?? '', fullName: '', nameAr: null },
      fromDate: this.dateString(row.startDate),
      toDate: this.dateString(row.endDate),
      reason: row.reason ?? '',
      details: row.details,
      review:
        row.reviewedAt || row.reviewedBy || row.reviewNotes
          ? {
              reviewedBy: row.reviewedBy,
              reviewedAt: row.reviewedAt?.toISOString() ?? null,
              comment: row.reviewNotes,
            }
          : null,
      attachments: row.attachments.map((attachment) => ({
        id: attachment.id,
        uploadId: attachment.uploadId,
        name: attachment.upload.originalName,
        url: attachment.upload.url,
      })),
      createdAt: (row.createdAt ?? row.startDate).toISOString(),
      updatedAt: (row.updatedAt ?? row.startDate).toISOString(),
    };
  }

  private dateString(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private timeString(date: Date) {
    return date.toISOString().slice(11, 16);
  }

  private async getAbsence(id: string, schoolId: string) {
    const row = await this.prisma.absenceRequests.findFirst({
      where: { id, schoolId },
      select: absenceSelect,
    });
    if (!row) throw new NotFoundException('Request not found');
    return this.mapAbsence(row);
  }

  private async getLeave(id: string, schoolId: string) {
    const row = await this.prisma.leaves.findFirst({
      where: { id, schoolId },
      select: leaveSelect,
    });
    if (!row) throw new NotFoundException('Request not found');
    return this.mapLeave(row);
  }

  private async auditCreate(userId: string, schoolId: string, request: OperationalRequestResponse) {
    await this.auditLogs.logUserAction(
      userId,
      schoolId,
      AuditAction.CREATE,
      AuditEntity.OPERATIONAL_REQUEST,
      request.id,
      undefined,
      { kind: request.kind, status: request.status },
    );
  }

  private async auditTransition(
    userId: string,
    schoolId: string,
    request: OperationalRequestResponse,
    oldStatus: OperationalRequestStatus,
    newStatus: OperationalRequestStatus,
    reason?: string,
  ) {
    await this.auditLogs.logUserAction(
      userId,
      schoolId,
      AuditAction.REQUEST_STATUS_CHANGED,
      AuditEntity.OPERATIONAL_REQUEST,
      request.id,
      { status: oldStatus },
      { status: newStatus, reason: reason ?? null },
    );
    await this.publish(`operational-request.${newStatus.toLowerCase()}`, request, schoolId);
  }

  private async publish(eventType: string, request: OperationalRequestResponse, schoolId: string) {
    try {
      await this.outbox.createEvent({
        aggregateType: 'OperationalRequest',
        aggregateId: request.id,
        eventType,
        schoolId,
        payload: {
          requestId: request.id,
          kind: request.kind,
          status: request.status,
          requesterId: request.requester.id,
        },
        idempotencyScope: 'operational-request',
        idempotencyKey: `${eventType}:${request.id}`,
      });
    } catch {
      // The request state is already committed; outbox retry must not undo it.
    }
  }
}
