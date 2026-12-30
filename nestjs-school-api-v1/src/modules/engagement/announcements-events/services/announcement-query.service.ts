import { Injectable } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  AnnouncementRepository,
  AnnouncementFilters,
} from '../repositories/announcement.repository';
import {
  AnnouncementReadStatusRepository,
  AnnouncementCommentRepository,
  AnnouncementReactionRepository,
} from '../repositories/interaction.repository';
import { AnnouncementValidationService } from './announcement-validation.service';
import { AnnouncementType, AnnouncementStatus, NotificationPriority } from '@prisma/client';

/**
 * ============================================================================
 * ANNOUNCEMENT QUERY SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Read Operations for Announcements
 *
 * **Purpose**:
 * - List announcements with filters and pagination
 * - Get announcement details
 * - Get pinned announcements
 * - Get pending approval announcements
 * - Get statistics
 * - Track read status
 *
 * **Design Pattern**: CQRS - Query Side
 * - Optimized for read operations
 * - No mutations to announcement data
 * - May update read status (side effect)
 *
 * ============================================================================
 */

export interface AnnouncementListQuery {
  schoolId: string;
  announcementType?: AnnouncementType;
  announcementStatus?: AnnouncementStatus;
  priority?: NotificationPriority;
  isPinned?: boolean;
  search?: string;
  createdBy?: string;
  includeDeleted?: boolean;
  publishedOnly?: boolean;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
  currentUser?: {
    id: string;
    schoolId: string;
    roles?: string[];
  };
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

@Injectable()
export class AnnouncementQueryService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AnnouncementRepository,
    private readonly readStatusRepository: AnnouncementReadStatusRepository,
    private readonly commentRepository: AnnouncementCommentRepository,
    private readonly reactionRepository: AnnouncementReactionRepository,
    private readonly validationService: AnnouncementValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AnnouncementQueryService.name);
  }

  // =========================================================================
  // LIST OPERATIONS
  // =========================================================================

  /**
   * Get announcements with filters and pagination
   *
   * @param query - Filter and pagination options
   * @returns Paginated list of announcements
   */
  async findAll(query: AnnouncementListQuery): Promise<PaginatedResult<any>> {
    this.logger.debug(`Finding announcements for school: ${query.schoolId}`);

    const page = this.normalizePage(query.page);
    const limit = this.normalizeLimit(query.limit, 20);

    // Non-management readers only ever see published announcements inside
    // their publish/expire window. This is forced server-side; a client
    // asking for drafts (or omitting publishedOnly) cannot widen it.
    const restricted = !!query.currentUser && !this.isManagement(query.currentUser.roles);
    const filters: AnnouncementFilters = {
      schoolId: query.schoolId,
      announcementType: query.announcementType,
      announcementStatus: restricted ? AnnouncementStatus.Published : query.announcementStatus,
      priority: query.priority,
      isPinned: query.isPinned,
      search: query.search,
      createdBy: query.createdBy,
      includeDeleted: restricted ? false : query.includeDeleted,
      publishedOnly: restricted ? true : query.publishedOnly,
      startDate: query.startDate,
      endDate: query.endDate,
    };

    const { data, total } = await this.repository.findAll(filters, page, limit);
    const filteredData = await this.filterAnnouncementsByAudience(data, query.currentUser);

    const totalPages = Math.ceil(total / limit);

    return {
      data: filteredData,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  /**
   * Get a single announcement by ID
   *
   * @param id - Announcement UUID
   * @param schoolId - School UUID for multi-tenant validation
   * @param userId - Optional user ID for tracking read status
   * @returns Announcement with details
   */
  async findById(
    id: string,
    schoolId: string,
    userId?: string,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<any> {
    this.logger.debug(`Finding announcement: ${id}`);

    const announcement = await this.validationService.validateExists(id, schoolId);
    const canAccess = await this.canUserAccessAnnouncement(announcement, currentUser);

    if (!canAccess) {
      throw new ForbiddenException('You do not have access to this announcement');
    }

    // Track read status if user provided
    if (userId) {
      await this.markAsRead(id, userId);
    }

    // Increment view count
    await this.repository.incrementViewCount(id);

    return announcement;
  }

  /**
   * Get pinned announcements
   *
   * @param schoolId - School UUID
   * @param limit - Maximum number of pinned announcements
   * @returns List of pinned announcements
   */
  async findPinned(
    schoolId: string,
    limit = 5,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<any[]> {
    this.logger.debug(`Finding pinned announcements for school: ${schoolId}`);

    const safeLimit = this.normalizeLimit(limit, 5);
    const pinned = await this.repository.findPinned(schoolId, safeLimit);
    return this.filterAnnouncementsByAudience(pinned, currentUser);
  }

  /**
   * Get published announcements for public view
   *
   * @param schoolId - School UUID
   * @param page - Page number
   * @param limit - Items per page
   * @returns Paginated list of published announcements
   */
  async findPublished(schoolId: string, page = 1, limit = 20): Promise<PaginatedResult<any>> {
    return this.findAll({
      schoolId,
      publishedOnly: true,
      page: this.normalizePage(page),
      limit: this.normalizeLimit(limit, 20),
    });
  }

  /**
   * Get announcements pending approval
   *
   * @param schoolId - School UUID
   * @returns List of pending announcements
   */
  async findPendingApproval(schoolId: string): Promise<any[]> {
    this.logger.debug(`Finding pending approval announcements: ${schoolId}`);

    return this.repository.findPendingApproval(schoolId);
  }

  /**
   * Get announcements by creator
   *
   * @param schoolId - School UUID
   * @param createdBy - Creator user UUID
   * @param page - Page number
   * @param limit - Items per page
   * @returns Paginated list of announcements by creator
   */
  async findByCreator(
    schoolId: string,
    createdBy: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedResult<any>> {
    return this.findAll({
      schoolId,
      createdBy,
      page: this.normalizePage(page),
      limit: this.normalizeLimit(limit, 20),
    });
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get announcement statistics for a school
   *
   * @param schoolId - School UUID
   * @returns Statistics object
   */
  async getStatistics(schoolId: string): Promise<{
    total: number;
    published: number;
    draft: number;
    pending: number;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
  }> {
    this.logger.debug(`Getting announcement statistics: ${schoolId}`);

    return this.repository.getStatistics(schoolId);
  }

  /**
   * Get count of announcements
   *
   * @param query - Filter options
   * @returns Count of matching announcements
   */
  async count(query: Omit<AnnouncementListQuery, 'page' | 'limit'>): Promise<number> {
    const restricted = !!query.currentUser && !this.isManagement(query.currentUser.roles);
    return this.repository.count({
      schoolId: query.schoolId,
      announcementType: query.announcementType,
      announcementStatus: restricted ? AnnouncementStatus.Published : query.announcementStatus,
      priority: query.priority,
      isPinned: query.isPinned,
      search: query.search,
      createdBy: query.createdBy,
      includeDeleted: restricted ? false : query.includeDeleted,
      publishedOnly: restricted ? true : query.publishedOnly,
      startDate: query.startDate,
      endDate: query.endDate,
    });
  }

  // =========================================================================
  // READ STATUS
  // =========================================================================

  /**
   * Mark announcement as read by user
   *
   * @param announcementId - Announcement UUID
   * @param userId - User UUID
   */
  async markAsRead(announcementId: string, userId: string): Promise<void> {
    this.logger.debug(`Marking announcement as read: ${announcementId} by ${userId}`);

    const announcement = await this.validationService.validateExists(announcementId);

    const existing = await this.readStatusRepository.findByAnnouncementAndUser(
      announcement.schoolId,
      announcementId,
      userId,
    );

    if (!existing) {
      await this.readStatusRepository.create({
        schoolId: announcement.schoolId,
        announcementId,
        userId,
      });
    }
  }

  /**
   * Check if user has read an announcement
   *
   * @param announcementId - Announcement UUID
   * @param userId - User UUID
   * @returns True if read, false otherwise
   */
  async hasRead(announcementId: string, userId: string): Promise<boolean> {
    const announcement = await this.validationService.validateExists(announcementId);
    const status = await this.readStatusRepository.findByAnnouncementAndUser(
      announcement.schoolId,
      announcementId,
      userId,
    );
    return !!status;
  }

  /**
   * Get unread announcements for a user
   *
   * @param schoolId - School UUID
   * @param userId - User UUID
   * @param limit - Maximum number of unread announcements
   * @returns List of unread announcements
   */
  async findUnread(
    schoolId: string,
    userId: string,
    limit = 10,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<any[]> {
    this.logger.debug(`Finding unread announcements for user: ${userId}`);

    const safeLimit = this.normalizeLimit(limit, 10);
    const unread = await this.readStatusRepository.findUnreadForUser(
      schoolId,
      userId,
      safeLimit * 3,
    );
    const filtered = await this.filterAnnouncementsByAudience(unread, currentUser);
    return filtered.slice(0, safeLimit);
  }

  /**
   * Get read count for an announcement
   *
   * @param announcementId - Announcement UUID
   * @returns Number of users who have read the announcement
   */
  async getReadCount(announcementId: string): Promise<number> {
    const announcement = await this.validationService.validateExists(announcementId);
    return this.readStatusRepository.countByAnnouncement(announcement.schoolId, announcementId);
  }

  // =========================================================================
  // COMMENTS & REACTIONS (Read Only)
  // =========================================================================

  /**
   * Get comments for an announcement
   *
   * @param announcementId - Announcement UUID
   * @param page - Page number
   * @param limit - Items per page
   * @returns Paginated list of comments
   */
  async getComments(
    announcementId: string,
    page = 1,
    limit = 20,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<PaginatedResult<any>> {
    const announcement = await this.validationService.validateExists(
      announcementId,
      currentUser?.schoolId,
    );
    if (!(await this.canUserAccessAnnouncement(announcement, currentUser))) {
      throw new ForbiddenException('You do not have access to this announcement');
    }
    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 20);
    const { data, total } = await this.commentRepository.findByAnnouncement(
      announcement.schoolId,
      announcementId,
      undefined, // status - optional
      safePage,
      safeLimit,
    );

    const totalPages = Math.ceil(total / safeLimit);

    return {
      data,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      },
    };
  }

  /**
   * Get reaction summary for an announcement
   *
   * @param announcementId - Announcement UUID
   * @returns Reaction counts by type
   */
  async getReactionSummary(
    announcementId: string,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<Record<string, number>> {
    const announcement = await this.validationService.validateExists(
      announcementId,
      currentUser?.schoolId,
    );
    if (!(await this.canUserAccessAnnouncement(announcement, currentUser))) {
      throw new ForbiddenException('You do not have access to this announcement');
    }
    return this.reactionRepository.countByType(announcement.schoolId, announcementId);
  }

  /**
   * Check if user has reacted to an announcement
   *
   * @param announcementId - Announcement UUID
   * @param userId - User UUID
   * @returns Reaction type if exists, null otherwise
   */
  async getUserReaction(announcementId: string, userId: string): Promise<string | null> {
    const announcement = await this.validationService.validateExists(announcementId);
    const reaction = await this.reactionRepository.findByAnnouncementAndUser(
      announcement.schoolId,
      announcementId,
      userId,
    );
    return reaction?.reactionType || null;
  }

  private async filterAnnouncementsByAudience(
    announcements: any[],
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<any[]> {
    if (!currentUser || !announcements.length) {
      return announcements;
    }

    const checks = await Promise.all(
      announcements.map((announcement) =>
        this.canUserAccessAnnouncement(announcement, currentUser),
      ),
    );

    return announcements.filter((_, index) => checks[index]);
  }

  private async canUserAccessAnnouncement(
    announcement: any,
    currentUser?: { id: string; schoolId: string; roles?: string[] },
  ): Promise<boolean> {
    if (!currentUser) {
      return true;
    }

    const normalizedRoles = new Set((currentUser.roles || []).map((role) => role.toLowerCase()));

    // Privileged management roles can always access school announcements.
    if (this.isManagement(currentUser.roles)) {
      return true;
    }

    // Everyone else (Student, Parent, Teacher, ...) only sees announcements
    // that are Published and inside their publish/expire window, whatever
    // the audience targeting says.
    if (!this.isPublishedInWindow(announcement)) {
      return false;
    }

    const audienceRaw = announcement?.audience;
    const audience = typeof audienceRaw === 'string' ? this.tryParseJson(audienceRaw) : audienceRaw;
    if (!audience || !this.hasAudienceConstraints(audience)) {
      return true;
    }

    const roleTargets = this.toStringArray(audience.roles).map((r) => r.toLowerCase());
    if (roleTargets.some((role) => normalizedRoles.has(role))) {
      return true;
    }

    const [studentProfile, parentProfile] = await Promise.all([
      this.prisma.students.findFirst({
        where: {
          userId: currentUser.id,
          schoolId: currentUser.schoolId,
          isDeleted: false,
        },
        select: { id: true, classId: true, gradeLevelId: true },
      }),
      this.prisma.parents.findFirst({
        where: {
          userId: currentUser.id,
          schoolId: currentUser.schoolId,
          isDeleted: false,
        },
        select: { id: true },
      }),
    ]);

    const studentTargets = this.toStringArray(audience.students);
    if (
      studentTargets.includes(currentUser.id) ||
      (studentProfile && studentTargets.includes(studentProfile.id))
    ) {
      return true;
    }

    const parentTargets = this.toStringArray(audience.parents);
    if (
      parentTargets.includes(currentUser.id) ||
      (parentProfile && parentTargets.includes(parentProfile.id))
    ) {
      return true;
    }

    const classTargets = this.toStringArray(audience.classes);
    if (studentProfile?.classId && classTargets.includes(studentProfile.classId)) {
      return true;
    }

    const gradeTargets = this.toStringArray(audience.gradeLevels || audience.grades);
    if (studentProfile?.gradeLevelId && gradeTargets.includes(studentProfile.gradeLevelId)) {
      return true;
    }

    return false;
  }

  private isManagement(roles?: string[]): boolean {
    const normalized = new Set((roles || []).map((role) => role.toLowerCase()));
    return normalized.has('superadmin') || normalized.has('itsupport') || normalized.has('admin');
  }

  private isPublishedInWindow(announcement: any, now = new Date()): boolean {
    if (announcement?.announcementStatus !== AnnouncementStatus.Published) return false;
    if (announcement.publishAt && new Date(announcement.publishAt) > now) return false;
    if (announcement.expireAt && new Date(announcement.expireAt) <= now) return false;
    return true;
  }

  private hasAudienceConstraints(audience: any): boolean {
    const candidateKeys = [
      'roles',
      'classes',
      'students',
      'parents',
      'gradeLevels',
      'grades',
      'departments',
    ];
    return candidateKeys.some((key) => this.toStringArray(audience?.[key]).length > 0);
  }

  private toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  }

  private tryParseJson(value: string): any {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return AnnouncementQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), AnnouncementQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(
      Math.max(normalized, AnnouncementQueryService.MIN_LIMIT),
      AnnouncementQueryService.MAX_LIMIT,
    );
  }
}
