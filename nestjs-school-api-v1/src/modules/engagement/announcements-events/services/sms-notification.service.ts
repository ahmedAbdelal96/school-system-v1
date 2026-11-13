import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { AnnouncementRepository } from '../repositories/announcement.repository';
import { EventRepository } from '../repositories/event.repository';
import { AnnouncementType, AnnouncementStatus } from '@prisma/client';

/**
 * ============================================================================
 * SMS NOTIFICATION SERVICE
 * ============================================================================
 *
 * **Purpose**: Optional SMS API for Emergency Notifications
 *
 * **How It Works**:
 * - School calls this API when they want to send SMS
 * - Returns phone numbers and message content
 * - School uses their own SMS provider to send
 *
 * **Why This Design?**
 * - Schools have different SMS providers
 * - No vendor lock-in
 * - School controls SMS costs
 * - Flexible integration
 *
 * ============================================================================
 */

export interface SmsRecipient {
  phone: string;
  name: string;
  nameAr?: string;
  role: 'parent' | 'teacher' | 'staff';
  studentName?: string;
}

export interface SmsPreparedMessage {
  announcementId?: string;
  eventId?: string;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  priority: string;
  recipients: SmsRecipient[];
  totalRecipients: number;
}

@Injectable()
export class SmsNotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly announcementRepository: AnnouncementRepository,
    private readonly eventRepository: EventRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(SmsNotificationService.name);
  }

  // =========================================================================
  // PREPARE SMS FOR ANNOUNCEMENT
  // =========================================================================

  /**
   * Prepare SMS data for an announcement
   *
   * Returns all parent phone numbers and message content
   * School then uses their SMS provider to send
   *
   * @param announcementId - Announcement UUID
   * @param schoolId - School UUID
   * @returns Prepared SMS data
   */
  async prepareAnnouncementSms(
    announcementId: string,
    schoolId: string,
  ): Promise<SmsPreparedMessage> {
    this.logger.log(`Preparing SMS for announcement: ${announcementId}`);

    const announcement = await this.announcementRepository.findById(announcementId, schoolId);

    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    // Only allow SMS for published emergency announcements
    if (announcement.announcementType !== AnnouncementType.Emergency) {
      throw new BadRequestException('SMS is only available for Emergency announcements');
    }

    if (announcement.announcementStatus !== AnnouncementStatus.Published) {
      throw new BadRequestException('Announcement must be Published before sending SMS');
    }

    // Get all parent phone numbers for this school
    const recipients = await this.getParentPhoneNumbers(schoolId);

    // Prepare short SMS message (max 160 chars for single SMS)
    const shortMessage = this.createShortMessage(
      announcement.title,
      announcement.summary || announcement.content,
    );

    const shortMessageAr = announcement.titleAr
      ? this.createShortMessage(
          announcement.titleAr,
          announcement.summaryAr || announcement.contentAr || '',
        )
      : undefined;

    return {
      announcementId,
      title: announcement.title,
      titleAr: announcement.titleAr || undefined,
      message: shortMessage,
      messageAr: shortMessageAr,
      priority: announcement.priority,
      recipients,
      totalRecipients: recipients.length,
    };
  }

  // =========================================================================
  // PREPARE SMS FOR EVENT
  // =========================================================================

  /**
   * Prepare SMS data for an event (e.g., cancellation notice)
   */
  async prepareEventSms(
    eventId: string,
    schoolId: string,
    messageType: 'reminder' | 'cancellation' | 'update',
  ): Promise<SmsPreparedMessage> {
    this.logger.log(`Preparing SMS for event: ${eventId} (${messageType})`);

    const event = await this.eventRepository.findById(eventId, schoolId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    // Get parent phone numbers
    const recipients = await this.getParentPhoneNumbers(schoolId);

    // Create message based on type
    let message: string;
    let messageAr: string | undefined;

    switch (messageType) {
      case 'cancellation':
        message = `CANCELLED: ${event.title} scheduled for ${this.formatDate(event.startTime)} has been cancelled.`;
        if (event.titleAr) {
          messageAr = `تم الإلغاء: ${event.titleAr} المقرر في ${this.formatDate(event.startTime)} تم إلغاؤه.`;
        }
        break;

      case 'reminder':
        message = `Reminder: ${event.title} is on ${this.formatDate(event.startTime)} at ${event.venue || 'TBA'}.`;
        if (event.titleAr) {
          messageAr = `تذكير: ${event.titleAr} في ${this.formatDate(event.startTime)} في ${event.venueAr || event.venue || 'سيتم تحديده'}.`;
        }
        break;

      case 'update':
        message = `Update: ${event.title} details have been updated. Please check the app for more info.`;
        if (event.titleAr) {
          messageAr = `تحديث: تم تحديث تفاصيل ${event.titleAr}. يرجى مراجعة التطبيق للمزيد.`;
        }
        break;
    }

    return {
      eventId,
      title: event.title,
      titleAr: event.titleAr || undefined,
      message,
      messageAr,
      priority: event.priority,
      recipients,
      totalRecipients: recipients.length,
    };
  }

  // =========================================================================
  // GET RECIPIENTS
  // =========================================================================

  /**
   * Get all parent phone numbers for a school
   */
  private async getParentPhoneNumbers(schoolId: string): Promise<SmsRecipient[]> {
    // Get parents with their user info
    const parents = await this.prisma.parents.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            phone: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    const recipients: SmsRecipient[] = [];

    for (const parent of parents) {
      if (parent.users?.phone) {
        recipients.push({
          phone: parent.users.phone,
          name: parent.users.fullName || '',
          nameAr: parent.users.nameAr || undefined,
          role: 'parent',
        });
      }
    }

    return recipients;
  }

  /**
   * Get teacher phone numbers for a school
   */
  async getTeacherPhoneNumbers(schoolId: string): Promise<SmsRecipient[]> {
    const teachers = await this.prisma.teachers.findMany({
      where: {
        schoolId,
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            phone: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    return teachers
      .filter((t) => t.users?.phone)
      .map((t) => ({
        phone: t.users.phone!,
        name: t.users?.fullName || '',
        nameAr: t.users?.nameAr || undefined,
        role: 'teacher' as const,
      }));
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  /**
   * Create short message for SMS (max 160 chars)
   */
  private createShortMessage(title: string, content: string): string {
    const prefix = `[School Alert] `;
    const maxLength = 160 - prefix.length;

    let message = `${title}: ${content}`;

    if (message.length > maxLength) {
      message = message.substring(0, maxLength - 3) + '...';
    }

    return prefix + message;
  }

  /**
   * Format date for SMS
   */
  private formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
