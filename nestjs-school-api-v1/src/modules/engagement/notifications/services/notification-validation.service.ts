import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationTemplateRepository } from '../repositories/notification-template.repository';

@Injectable()
export class NotificationValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationRepo: NotificationRepository,
    private readonly templateRepo: NotificationTemplateRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationValidationService.name);
  }

  // =========================================================================
  // USER VALIDATION
  // =========================================================================

  async validateUserExists(userId: string): Promise<{
    id: string;
    schoolId: string | null;
    email: string | null;
    phone: string | null;
  }> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, schoolId: true, email: true, phone: true },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    return user;
  }

  async validateUsersExist(userIds: string[], schoolId?: string): Promise<string[]> {
    const users = await this.prisma.users.findMany({
      where: { id: { in: userIds }, ...(schoolId ? { schoolId } : {}) },
      select: { id: true },
    });

    const existingIds = users.map((u) => u.id);
    const missingIds = userIds.filter((id) => !existingIds.includes(id));

    if (missingIds.length > 0) {
      this.logger.warn(`Some users not found: ${missingIds.join(', ')}`, 'validateUsersExist');
    }

    return existingIds;
  }

  // =========================================================================
  // NOTIFICATION VALIDATION
  // =========================================================================

  async validateNotificationExists(id: string): Promise<void> {
    const notification = await this.notificationRepo.findById(id);
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }
  }

  async validateNotificationOwnership(notificationId: string, userId: string): Promise<void> {
    const notification = await this.notificationRepo.findByIdAndUser(notificationId, userId);

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }
  }

  // =========================================================================
  // TEMPLATE VALIDATION
  // =========================================================================

  async validateTemplateExists(templateId: string): Promise<void> {
    const template = await this.templateRepo.findById(templateId);
    if (!template) {
      throw new NotFoundException('Template not found');
    }
  }

  async validateTemplateAccess(templateId: string, schoolId: string | null): Promise<void> {
    const template = await this.templateRepo.findById(templateId);

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    // System templates (schoolId = null) are accessible by all
    // School templates are only accessible by that school
    if (template.schoolId && template.schoolId !== schoolId) {
      throw new ForbiddenException('You can only access templates from your school');
    }
  }

  async validateTemplateActive(templateId: string): Promise<void> {
    const template = await this.templateRepo.findById(templateId);

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    if (!template.isActive) {
      throw new BadRequestException('Template is not active');
    }
  }

  validateTemplateVariables(
    requiredVariables: string[],
    providedVariables: Record<string, any>,
  ): void {
    const missingVars = requiredVariables.filter((v) => !(v in providedVariables));

    if (missingVars.length > 0) {
      throw new BadRequestException(`Missing required variables: ${missingVars.join(', ')}`);
    }
  }

  // =========================================================================
  // BULK VALIDATION
  // =========================================================================

  validateBulkLimit(count: number, maxLimit: number = 500): void {
    if (count > maxLimit) {
      throw new BadRequestException(
        `Bulk operation exceeds maximum limit of ${maxLimit} recipients`,
      );
    }

    if (count === 0) {
      throw new BadRequestException('No recipients provided for bulk notification');
    }
  }

  // =========================================================================
  // SCHEDULE VALIDATION
  // =========================================================================

  validateScheduledDate(scheduledFor: Date): void {
    if (scheduledFor <= new Date()) {
      throw new BadRequestException('Scheduled date must be in the future');
    }
  }
}
