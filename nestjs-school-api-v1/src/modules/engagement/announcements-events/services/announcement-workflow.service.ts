import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AnnouncementRepository, PrismaTransaction } from '../repositories/announcement.repository';
import { AnnouncementValidationService } from './announcement-validation.service';
import { NotificationEventsService } from '../../notifications/services/notification-events.service';
import { Announcements, AnnouncementStatus } from '@prisma/client';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * ============================================================================
 * ANNOUNCEMENT WORKFLOW SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Approval Workflow Operations
 *
 * **Purpose**:
 * - Submit announcements for approval
 * - Approve/Reject announcements
 * - Publish announcements
 * - Archive/Unarchive announcements
 * - Recall submissions
 *
 * **Workflow States**:
 * ```
 * Draft ─────────────────────────> PendingApproval
 *   │                                    │
 *   │ (direct publish if allowed)        ├───> Approved ───> Published
 *   │                                    │         │
 *   └────────────────────────────────────┼─────────┘ (recall)
 *                                        │
 *                                        └───> Rejected ───> Draft (revise)
 *
 * Published ───> Archived <───> Published (unarchive)
 *     │
 *     └───> Expired (system managed)
 * ```
 *
 * **Design Pattern**: Workflow/State Machine Pattern
 * - Each method represents a state transition
 * - Validation ensures only valid transitions
 * - Audit trail maintained via timestamps and user IDs
 *
 * ============================================================================
 */

export interface WorkflowResult {
  success: boolean;
  announcement: Announcements;
  previousStatus: AnnouncementStatus;
  newStatus: AnnouncementStatus;
}

interface AnnouncementActorContext {
  id: string;
  roles: string[];
}

@Injectable()
export class AnnouncementWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AnnouncementRepository,
    private readonly validationService: AnnouncementValidationService,
    private readonly notificationEvents: NotificationEventsService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(AnnouncementWorkflowService.name);
  }

  // =========================================================================
  // SUBMIT FOR APPROVAL
  // =========================================================================

  /**
   * Submit announcement for approval
   *
   * **Transition**: Draft → PendingApproval
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Workflow result
   */
  async submitForApproval(
    id: string,
    schoolId: string,
    actor?: AnnouncementActorContext,
  ): Promise<WorkflowResult> {
    this.logger.log(`Submitting announcement for approval: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);
    this.validationService.validateCanSubmitForApproval(announcement);

    const updated = await this.repository.updateStatus(id, AnnouncementStatus.PendingApproval);
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.PendingApproval),
    );

    this.logger.log(`Announcement submitted for approval: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.PendingApproval,
    };
  }

  /**
   * Recall submission (back to draft)
   *
   * **Transition**: PendingApproval → Draft
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Workflow result
   */
  async recallSubmission(
    id: string,
    schoolId: string,
    actor?: AnnouncementActorContext,
  ): Promise<WorkflowResult> {
    this.logger.log(`Recalling announcement submission: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);
    this.validationService.validateStatusTransition(
      announcement.announcementStatus,
      AnnouncementStatus.Draft,
    );

    const updated = await this.repository.updateStatus(id, AnnouncementStatus.Draft);
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Draft),
    );

    this.logger.log(`Announcement recalled to draft: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Draft,
    };
  }

  // =========================================================================
  // APPROVE / REJECT
  // =========================================================================

  /**
   * Approve an announcement
   *
   * **Transition**: PendingApproval → Approved
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @param approverId - User performing approval
   * @returns Workflow result
   */
  async approve(id: string, schoolId: string, approverId: string): Promise<WorkflowResult> {
    this.logger.log(`Approving announcement: ${id} by ${approverId}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanApprove(announcement, approverId);

    const updated = await this.repository.update(id, {
      announcementStatus: AnnouncementStatus.Approved,
      approvedBy: approverId,
      approvedAt: new Date(),
      // Clear any previous rejection
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: null,
    });
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Approved),
    );

    this.logger.log(`Announcement approved: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Approved,
    };
  }

  /**
   * Reject an announcement
   *
   * **Transition**: PendingApproval → Rejected
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @param rejectorId - User performing rejection
   * @param reason - Rejection reason
   * @returns Workflow result
   */
  async reject(
    id: string,
    schoolId: string,
    rejectorId: string,
    reason: string,
  ): Promise<WorkflowResult> {
    this.logger.log(`Rejecting announcement: ${id} by ${rejectorId}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanReject(announcement, reason);

    const updated = await this.repository.update(id, {
      announcementStatus: AnnouncementStatus.Rejected,
      rejectedBy: rejectorId,
      rejectedAt: new Date(),
      rejectionReason: reason,
    });
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Rejected),
    );

    this.logger.log(`Announcement rejected: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Rejected,
    };
  }

  /**
   * Revise rejected announcement (back to draft)
   *
   * **Transition**: Rejected → Draft
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Workflow result
   */
  async revise(
    id: string,
    schoolId: string,
    actor?: AnnouncementActorContext,
  ): Promise<WorkflowResult> {
    this.logger.log(`Revising rejected announcement: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);
    this.validationService.validateStatusTransition(
      announcement.announcementStatus,
      AnnouncementStatus.Draft,
    );

    const updated = await this.repository.updateStatus(id, AnnouncementStatus.Draft);
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Draft),
    );

    this.logger.log(`Announcement revised to draft: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Draft,
    };
  }

  // =========================================================================
  // PUBLISH
  // =========================================================================

  /**
   * Publish an announcement
   *
   * **Transition**: Approved → Published (or Draft → Published if direct publish allowed)
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @param publisherId - User performing publish
   * @param allowDirectPublish - Allow publishing from Draft status
   * @returns Workflow result
   */
  async publish(
    id: string,
    schoolId: string,
    publisherId: string,
    allowDirectPublish = false,
  ): Promise<WorkflowResult> {
    this.logger.log(`Publishing announcement: ${id} by ${publisherId}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanPublish(announcement, allowDirectPublish);

    const updated = await this.repository.update(id, {
      announcementStatus: AnnouncementStatus.Published,
      publishedBy: publisherId,
      publishedAt: new Date(),
    });
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Published),
    );

    this.logger.log(`Announcement published: ${id}`);

    // Send notification to target audience (non-blocking)
    this.sendAnnouncementNotification(updated).catch((error) => {
      this.logger.warn(`Failed to send announcement notification: ${error.message}`);
    });

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Published,
    };
  }

  /**
   * Send notification for published announcement
   */
  private async sendAnnouncementNotification(announcement: Announcements): Promise<void> {
    // Determine target type and IDs from audience
    const audience = announcement.audience as any;
    let targetType: 'school' | 'class' | 'grade' | 'users' = 'school';
    let targetIds: string[] | undefined;

    if (audience) {
      if (audience.classIds && audience.classIds.length > 0) {
        targetType = 'class';
        targetIds = audience.classIds;
      } else if (audience.gradeIds && audience.gradeIds.length > 0) {
        targetType = 'grade';
        targetIds = audience.gradeIds;
      } else if (audience.userIds && audience.userIds.length > 0) {
        targetType = 'users';
        targetIds = audience.userIds;
      }
    }

    // Map announcement priority to notification priority
    const priorityMap: Record<string, 'normal' | 'important' | 'urgent'> = {
      Low: 'normal',
      Medium: 'normal',
      High: 'important',
      Urgent: 'urgent',
    };

    await this.notificationEvents.onAnnouncementPosted({
      announcementId: announcement.id,
      title: announcement.title,
      schoolId: announcement.schoolId,
      targetType,
      targetIds,
      priority: priorityMap[announcement.priority || 'Medium'] || 'normal',
    });
  }

  /**
   * Schedule announcement for future publish
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @param publishAt - Scheduled publish date/time
   * @param publisherId - User scheduling the publish
   * @returns Updated announcement
   */
  async schedulePublish(
    id: string,
    schoolId: string,
    publishAt: Date,
    publisherId: string,
  ): Promise<Announcements> {
    this.logger.log(`Scheduling announcement publish: ${id} at ${publishAt}`);

    const announcement = await this.validationService.validateExists(id, schoolId);

    // Must be Approved to schedule
    if (announcement.announcementStatus !== AnnouncementStatus.Approved) {
      throw new BadRequestException(
        `Cannot schedule publish. Announcement must be Approved first. ` +
          `Current status: ${announcement.announcementStatus}`,
      );
    }

    if (publishAt <= new Date()) {
      throw new BadRequestException('Scheduled publish date must be in the future');
    }

    const updated = await this.repository.update(id, {
      publishAt,
      publishedBy: publisherId,
    });

    this.logger.log(`Announcement scheduled for publish: ${id} at ${publishAt}`);

    return updated;
  }

  // =========================================================================
  // ARCHIVE
  // =========================================================================

  /**
   * Archive an announcement
   *
   * **Transition**: Published → Archived
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Workflow result
   */
  async archive(
    id: string,
    schoolId: string,
    actor?: AnnouncementActorContext,
  ): Promise<WorkflowResult> {
    this.logger.log(`Archiving announcement: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.assertCanManageAnnouncement(announcement, actor);
    this.validationService.validateCanArchive(announcement);

    const updated = await this.repository.updateStatus(id, AnnouncementStatus.Archived);
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Archived),
    );

    this.logger.log(`Announcement archived: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Archived,
    };
  }

  /**
   * Unarchive an announcement (republish)
   *
   * **Transition**: Archived → Published
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID
   * @returns Workflow result
   */
  async unarchive(id: string, schoolId: string): Promise<WorkflowResult> {
    this.logger.log(`Unarchiving announcement: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    this.validationService.validateCanUnarchive(announcement);

    const updated = await this.repository.updateStatus(id, AnnouncementStatus.Published);
    await this.countersService.transitionStatus(
      schoolId,
      'announcements',
      String(announcement.announcementStatus),
      String(AnnouncementStatus.Published),
    );

    this.logger.log(`Announcement unarchived: ${id}`);

    return {
      success: true,
      announcement: updated,
      previousStatus: announcement.announcementStatus,
      newStatus: AnnouncementStatus.Published,
    };
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk approve announcements
   *
   * @param ids - Array of announcement UUIDs
   * @param schoolId - School UUID
   * @param approverId - User performing bulk approval
   * @returns Results for each announcement
   */
  async bulkApprove(
    ids: string[],
    schoolId: string,
    approverId: string,
  ): Promise<{
    successful: WorkflowResult[];
    failed: Array<{ id: string; error: string }>;
  }> {
    this.logger.log(`Bulk approving ${ids.length} announcements`);

    const successful: WorkflowResult[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const result = await this.approve(id, schoolId, approverId);
        successful.push(result);
      } catch (error: any) {
        failed.push({ id, error: error.message });
      }
    }

    this.logger.log(
      `Bulk approve complete: ${successful.length} successful, ${failed.length} failed`,
    );

    return { successful, failed };
  }

  /**
   * Bulk publish announcements
   *
   * @param ids - Array of announcement UUIDs
   * @param schoolId - School UUID
   * @param publisherId - User performing bulk publish
   * @returns Results for each announcement
   */
  async bulkPublish(
    ids: string[],
    schoolId: string,
    publisherId: string,
  ): Promise<{
    successful: WorkflowResult[];
    failed: Array<{ id: string; error: string }>;
  }> {
    this.logger.log(`Bulk publishing ${ids.length} announcements`);

    const successful: WorkflowResult[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const result = await this.publish(id, schoolId, publisherId);
        successful.push(result);
      } catch (error: any) {
        failed.push({ id, error: error.message });
      }
    }

    this.logger.log(
      `Bulk publish complete: ${successful.length} successful, ${failed.length} failed`,
    );

    return { successful, failed };
  }

  /**
   * Bulk archive announcements
   *
   * @param ids - Array of announcement UUIDs
   * @param schoolId - School UUID
   * @returns Results for each announcement
   */
  async bulkArchive(
    ids: string[],
    schoolId: string,
  ): Promise<{
    successful: WorkflowResult[];
    failed: Array<{ id: string; error: string }>;
  }> {
    this.logger.log(`Bulk archiving ${ids.length} announcements`);

    const successful: WorkflowResult[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const result = await this.archive(id, schoolId);
        successful.push(result);
      } catch (error: any) {
        failed.push({ id, error: error.message });
      }
    }

    this.logger.log(
      `Bulk archive complete: ${successful.length} successful, ${failed.length} failed`,
    );

    return { successful, failed };
  }

  // =========================================================================
  // SCHEDULED OPERATIONS (For Cron Jobs)
  // =========================================================================

  /**
   * Process scheduled announcements
   *
   * Publishes announcements where publishAt has passed
   *
   * @returns Number of announcements published
   */
  async processScheduledAnnouncements(): Promise<number> {
    this.logger.log('Processing scheduled announcements');

    const now = new Date();

    // Find approved announcements with publishAt in the past
    const scheduled = await this.prisma.announcements.findMany({
      where: {
        announcementStatus: AnnouncementStatus.Approved,
        publishAt: { lte: now },
        isDeleted: false,
      },
      select: { id: true, schoolId: true, publishedBy: true },
    });

    let publishedCount = 0;

    for (const announcement of scheduled) {
      try {
        const updated = await this.repository.update(announcement.id, {
          announcementStatus: AnnouncementStatus.Published,
          publishedAt: now,
        });
        await this.countersService.transitionStatus(
          announcement.schoolId,
          'announcements',
          String(AnnouncementStatus.Approved),
          String(AnnouncementStatus.Published),
        );
        publishedCount++;
        this.logger.log(`Auto-published scheduled announcement: ${announcement.id}`);

        // Send notification (non-blocking)
        this.sendAnnouncementNotification(updated).catch((error) => {
          this.logger.warn(`Failed to send scheduled announcement notification: ${error.message}`);
        });
      } catch (error: any) {
        this.logger.error(
          `Failed to auto-publish announcement ${announcement.id}: ${error.message}`,
        );
      }
    }

    this.logger.log(`Processed ${publishedCount} scheduled announcements`);
    return publishedCount;
  }

  /**
   * Process expired announcements
   *
   * Marks announcements as Expired where expireAt has passed
   *
   * @returns Number of announcements expired
   */
  async processExpiredAnnouncements(): Promise<number> {
    this.logger.log('Processing expired announcements');

    const now = new Date();

    // Find published announcements with expireAt in the past
    const expired = await this.prisma.announcements.findMany({
      where: {
        announcementStatus: AnnouncementStatus.Published,
        expireAt: { lte: now },
        isDeleted: false,
      },
      select: { id: true, schoolId: true },
    });

    let expiredCount = 0;

    for (const announcement of expired) {
      try {
        await this.repository.updateStatus(announcement.id, AnnouncementStatus.Expired);
        await this.countersService.transitionStatus(
          announcement.schoolId,
          'announcements',
          String(AnnouncementStatus.Published),
          String(AnnouncementStatus.Expired),
        );
        expiredCount++;
        this.logger.log(`Auto-expired announcement: ${announcement.id}`);
      } catch (error: any) {
        this.logger.error(
          `Failed to auto-expire announcement ${announcement.id}: ${error.message}`,
        );
      }
    }

    this.logger.log(`Processed ${expiredCount} expired announcements`);
    return expiredCount;
  }

  /**
   * Teachers can run workflow transitions only on their own announcements.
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
      throw new ForbiddenException(
        'You can only manage workflow transitions for your own announcements',
      );
    }
  }
}
