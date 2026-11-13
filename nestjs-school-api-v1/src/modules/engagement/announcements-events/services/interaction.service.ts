import { Injectable, BadRequestException } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  AnnouncementCommentRepository,
  AnnouncementReactionRepository,
  EventCommentRepository,
  EventReactionRepository,
} from '../repositories/interaction.repository';
import { AnnouncementValidationService } from './announcement-validation.service';
import { EventValidationService } from './event-validation.service';
import {
  AnnouncementComments,
  AnnouncementReactions,
  EventComments,
  EventReactions,
  CommentStatus,
  ReactionType,
} from '@prisma/client';

/**
 * ============================================================================
 * INTERACTION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Comments & Reactions for Announcements & Events
 *
 * **Purpose**:
 * - Add/Edit/Delete comments
 * - Add/Toggle reactions
 * - Moderate comments
 *
 * ============================================================================
 */

export interface AddCommentInput {
  content: string;
  contentAr?: string;
  userId: string;
  parentId?: string;
}

@Injectable()
export class InteractionService {
  constructor(
    private readonly announcementCommentRepo: AnnouncementCommentRepository,
    private readonly announcementReactionRepo: AnnouncementReactionRepository,
    private readonly eventCommentRepo: EventCommentRepository,
    private readonly eventReactionRepo: EventReactionRepository,
    private readonly announcementValidation: AnnouncementValidationService,
    private readonly eventValidation: EventValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(InteractionService.name);
  }

  // =========================================================================
  // ANNOUNCEMENT COMMENTS
  // =========================================================================

  async addAnnouncementComment(
    announcementId: string,
    input: AddCommentInput,
  ): Promise<AnnouncementComments> {
    this.logger.log(`Adding comment to announcement: ${announcementId}`);

    const announcement = await this.announcementValidation.validateExists(announcementId);
    this.announcementValidation.validateCommentsAllowed(announcement);

    // Determine initial status based on moderation setting
    const initialStatus = announcement.requireCommentModeration
      ? CommentStatus.Pending
      : CommentStatus.Approved;

    return this.announcementCommentRepo.create({
      schoolId: announcement.schoolId,
      announcementId,
      userId: input.userId,
      content: input.content,
      contentAr: input.contentAr,
      parentId: input.parentId,
      commentStatus: initialStatus,
    });
  }

  async updateAnnouncementComment(
    commentId: string,
    userId: string,
    content: string,
    contentAr?: string,
  ): Promise<AnnouncementComments> {
    const comment = await this.announcementCommentRepo.findById(commentId);
    if (!comment) throw new BadRequestException('Comment not found');
    if (comment.userId !== userId) throw new BadRequestException('Not your comment');

    return this.announcementCommentRepo.update(commentId, {
      content,
      contentAr,
      isEdited: true,
    });
  }

  async deleteAnnouncementComment(commentId: string, userId: string): Promise<void> {
    const comment = await this.announcementCommentRepo.findById(commentId);
    if (!comment) throw new BadRequestException('Comment not found');
    if (comment.userId !== userId) throw new BadRequestException('Not your comment');

    await this.announcementCommentRepo.delete(commentId);
  }

  async moderateAnnouncementComment(
    commentId: string,
    status: CommentStatus,
  ): Promise<AnnouncementComments> {
    return this.announcementCommentRepo.update(commentId, { commentStatus: status });
  }

  // =========================================================================
  // ANNOUNCEMENT REACTIONS
  // =========================================================================

  async toggleAnnouncementReaction(
    announcementId: string,
    userId: string,
    reactionType: ReactionType,
  ): Promise<{ added: boolean; reaction?: AnnouncementReactions }> {
    this.logger.log(`Toggling reaction on announcement: ${announcementId}`);

    const announcement = await this.announcementValidation.validateExists(announcementId);
    this.announcementValidation.validateReactionsAllowed(announcement);

    const existing = await this.announcementReactionRepo.findByAnnouncementAndUser(
      announcement.schoolId,
      announcementId,
      userId,
    );

    if (existing) {
      if (existing.reactionType === reactionType) {
        // Remove reaction
        await this.announcementReactionRepo.delete(existing.id);
        return { added: false };
      } else {
        // Change reaction type
        const updated = await this.announcementReactionRepo.update(existing.id, {
          reactionType,
        });
        return { added: true, reaction: updated };
      }
    } else {
      // Add new reaction
      const reaction = await this.announcementReactionRepo.create({
        schoolId: announcement.schoolId,
        announcementId,
        userId,
        reactionType,
      });
      return { added: true, reaction };
    }
  }

  async removeAnnouncementReaction(announcementId: string, userId: string): Promise<void> {
    const announcement = await this.announcementValidation.validateExists(announcementId);
    const existing = await this.announcementReactionRepo.findByAnnouncementAndUser(
      announcement.schoolId,
      announcementId,
      userId,
    );
    if (existing) {
      await this.announcementReactionRepo.delete(existing.id);
    }
  }

  // =========================================================================
  // EVENT COMMENTS
  // =========================================================================

  async addEventComment(eventId: string, input: AddCommentInput): Promise<EventComments> {
    this.logger.log(`Adding comment to event: ${eventId}`);

    const event = await this.eventValidation.validateExists(eventId);
    this.eventValidation.validateCommentsAllowed(event);

    const initialStatus = event.requireCommentModeration
      ? CommentStatus.Pending
      : CommentStatus.Approved;

    return this.eventCommentRepo.create({
      schoolId: event.schoolId,
      eventId,
      userId: input.userId,
      content: input.content,
      parentId: input.parentId,
      commentStatus: initialStatus,
    });
  }

  async updateEventComment(
    commentId: string,
    userId: string,
    content: string,
    contentAr?: string,
  ): Promise<EventComments> {
    const comment = await this.eventCommentRepo.findById(commentId);
    if (!comment) throw new BadRequestException('Comment not found');
    if (comment.userId !== userId) throw new BadRequestException('Not your comment');

    return this.eventCommentRepo.update(commentId, {
      content,
      contentAr,
      isEdited: true,
    });
  }

  async deleteEventComment(commentId: string, userId: string): Promise<void> {
    const comment = await this.eventCommentRepo.findById(commentId);
    if (!comment) throw new BadRequestException('Comment not found');
    if (comment.userId !== userId) throw new BadRequestException('Not your comment');

    await this.eventCommentRepo.delete(commentId);
  }

  async moderateEventComment(commentId: string, status: CommentStatus): Promise<EventComments> {
    return this.eventCommentRepo.update(commentId, { commentStatus: status });
  }

  // =========================================================================
  // EVENT REACTIONS
  // =========================================================================

  async toggleEventReaction(
    eventId: string,
    userId: string,
    reactionType: ReactionType,
  ): Promise<{ added: boolean; reaction?: EventReactions }> {
    this.logger.log(`Toggling reaction on event: ${eventId}`);

    const event = await this.eventValidation.validateExists(eventId);
    this.eventValidation.validateReactionsAllowed(event);

    const existing = await this.eventReactionRepo.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );

    if (existing) {
      if (existing.reactionType === reactionType) {
        await this.eventReactionRepo.delete(existing.id);
        return { added: false };
      } else {
        const updated = await this.eventReactionRepo.update(existing.id, { reactionType });
        return { added: true, reaction: updated };
      }
    } else {
      const reaction = await this.eventReactionRepo.create({
        schoolId: event.schoolId,
        eventId,
        userId,
        reactionType,
      });
      return { added: true, reaction };
    }
  }

  async removeEventReaction(eventId: string, userId: string): Promise<void> {
    const event = await this.eventValidation.validateExists(eventId);
    const existing = await this.eventReactionRepo.findByEventAndUser(
      event.schoolId,
      eventId,
      userId,
    );
    if (existing) {
      await this.eventReactionRepo.delete(existing.id);
    }
  }
}
