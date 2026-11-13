import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AnnouncementRepository, PrismaTransaction } from '../repositories/announcement.repository';
import { AnnouncementValidationService } from './announcement-validation.service';
import {
  Announcements,
  AnnouncementType,
  AnnouncementStatus,
  NotificationPriority,
} from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * ANNOUNCEMENT SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: CRUD Operations for Announcements
 *
 * **Purpose**:
 * - Create new announcements
 * - Update announcement content and settings
 * - Soft delete / restore announcements
 * - Manage attachments
 *
 * **Delegates To**:
 * - AnnouncementValidationService: All validation logic
 * - AnnouncementRepository: Database operations
 * - AnnouncementWorkflowService: Status transitions (separate service)
 *
 * **Design Pattern**: Service Layer Pattern with CQRS
 * - This service handles Commands (mutations)
 * - AnnouncementQueryService handles Queries (reads)
 *
 * ============================================================================
 */

export interface CreateAnnouncementInput {
  schoolId: string;
  title: string;
  titleAr?: string;
  content: string;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  announcementType: AnnouncementType;
  priority?: NotificationPriority;
  audience?: any;
  publishAt?: Date;
  expireAt?: Date;
  isPinned?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  createdBy: string;
  isDraft?: boolean;
  attachments?: Array<{
    type: string;
    url: string;
    name?: string;
    alt?: string;
  }>;
}

export interface UpdateAnnouncementInput {
  title?: string;
  titleAr?: string;
  content?: string;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  announcementType?: AnnouncementType;
  priority?: NotificationPriority;
  audience?: any;
  publishAt?: Date;
  expireAt?: Date;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  attachments?: Array<{
    type: string;
    url: string;
    name?: string;
    alt?: string;
  }>;
}

interface AnnouncementActorContext {
  id: string;
  roles: string[];
}

@Injectable()
export class AnnouncementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AnnouncementRepository,
    private readonly validationService: AnnouncementValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(AnnouncementService.name);
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  /**
   * Create a new announcement
   *
   * @param input - Announcement creation data
   * @returns Created announcement
   */
  async create(input: CreateAnnouncementInput): Promise<Announcements> {
    this.logger.log(`Creating announcement: ${input.title} for school ${input.schoolId}`);

    // Validate creation requirements
    await this.validationService.validateCreate(input.schoolId, input.createdBy);

    // Validate priority for emergency announcements
    if (input.announcementType === AnnouncementType.Emergency && input.priority) {
      this.validationService.validatePriorityForType(input.announcementType, input.priority);
    }

    // Determine initial status
    const initialStatus = input.isDraft ? AnnouncementStatus.Draft : AnnouncementStatus.Draft; // Always start as draft

    // Use transaction for announcement + attachments
    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      // Create announcement
      const announcement = await this.repository.create(
        {
          schoolId: input.schoolId,
          title: input.title,
          titleAr: input.titleAr,
          content: input.content,
          contentAr: input.contentAr,
          summary: input.summary,
          summaryAr: input.summaryAr,
          announcementType: input.announcementType,
          announcementStatus: initialStatus,
          priority: input.priority || NotificationPriority.Medium,
          audience: input.audience,
          publishAt: input.publishAt,
          expireAt: input.expireAt,
          isPinned: input.isPinned,
          allowComments: input.allowComments,
          requireCommentModeration: input.requireCommentModeration,
          allowReactions: input.allowReactions,
          createdBy: input.createdBy,
        },
        tx,
      );
      await this.countersService.incrementCounters(
        input.schoolId,
        'announcements',
        {
          total: 1,
          [String(initialStatus).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      // Create attachments if provided
      if (input.attachments && input.attachments.length > 0) {
        await this.createAttachments(announcement.id, input.attachments, tx);
      }

      return announcement;
    });

    this.logger.log(`Announcement created: ${result.id}`);
    return result;
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  /**
   * Update an announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param input - Update data
   * @returns Updated announcement
   */
  async update(
    id: string,
    schoolId: string,
    input: UpdateAnnouncementInput,
    actor?: AnnouncementActorContext,
  ): Promise<Announcements> {
    this.logger.log(`Updating announcement: ${id}`);

    // Validate update is allowed
    const announcement = await this.validationService.validateUpdate(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);

    // Validate priority for emergency announcements
    if (input.announcementType === AnnouncementType.Emergency && input.priority) {
      this.validationService.validatePriorityForType(input.announcementType, input.priority);
    }

    // Use transaction for announcement + attachments
    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      // Update announcement
      const announcement = await this.repository.update(
        id,
        {
          title: input.title,
          titleAr: input.titleAr,
          content: input.content,
          contentAr: input.contentAr,
          summary: input.summary,
          summaryAr: input.summaryAr,
          announcementType: input.announcementType,
          priority: input.priority,
          audience: input.audience,
          publishAt: input.publishAt,
          expireAt: input.expireAt,
          allowComments: input.allowComments,
          requireCommentModeration: input.requireCommentModeration,
          allowReactions: input.allowReactions,
        },
        tx,
      );

      // Update attachments if provided
      if (input.attachments !== undefined) {
        await this.updateAttachments(id, input.attachments, tx);
      }

      return announcement;
    });

    this.logger.log(`Announcement updated: ${id}`);
    return result;
  }

  // =========================================================================
  // DELETE & RESTORE
  // =========================================================================

  /**
   * Soft delete an announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param deletedBy - User performing the deletion
   * @returns Deleted announcement
   */
  async delete(
    id: string,
    schoolId: string,
    deletedBy: string,
    actor?: AnnouncementActorContext,
  ): Promise<Announcements> {
    this.logger.log(`Deleting announcement: ${id}`);

    // Validate announcement exists
    const announcement = await this.validationService.validateExists(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);

    // Validate can delete
    this.validationService.validateCanDelete(announcement);

    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      const deletedAnnouncement = await this.repository.softDelete(id, deletedBy, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'announcements',
        {
          deleted: 1,
          [String(announcement.announcementStatus).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );

      return deletedAnnouncement;
    });

    this.logger.log(`Announcement soft deleted: ${id}`);
    return result;
  }

  /**
   * Restore a soft-deleted announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @returns Restored announcement
   */
  async restore(id: string, schoolId: string): Promise<Announcements> {
    this.logger.log(`Restoring announcement: ${id}`);

    // Validate can restore
    const announcement = await this.validationService.validateCanRestore(id);

    // Validate school ownership
    if (announcement.schoolId !== schoolId) {
      throw new ForbiddenException('Announcement does not belong to this school');
    }

    const result = await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      const restoredAnnouncement = await this.repository.restore(id, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'announcements',
        {
          deleted: -1,
          [String(eventualStatus(restoredAnnouncement)).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );
      return restoredAnnouncement;
    });

    this.logger.log(`Announcement restored: ${id}`);
    return result;
  }

  /**
   * Hard delete an announcement (permanent)
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   */
  async hardDelete(id: string, schoolId: string): Promise<void> {
    this.logger.warn(`Hard deleting announcement: ${id}`);

    // Validate announcement exists (include deleted)
    const announcement = await this.validationService.validateExists(id, schoolId, true);

    // Delete all related data in transaction
    await this.prisma.$transaction(async (tx: PrismaTransaction) => {
      // Delete attachments first
      await tx.announcementAttachments.deleteMany({
        where: { announcementId: id },
      });

      // Delete comments
      await tx.announcementComments.deleteMany({
        where: { announcementId: id },
      });

      // Delete reactions
      await tx.announcementReactions.deleteMany({
        where: { announcementId: id },
      });

      // Delete read status
      await tx.announcementReadStatus.deleteMany({
        where: { announcementId: id },
      });

      // Finally delete announcement
      await this.repository.hardDelete(id, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'announcements',
        {
          total: -1,
          deleted: announcement.isDeleted ? -1 : 0,
          [String(announcement.announcementStatus).toLowerCase()]: announcement.isDeleted ? 0 : -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.warn(`Announcement permanently deleted: ${id}`);
  }

  // =========================================================================
  // PIN/UNPIN
  // =========================================================================

  /**
   * Pin an announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Updated announcement
   */
  async pin(id: string, schoolId: string): Promise<Announcements> {
    this.logger.log(`Pinning announcement: ${id}`);

    // Validate exists
    await this.validationService.validateExists(id, schoolId);

    return this.repository.setPinned(id, true);
  }

  /**
   * Unpin an announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Updated announcement
   */
  async unpin(id: string, schoolId: string): Promise<Announcements> {
    this.logger.log(`Unpinning announcement: ${id}`);

    // Validate exists
    await this.validationService.validateExists(id, schoolId);

    return this.repository.setPinned(id, false);
  }

  // =========================================================================
  // ATTACHMENTS (Private Helpers)
  // =========================================================================

  /**
   * Create attachments for an announcement
   */
  private async createAttachments(
    announcementId: string,
    attachments: Array<{ type: string; url: string; name?: string; alt?: string }>,
    tx: PrismaTransaction,
  ): Promise<void> {
    for (let i = 0; i < attachments.length; i++) {
      const attachment = attachments[i];
      await tx.announcementAttachments.create({
        data: {
          announcementId,
          type: attachment.type as any,
          fileUrl: attachment.url,
          fileName: attachment.name || 'attachment',
          order: i,
        },
      });
    }
  }

  /**
   * Update attachments for an announcement (replace all)
   */
  private async updateAttachments(
    announcementId: string,
    attachments: Array<{ type: string; url: string; name?: string; alt?: string }>,
    tx: PrismaTransaction,
  ): Promise<void> {
    // Delete existing attachments
    await tx.announcementAttachments.deleteMany({
      where: { announcementId },
    });

    // Create new attachments
    if (attachments.length > 0) {
      await this.createAttachments(announcementId, attachments, tx);
    }
  }

  /**
   * Teachers can manage only their own announcements.
   * Privileged roles (Superadmin/ITSupport/Admin) can manage any school announcement.
   */
  private assertCanManageAnnouncement(announcement: any, actor?: AnnouncementActorContext): void {
    if (!actor) {
      return;
    }

    const roles = new Set((actor.roles || []).map((role) => role.toLowerCase()));
    const isPrivileged = roles.has('superadmin') || roles.has('itsupport') || roles.has('admin');

    if (isPrivileged) {
      return;
    }

    if (announcement.createdBy !== actor.id) {
      throw new ForbiddenException('You can only manage announcements that you created');
    }
  }
}

function eventualStatus(announcement: Announcements): string {
  return String(announcement.announcementStatus || AnnouncementStatus.Draft);
}
