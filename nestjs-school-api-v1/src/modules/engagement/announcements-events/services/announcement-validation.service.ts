import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AnnouncementRepository } from '../repositories/announcement.repository';
import { AnnouncementStatus, NotificationPriority } from '@prisma/client';

/**
 * ============================================================================
 * ANNOUNCEMENT VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business Rules & Validation Logic ONLY
 *
 * **Purpose**:
 * - Validate existence of related entities (Announcement, School, User)
 * - Enforce workflow state transitions (Draft → PendingApproval → Published)
 * - Validate permissions for workflow actions
 * - Centralize validation logic for reuse
 *
 * **Workflow States**:
 * - Draft: Initial state, can be edited freely
 * - PendingApproval: Submitted for review, cannot edit
 * - Approved: Passed review, ready to publish
 * - Rejected: Failed review, can resubmit
 * - Published: Live and visible to audience
 * - Archived: Manually archived, hidden from audience
 * - Expired: Auto-archived after expireAt date
 *
 * **Design Pattern**: Validation Service Pattern
 * - Throws exceptions on validation failure
 * - Returns validated entity on success
 * - No database mutations (read-only)
 *
 * ============================================================================
 */

@Injectable()
export class AnnouncementValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AnnouncementRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AnnouncementValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate announcement exists and return it
   *
   * @param id - Announcement UUID
   * @param schoolId - Optional school ID for multi-tenant validation
   * @param includeDeleted - Include soft-deleted announcements
   * @returns Announcement entity
   * @throws NotFoundException if announcement not found
   */
  async validateExists(id: string, schoolId?: string, includeDeleted = false) {
    this.logger.debug(`Validating announcement exists: ${id}`);

    let announcement;
    if (includeDeleted) {
      announcement = await this.repository.findByIdIncludeDeleted(id);
      // Check school if provided
      if (announcement && schoolId && announcement.schoolId !== schoolId) {
        announcement = null;
      }
    } else {
      announcement = await this.repository.findById(id, schoolId);
    }

    if (!announcement) {
      this.logger.error(`Announcement not found: ${id}`);
      throw new NotFoundException(`Announcement with ID ${id} not found`);
    }

    return announcement;
  }

  /**
   * Validate school exists
   *
   * @param schoolId - School UUID
   * @throws NotFoundException if school not found
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const exists = await this.repository.schoolExists(schoolId);

    if (!exists) {
      this.logger.error(`School not found: ${schoolId}`);
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate user exists
   *
   * @param userId - User UUID
   * @throws NotFoundException if user not found
   */
  async validateUserExists(userId: string): Promise<void> {
    this.logger.debug(`Validating user exists: ${userId}`);

    if (!userId) {
      throw new BadRequestException('Authenticated user context is missing user id');
    }

    const exists = await this.repository.userExists(userId);

    if (!exists) {
      this.logger.error(`User not found: ${userId}`);
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
  }

  /**
   * Validate multiple announcements exist
   *
   * @param ids - Array of announcement UUIDs
   * @param schoolId - School ID for multi-tenant validation
   * @returns Array of valid announcement IDs
   * @throws NotFoundException if any ID is invalid
   */
  async validateMultipleExist(ids: string[], schoolId: string): Promise<string[]> {
    this.logger.debug(`Validating ${ids.length} announcements exist`);

    const announcements = await this.prisma.announcements.findMany({
      where: {
        id: { in: ids },
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    const foundIds = announcements.map((a) => a.id);
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      this.logger.error(`Announcements not found: ${missingIds.join(', ')}`);
      throw new NotFoundException(
        `The following announcement IDs were not found: ${missingIds.join(', ')}`,
      );
    }

    return foundIds;
  }

  // =========================================================================
  // WORKFLOW STATUS VALIDATION
  // =========================================================================

  /**
   * Valid status transitions matrix
   *
   * **Workflow Flow**:
   * - Draft → PendingApproval (submit for approval)
   * - Draft → Published (direct publish, if allowed)
   * - PendingApproval → Approved (approve)
   * - PendingApproval → Rejected (reject)
   * - PendingApproval → Draft (recall)
   * - Approved → Published (publish)
   * - Approved → Draft (recall)
   * - Rejected → Draft (revise and resubmit)
   * - Published → Archived (archive)
   * - Archived → Published (unarchive)
   * - Expired is system-managed
   */
  private readonly VALID_STATUS_TRANSITIONS: Record<AnnouncementStatus, AnnouncementStatus[]> = {
    [AnnouncementStatus.Draft]: [
      AnnouncementStatus.PendingApproval,
      AnnouncementStatus.Published, // Direct publish (if approval not required)
    ],
    [AnnouncementStatus.PendingApproval]: [
      AnnouncementStatus.Approved,
      AnnouncementStatus.Rejected,
      AnnouncementStatus.Draft, // Recall submission
    ],
    [AnnouncementStatus.Approved]: [
      AnnouncementStatus.Published,
      AnnouncementStatus.Draft, // Recall approval
    ],
    [AnnouncementStatus.Rejected]: [
      AnnouncementStatus.Draft, // Revise and resubmit
    ],
    [AnnouncementStatus.Published]: [AnnouncementStatus.Archived],
    [AnnouncementStatus.Archived]: [
      AnnouncementStatus.Published, // Unarchive
    ],
    [AnnouncementStatus.Expired]: [], // Terminal state - system managed
  };

  /**
   * Validate status transition is allowed
   *
   * @param currentStatus - Current announcement status
   * @param newStatus - Desired new status
   * @throws BadRequestException if transition invalid
   */
  validateStatusTransition(currentStatus: AnnouncementStatus, newStatus: AnnouncementStatus): void {
    this.logger.debug(`Validating status transition: ${currentStatus} → ${newStatus}`);

    // Same status is allowed (idempotent)
    if (currentStatus === newStatus) {
      return;
    }

    const allowedTransitions = this.VALID_STATUS_TRANSITIONS[currentStatus];

    if (!allowedTransitions.includes(newStatus)) {
      this.logger.error(`Invalid status transition: ${currentStatus} → ${newStatus}`);
      throw new BadRequestException(
        `Cannot change announcement status from "${currentStatus}" to "${newStatus}". ` +
          `Allowed transitions: ${allowedTransitions.join(', ') || 'None (terminal state)'}`,
      );
    }
  }

  // =========================================================================
  // WORKFLOW ACTION VALIDATION
  // =========================================================================

  /**
   * Validate announcement can be submitted for approval
   *
   * **Business Rules**:
   * - Must be in Draft status
   * - Must have title and content
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if cannot submit
   */
  validateCanSubmitForApproval(announcement: any): void {
    this.logger.debug(`Validating can submit for approval: ${announcement.id}`);

    if (announcement.announcementStatus !== AnnouncementStatus.Draft) {
      throw new BadRequestException(
        `Cannot submit announcement for approval. Current status: "${announcement.announcementStatus}". ` +
          `Only Draft announcements can be submitted.`,
      );
    }

    // Validate required fields
    if (!announcement.title || !announcement.content) {
      throw new BadRequestException(
        'Cannot submit announcement for approval. Title and content are required.',
      );
    }
  }

  /**
   * Validate announcement can be approved
   *
   * **Business Rules**:
   * - Must be in PendingApproval status
   * - Approver cannot be the creator
   *
   * @param announcement - Announcement entity
   * @param approverId - User attempting to approve
   * @throws BadRequestException if cannot approve
   */
  validateCanApprove(announcement: any, approverId: string): void {
    this.logger.debug(`Validating can approve: ${announcement.id}`);

    if (announcement.announcementStatus !== AnnouncementStatus.PendingApproval) {
      throw new BadRequestException(
        `Cannot approve announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only PendingApproval announcements can be approved.`,
      );
    }

    // Optional: Self-approval prevention
    if (announcement.createdBy === approverId) {
      throw new ForbiddenException(
        'Cannot approve your own announcement. Another approver is required.',
      );
    }
  }

  /**
   * Validate announcement can be rejected
   *
   * @param announcement - Announcement entity
   * @param reason - Rejection reason (required)
   * @throws BadRequestException if cannot reject
   */
  validateCanReject(announcement: any, reason?: string): void {
    this.logger.debug(`Validating can reject: ${announcement.id}`);

    if (announcement.announcementStatus !== AnnouncementStatus.PendingApproval) {
      throw new BadRequestException(
        `Cannot reject announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only PendingApproval announcements can be rejected.`,
      );
    }

    if (!reason || reason.trim().length === 0) {
      throw new BadRequestException('Rejection reason is required.');
    }
  }

  /**
   * Validate announcement can be published
   *
   * **Business Rules**:
   * - Must be in Approved or Draft status (if direct publish allowed)
   * - If scheduled, publishAt must be in the future or now
   *
   * @param announcement - Announcement entity
   * @param allowDirectPublish - Whether to allow publishing from Draft
   * @throws BadRequestException if cannot publish
   */
  validateCanPublish(announcement: any, allowDirectPublish = false): void {
    this.logger.debug(`Validating can publish: ${announcement.id}`);

    const validStatuses: AnnouncementStatus[] = [AnnouncementStatus.Approved];
    if (allowDirectPublish) {
      validStatuses.push(AnnouncementStatus.Draft);
    }

    if (!validStatuses.includes(announcement.announcementStatus as AnnouncementStatus)) {
      throw new BadRequestException(
        `Cannot publish announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only ${validStatuses.join(' or ')} announcements can be published.`,
      );
    }
  }

  /**
   * Validate announcement can be archived
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if cannot archive
   */
  validateCanArchive(announcement: any): void {
    this.logger.debug(`Validating can archive: ${announcement.id}`);

    if (announcement.announcementStatus !== AnnouncementStatus.Published) {
      throw new BadRequestException(
        `Cannot archive announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only Published announcements can be archived.`,
      );
    }
  }

  /**
   * Validate announcement can be unarchived
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if cannot unarchive
   */
  validateCanUnarchive(announcement: any): void {
    this.logger.debug(`Validating can unarchive: ${announcement.id}`);

    if (announcement.announcementStatus !== AnnouncementStatus.Archived) {
      throw new BadRequestException(
        `Cannot unarchive announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only Archived announcements can be unarchived.`,
      );
    }
  }

  // =========================================================================
  // EDIT & DELETE VALIDATION
  // =========================================================================

  /**
   * Validate announcement can be edited
   *
   * **Business Rules**:
   * - Only Draft and Rejected can be edited
   * - Published/Approved cannot be modified (must unpublish first)
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if cannot edit
   */
  validateCanEdit(announcement: any): void {
    this.logger.debug(`Validating can edit: ${announcement.id}`);

    const editableStatuses = [AnnouncementStatus.Draft, AnnouncementStatus.Rejected];

    if (!editableStatuses.includes(announcement.announcementStatus)) {
      throw new BadRequestException(
        `Cannot edit announcement. Current status: "${announcement.announcementStatus}". ` +
          `Only Draft or Rejected announcements can be edited. ` +
          `Archive the announcement first if you need to make changes.`,
      );
    }
  }

  /**
   * Validate announcement can be deleted
   *
   * **Business Rules**:
   * - Published announcements should be archived first
   * - PendingApproval should be rejected/recalled first
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if cannot delete
   */
  validateCanDelete(announcement: any): void {
    this.logger.debug(`Validating can delete: ${announcement.id}`);

    const nonDeletableStatuses = [AnnouncementStatus.Published, AnnouncementStatus.PendingApproval];

    if (nonDeletableStatuses.includes(announcement.announcementStatus)) {
      throw new BadRequestException(
        `Cannot delete announcement. Current status: "${announcement.announcementStatus}". ` +
          `Archive or recall the announcement before deleting.`,
      );
    }
  }

  /**
   * Validate announcement can be restored
   *
   * @param id - Announcement UUID
   * @returns Soft-deleted announcement entity
   * @throws NotFoundException if announcement not found
   * @throws BadRequestException if announcement is not deleted
   */
  async validateCanRestore(id: string) {
    this.logger.debug(`Validating can restore: ${id}`);

    const announcement = await this.repository.findByIdIncludeDeleted(id);

    if (!announcement) {
      throw new NotFoundException(`Announcement with ID ${id} not found`);
    }

    if (!announcement.isDeleted) {
      throw new BadRequestException(
        `Announcement with ID ${id} is not deleted and cannot be restored`,
      );
    }

    return announcement;
  }

  // =========================================================================
  // INTERACTION VALIDATION
  // =========================================================================

  /**
   * Validate comments are allowed on announcement
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if comments not allowed
   */
  validateCommentsAllowed(announcement: any): void {
    if (!announcement.allowComments) {
      throw new BadRequestException('Comments are disabled for this announcement.');
    }

    if (announcement.announcementStatus !== AnnouncementStatus.Published) {
      throw new BadRequestException('Comments can only be added to published announcements.');
    }
  }

  /**
   * Validate reactions are allowed on announcement
   *
   * @param announcement - Announcement entity
   * @throws BadRequestException if reactions not allowed
   */
  validateReactionsAllowed(announcement: any): void {
    if (!announcement.allowReactions) {
      throw new BadRequestException('Reactions are disabled for this announcement.');
    }

    if (announcement.announcementStatus !== AnnouncementStatus.Published) {
      throw new BadRequestException('Reactions can only be added to published announcements.');
    }
  }

  // =========================================================================
  // PRIORITY VALIDATION
  // =========================================================================

  /**
   * Validate priority for emergency announcements
   *
   * **Business Rule**: Emergency type must have High or Urgent priority
   *
   * @param announcementType - Type of announcement
   * @param priority - Priority level
   * @throws BadRequestException if invalid priority for type
   */
  validatePriorityForType(announcementType: string, priority: NotificationPriority): void {
    if (announcementType === 'Emergency') {
      const allowedPriorities: NotificationPriority[] = [
        NotificationPriority.High,
        NotificationPriority.Urgent,
      ];
      if (!allowedPriorities.includes(priority)) {
        throw new BadRequestException(
          `Emergency announcements must have High or Urgent priority. ` + `Received: ${priority}`,
        );
      }
    }
  }

  // =========================================================================
  // COMBINED VALIDATION (For Create/Update)
  // =========================================================================

  /**
   * Validate all requirements for creating an announcement
   *
   * @param schoolId - School UUID
   * @param createdBy - Creator user UUID
   */
  async validateCreate(schoolId: string, createdBy: string): Promise<void> {
    this.logger.debug(`Validating announcement creation: school=${schoolId}, creator=${createdBy}`);

    await Promise.all([this.validateSchoolExists(schoolId), this.validateUserExists(createdBy)]);

    this.logger.debug('Announcement creation validation passed');
  }

  /**
   * Validate all requirements for updating an announcement
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @returns Announcement entity
   */
  async validateUpdate(id: string, schoolId: string) {
    this.logger.debug(`Validating announcement update: ${id}`);

    const announcement = await this.validateExists(id, schoolId);
    this.validateCanEdit(announcement);

    this.logger.debug('Announcement update validation passed');
    return announcement;
  }
}
