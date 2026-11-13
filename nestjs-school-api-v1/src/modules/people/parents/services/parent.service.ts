import {
  Injectable,
  Inject,
  forwardRef,
  Logger,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ParentRepository, ParentWithUser } from '../repositories/parent.repository';
import { ParentValidationService } from './parent-validation.service';
import {
  CreateParentDto,
  UpdateParentDto,
  CreateParentWithUserDto,
  NotificationChannel,
} from '../dto';
import { ParentWithPasswordResponse } from '../entities/parent.entity';
import { UserService } from '../../../platform/users/services/user.service';
import { generateSimplePassword } from '../../../../common/utils/security';
import { MessageSenderService, MessageChannel } from '../../../../shared/services/message-sender';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class ParentService {
  private readonly logger = new Logger(ParentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ParentRepository,
    private readonly validationService: ParentValidationService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly messageSender: MessageSenderService,
    private readonly countersService: CountersService,
  ) {}

  /**
   * Create a new parent
   *
   * **Business Rules**:
   * - userId is REQUIRED (every parent must have a user account)
   * - User must exist and have Parent role
   * - School must exist
   * - One parent per user per school
   */
  async create(dto: CreateParentDto): Promise<ParentWithUser> {
    // Validate all requirements
    await Promise.all([
      this.validationService.validateSchoolExists(dto.schoolId),
      this.validationService.validateUserIsParent(dto.userId),
    ]);

    // Check for duplicates
    await this.validationService.validateParentNotExists(dto.userId, dto.schoolId);

    // Create within transaction
    return this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          userId: dto.userId,
          schoolId: dto.schoolId,
          relationship: dto.relationship,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        dto.schoolId,
        'parents',
        { total: 1 },
        'list',
        tx as any,
      );

      return created;
    });
  }

  /**
   * Create a parent WITH a new user account in one transaction
   *
   * **Password Behavior**:
   * - If password provided → use it, mustChangePassword = false
   * - If password NOT provided → auto-generate secure password, mustChangePassword = true
   * - Generated password returned in response (one-time)
   *
   * **Notification Behavior**:
   * - If dto.notification.sendNotification = true → send password via selected channels
   */
  async createWithUser(
    dto: CreateParentWithUserDto,
    createdBy: string,
  ): Promise<ParentWithPasswordResponse> {
    this.logger.log(`Creating parent with new user account: ${dto.user.fullName}`);

    // Validate school exists
    await this.validationService.validateSchoolExists(dto.schoolId);

    // Generate password if not provided
    const wasPasswordGenerated = !dto.user.password;
    const password = dto.user.password || generateSimplePassword(10);

    const parentEntity = await this.prisma.$transaction(async (tx) => {
      // Create User account with mustChangePassword flag
      const user = await this.userService.create({
        fullName: dto.user.fullName,
        nameAr: dto.user.nameAr,
        email: dto.user.email,
        password: password,
        phone: dto.user.phone,
        avatar: dto.user.avatar,
        schoolId: dto.schoolId,
        createdBy,
        mustChangePassword: wasPasswordGenerated, // Force change on first login if auto-generated
      });

      this.logger.log(`User created for parent: ${user.id}`);

      // Create Parent profile linked to user
      const parent = await this.repository.create(
        {
          userId: user.id,
          schoolId: dto.schoolId,
          relationship: dto.relationship,
        },
        tx,
      );

      await this.countersService.incrementCounters(
        dto.schoolId,
        'parents',
        { total: 1 },
        'list',
        tx as any,
      );

      return parent;
    });

    // Send password notification (after transaction completes)
    if (dto.notification?.sendNotification && wasPasswordGenerated) {
      await this.sendPasswordNotification(dto, password);
    }

    // Return response with generated password (only if it was auto-generated)
    return {
      parent: parentEntity,
      generatedPassword: wasPasswordGenerated ? password : undefined,
    };
  }

  /**
   * Send password notification via configured channels
   */
  private async sendPasswordNotification(
    dto: CreateParentWithUserDto,
    password: string,
  ): Promise<void> {
    try {
      const channels = dto.notification?.channels || [NotificationChannel.SMS];
      const language = dto.notification?.language || 'ar';

      // Map NotificationChannel enum to MessageChannel enum
      const messageChannels = channels.map((ch) => {
        switch (ch) {
          case NotificationChannel.SMS:
            return MessageChannel.SMS;
          case NotificationChannel.EMAIL:
            return MessageChannel.EMAIL;
          case NotificationChannel.WHATSAPP:
            return MessageChannel.WHATSAPP;
          default:
            return MessageChannel.SMS;
        }
      });

      const result = await this.messageSender.sendPasswordNotification({
        fullName: dto.user.fullName,
        phone: dto.user.phone,
        email: dto.user.email,
        password,
        channels: messageChannels,
        language,
      });

      if (result.success) {
        this.logger.log(`Password notification sent via: ${result.successfulChannels.join(', ')}`);
      } else {
        this.logger.warn(
          `Failed to send password notification: ${result.failedChannels.join(', ')}`,
        );
      }
    } catch (error) {
      // Don't fail the whole operation if notification fails
      this.logger.error(`Error sending password notification: ${error.message}`);
    }
  }

  /**
   * Update a parent
   */
  async update(id: string, dto: UpdateParentDto): Promise<ParentWithUser> {
    await this.validationService.validateParentExists(id);

    return this.prisma.$transaction(async (tx) => {
      return this.repository.update(id, { relationship: dto.relationship }, tx);
    });
  }

  /**
   * Soft delete a parent
   */
  async remove(id: string, deletedBy: string): Promise<ParentWithUser> {
    await this.validationService.validateCanDelete(id);

    return this.prisma.$transaction(async (tx) => {
      const current = await this.repository.findById(id);
      const deleted = await this.repository.softDelete(id, deletedBy, tx);
      const schoolId = current?.schoolId ?? deleted.schoolId;
      if (schoolId) {
        await this.countersService.incrementCounters(
          schoolId,
          'parents',
          { total: -1 },
          'list',
          tx as any,
        );
      }
      return this.repository.findById(deleted.id) as Promise<ParentWithUser>;
    });
  }

  /**
   * Restore a soft-deleted parent
   */
  async restore(id: string): Promise<ParentWithUser> {
    await this.validationService.validateCanRestore(id);

    return this.prisma.$transaction(async (tx) => {
      const restored = await this.repository.restore(id, tx);
      if (restored.schoolId) {
        await this.countersService.incrementCounters(
          restored.schoolId,
          'parents',
          { total: 1 },
          'list',
          tx as any,
        );
      }
      return this.repository.findById(restored.id) as Promise<ParentWithUser>;
    });
  }

  async assertParentScopedToSchool(parentId: string, schoolId?: string): Promise<void> {
    if (!schoolId) return;

    const parent = await this.repository.findById(parentId);
    if (!parent) {
      throw new NotFoundException(`Parent with ID "${parentId}" not found`);
    }

    if (parent.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant parent access is not allowed');
    }
  }
}
