import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { NotificationTemplateRepository } from '../repositories/notification-template.repository';
import { NotificationValidationService } from './notification-validation.service';
import { CreateNotificationTemplateDto, UpdateNotificationTemplateDto } from '../dto';
import { NotificationTemplateEntity } from '../entities';

@Injectable()
export class NotificationTemplateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: NotificationTemplateRepository,
    private readonly validationService: NotificationValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationTemplateService.name);
  }

  // =========================================================================
  // CREATE
  // =========================================================================

  async create(
    dto: CreateNotificationTemplateDto,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationTemplateEntity> {
    this.logger.log(`Creating notification template: ${dto.titleEn}`, 'create');

    const template = await this.prisma.$transaction(async (tx) => {
      return this.repository.create(
        {
          ...(currentUser?.schoolId && {
            school: { connect: { id: currentUser.schoolId } },
          }),
          type: dto.type as any,
          titleEn: dto.titleEn,
          titleAr: dto.titleAr,
          bodyEn: dto.bodyEn,
          bodyAr: dto.bodyAr,
          variables: dto.variables || [],
          isActive: dto.isActive ?? true,
        },
        tx,
      );
    });

    this.logger.log(`Template created: ${template.id}`, 'create');

    return this.mapToEntity(template);
  }

  // =========================================================================
  // UPDATE
  // =========================================================================

  async update(
    templateId: string,
    dto: UpdateNotificationTemplateDto,
    currentUser?: { schoolId?: string },
  ): Promise<NotificationTemplateEntity> {
    this.logger.log(`Updating notification template: ${templateId}`, 'update');

    // Validate access
    await this.validationService.validateTemplateAccess(templateId, currentUser?.schoolId || null);

    const template = await this.prisma.$transaction(async (tx) => {
      return this.repository.update(
        templateId,
        {
          ...(dto.type && { type: dto.type as any }),
          ...(dto.titleEn && { titleEn: dto.titleEn }),
          ...(dto.titleAr && { titleAr: dto.titleAr }),
          ...(dto.bodyEn && { bodyEn: dto.bodyEn }),
          ...(dto.bodyAr && { bodyAr: dto.bodyAr }),
          ...(dto.variables && { variables: dto.variables }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
        tx,
      );
    });

    this.logger.log(`Template updated: ${templateId}`, 'update');

    return this.mapToEntity(template);
  }

  // =========================================================================
  // DELETE
  // =========================================================================

  async delete(templateId: string, currentUser?: { schoolId?: string }): Promise<void> {
    this.logger.log(`Deleting notification template: ${templateId}`, 'delete');

    // Validate access
    await this.validationService.validateTemplateAccess(templateId, currentUser?.schoolId || null);

    await this.prisma.$transaction(async (tx) => {
      await this.repository.delete(templateId, tx);
    });

    this.logger.log(`Template deleted: ${templateId}`, 'delete');
  }

  // =========================================================================
  // HELPER
  // =========================================================================

  private mapToEntity(template: any): NotificationTemplateEntity {
    return {
      id: template.id,
      schoolId: template.schoolId,
      type: template.type,
      titleEn: template.titleEn,
      titleAr: template.titleAr,
      bodyEn: template.bodyEn,
      bodyAr: template.bodyAr,
      variables: template.variables,
      isActive: template.isActive,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }
}
