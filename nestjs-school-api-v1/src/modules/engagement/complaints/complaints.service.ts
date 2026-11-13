import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ComplaintHistoryAction, ComplaintStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AuditLogsService } from '../../platform/audit-logs/audit-logs.service';
import { AuditAction, AuditEntity } from '../../platform/audit-logs/dto';
import { OutboxService } from '../notifications/services/outbox.service';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import {
  ChangeComplaintStatusDto,
  CreateComplaintDto,
  CreateInternalNoteDto,
  CreatePublicResponseDto,
  QueryComplaintsDto,
  QueryMyComplaintsDto,
} from './dto/complaint.dto';

const detailInclude = {
  category: true,
  history: { orderBy: { createdAt: 'asc' as const } },
  publicResponses: { orderBy: { createdAt: 'asc' as const } },
  attachments: {
    include: {
      upload: { select: { id: true, originalName: true, url: true, mimeType: true, size: true } },
    },
  },
  relatedStudent: { select: { id: true, userId: true, gradeLevelId: true, classId: true } },
  creator: { select: { id: true, fullName: true, nameAr: true, email: true } },
} satisfies Prisma.ComplaintsInclude;

type ComplaintCategoryRow = {
  id: string;
  schoolId: string | null;
  name: string;
  nameAr: string | null;
  isActive: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
};

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly outbox: OutboxService,
  ) {}

  async categories(schoolId: string) {
    return this.prisma.$queryRaw<ComplaintCategoryRow[]>(Prisma.sql`
      SELECT
        "_id" AS "id",
        "schoolId",
        "name",
        "nameAr",
        "isActive",
        "createdAt",
        "updatedAt"
      FROM "complaint_categories"
      WHERE "isActive" = true
        AND ("schoolId" = CAST(${schoolId} AS uuid) OR "schoolId" IS NULL)
      ORDER BY "schoolId" DESC NULLS LAST, "name" ASC
    `);
  }

  async create(dto: CreateComplaintDto, user: AuthUserContext, schoolId: string) {
    const [category] = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "_id" AS "id"
      FROM "complaint_categories"
      WHERE "_id" = CAST(${dto.categoryId} AS uuid)
        AND "isActive" = true
        AND ("schoolId" = CAST(${schoolId} AS uuid) OR "schoolId" IS NULL)
      LIMIT 1
    `);
    if (!category)
      throw new BadRequestException('Complaint category is not available for this school');

    if (dto.relatedStudentId) {
      const student = await this.prisma.students.findFirst({
        where: { id: dto.relatedStudentId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!student) throw new BadRequestException('Related student does not belong to this school');

      // Parents may only associate a complaint with one of their linked children.
      // The frontend list is not a security boundary, so enforce the relationship here too.
      if (user.activePersona === 'Parent' || user.roles.includes('Parent')) {
        const parentStudentLink = await this.prisma.parentStudents.findFirst({
          where: { parentId: user.sub, studentId: dto.relatedStudentId, schoolId },
          select: { id: true },
        });
        if (!parentStudentLink)
          throw new BadRequestException('Related student is not linked to this parent');
      }
    }

    const attachmentIds = [...new Set(dto.attachmentIds ?? [])];
    if (attachmentIds.length) {
      const uploads = await this.prisma.uploads.findMany({
        where: { id: { in: attachmentIds }, schoolId, uploadedBy: user.sub, isDeleted: false },
        select: { id: true },
      });
      if (uploads.length !== attachmentIds.length)
        throw new BadRequestException('One or more attachments are not owned by this school/user');
    }

    const complaint = await this.prisma.$transaction(async (tx) => {
      const created = await tx.complaints.create({
        data: {
          schoolId,
          createdByUserId: user.sub,
          relatedStudentId: dto.relatedStudentId,
          categoryId: dto.categoryId,
          subject: dto.subject.trim(),
          description: dto.description.trim(),
          status: ComplaintStatus.SUBMITTED,
        },
      });
      await tx.complaintHistory.create({
        data: {
          schoolId,
          complaintId: created.id,
          oldStatus: null,
          newStatus: ComplaintStatus.SUBMITTED,
          action: ComplaintHistoryAction.CREATED,
          performedByUserId: user.sub,
        },
      });
      if (attachmentIds.length)
        await tx.complaintAttachments.createMany({
          data: attachmentIds.map((uploadId) => ({
            schoolId,
            complaintId: created.id,
            uploadId,
            addedByUserId: user.sub,
          })),
        });
      if (attachmentIds.length)
        await tx.uploads.updateMany({
          where: { id: { in: attachmentIds }, schoolId, uploadedBy: user.sub, isDeleted: false },
          data: {
            relatedEntity: 'complaints',
            relatedEntityId: created.id,
            accessLevel: 'Authorized',
          },
        });
      return created;
    });

    await this.auditLogs.logUserAction(
      user.sub,
      schoolId,
      AuditAction.CREATE,
      AuditEntity.COMPLAINT,
      complaint.id,
      undefined,
      { status: complaint.status },
    );
    await this.publishEvent('complaint.submitted', complaint.id, schoolId, {
      complaintId: complaint.id,
      createdByUserId: user.sub,
    });
    return this.getMine(complaint.id, user.sub, schoolId);
  }

  async listMine(query: QueryMyComplaintsDto, userId: string, schoolId: string) {
    return this.list({ ...query }, schoolId, userId, false);
  }

  async listManagement(query: QueryComplaintsDto, schoolId: string) {
    return this.list(query, schoolId, undefined, true);
  }

  private async list(
    query: QueryComplaintsDto,
    schoolId: string,
    userId?: string,
    management = false,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.ComplaintsWhereInput = {
      schoolId,
      ...(userId ? { createdByUserId: userId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.createdByUserId && management ? { createdByUserId: query.createdByUserId } : {}),
    };
    if (query.fromDate || query.toDate)
      where.createdAt = {
        ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
        ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
      };
    if (query.search)
      where.OR = [
        { subject: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    const [data, total] = await this.prisma.$transaction([
      this.prisma.complaints.findMany({
        where,
        include: {
          category: true,
          relatedStudent: { select: { id: true, userId: true } },
          creator: { select: { id: true, fullName: true, nameAr: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.complaints.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getMine(id: string, userId: string, schoolId: string) {
    const complaint = await this.prisma.complaints.findFirst({
      where: { id, schoolId, createdByUserId: userId },
      include: { ...detailInclude, internalNotes: false },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');
    return complaint;
  }

  async getManagementDetail(id: string, schoolId: string) {
    const complaint = await this.prisma.complaints.findFirst({
      where: { id, schoolId },
      include: {
        ...detailInclude,
        internalNotes: {
          orderBy: { createdAt: 'asc' },
          include: { creator: { select: { id: true, fullName: true, nameAr: true } } },
        },
      },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');
    return { ...complaint, allowedActions: this.allowedActions(complaint.status) };
  }

  async changeStatus(
    id: string,
    dto: ChangeComplaintStatusDto,
    user: AuthUserContext,
    schoolId: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const complaint = await tx.complaints.findFirst({ where: { id, schoolId } });
      if (!complaint) throw new NotFoundException('Complaint not found');
      this.assertTransition(complaint.status, dto.status, dto);
      const updated = await tx.complaints.update({ where: { id }, data: { status: dto.status } });
      await tx.complaintHistory.create({
        data: {
          schoolId,
          complaintId: id,
          oldStatus: complaint.status,
          newStatus: dto.status,
          action: this.historyAction(dto.status),
          reason: dto.reason,
          performedByUserId: user.sub,
        },
      });
      if (dto.status === ComplaintStatus.RESOLVED && dto.publicResponse)
        await tx.complaintPublicResponses.create({
          data: {
            schoolId,
            complaintId: id,
            response: dto.publicResponse.trim(),
            createdByUserId: user.sub,
          },
        });
      return updated;
    });
    await this.auditLogs.logUserAction(
      user.sub,
      schoolId,
      AuditAction.UPDATE,
      AuditEntity.COMPLAINT,
      id,
      undefined,
      { status: result.status },
    );
    await this.publishEvent(`complaint.${dto.status.toLowerCase()}`, id, schoolId, {
      complaintId: id,
      status: dto.status,
    });
    return this.getManagementDetail(id, schoolId);
  }

  async addPublicResponse(
    id: string,
    dto: CreatePublicResponseDto,
    user: AuthUserContext,
    schoolId: string,
  ) {
    await this.addEntry(
      id,
      schoolId,
      user.sub,
      ComplaintHistoryAction.PUBLIC_RESPONSE_ADDED,
      (tx) =>
        tx.complaintPublicResponses.create({
          data: {
            schoolId,
            complaintId: id,
            response: dto.response.trim(),
            createdByUserId: user.sub,
          },
        }),
    );
    return this.getManagementDetail(id, schoolId);
  }

  async addInternalNote(
    id: string,
    dto: CreateInternalNoteDto,
    user: AuthUserContext,
    schoolId: string,
  ) {
    await this.addEntry(id, schoolId, user.sub, ComplaintHistoryAction.INTERNAL_NOTE_ADDED, (tx) =>
      tx.complaintInternalNotes.create({
        data: { schoolId, complaintId: id, note: dto.note.trim(), createdByUserId: user.sub },
      }),
    );
    return this.getManagementDetail(id, schoolId);
  }

  private async addEntry(
    id: string,
    schoolId: string,
    userId: string,
    action: ComplaintHistoryAction,
    create: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const complaint = await tx.complaints.findFirst({
        where: { id, schoolId },
        select: { status: true },
      });
      if (!complaint) throw new NotFoundException('Complaint not found');
      await create(tx);
      await tx.complaintHistory.create({
        data: {
          schoolId,
          complaintId: id,
          oldStatus: complaint.status,
          newStatus: complaint.status,
          action,
          performedByUserId: userId,
        },
      });
    });
  }

  private assertTransition(
    current: ComplaintStatus,
    next: ComplaintStatus,
    dto: ChangeComplaintStatusDto,
  ) {
    const valid =
      (current === ComplaintStatus.SUBMITTED &&
        (next === ComplaintStatus.UNDER_REVIEW || next === ComplaintStatus.REJECTED)) ||
      (current === ComplaintStatus.UNDER_REVIEW &&
        (next === ComplaintStatus.RESOLVED || next === ComplaintStatus.REJECTED));
    if (!valid)
      throw new BadRequestException(
        `Invalid complaint status transition from ${current} to ${next}`,
      );
    if (next === ComplaintStatus.REJECTED && !dto.reason?.trim())
      throw new BadRequestException('A rejection reason is required');
    if (next === ComplaintStatus.RESOLVED && !dto.publicResponse?.trim())
      throw new BadRequestException('A public response is required to resolve a complaint');
  }

  private historyAction(status: ComplaintStatus): ComplaintHistoryAction {
    return status === ComplaintStatus.UNDER_REVIEW
      ? ComplaintHistoryAction.STARTED_REVIEW
      : status === ComplaintStatus.RESOLVED
        ? ComplaintHistoryAction.RESOLVED
        : ComplaintHistoryAction.REJECTED;
  }
  private allowedActions(status: ComplaintStatus): string[] {
    return status === ComplaintStatus.SUBMITTED
      ? ['UNDER_REVIEW', 'REJECTED']
      : status === ComplaintStatus.UNDER_REVIEW
        ? ['RESOLVED', 'REJECTED']
        : [];
  }
  private async publishEvent(
    eventType: string,
    complaintId: string,
    schoolId: string,
    payload: Record<string, string>,
  ) {
    try {
      await this.outbox.createEvent({
        aggregateType: 'Complaint',
        aggregateId: complaintId,
        eventType,
        payload,
        schoolId,
        idempotencyScope: 'complaint',
        idempotencyKey: `${eventType}:${complaintId}`,
      });
    } catch {
      /* Outbox failure must not undo committed complaint state. */
    }
  }
}
