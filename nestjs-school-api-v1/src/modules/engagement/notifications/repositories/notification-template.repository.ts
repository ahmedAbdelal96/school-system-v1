import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, NotificationTemplates } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class NotificationTemplateRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationTemplateRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES
  // =========================================================================

  private defaultInclude(): Prisma.NotificationTemplatesInclude {
    return {
      school: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
    };
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  async create(
    data: Prisma.NotificationTemplatesCreateInput,
    tx?: PrismaTransaction,
  ): Promise<NotificationTemplates> {
    const client = tx || this.prisma;
    return client.notificationTemplates.create({
      data,
      include: this.defaultInclude(),
    });
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  async findById(id: string): Promise<NotificationTemplates | null> {
    return this.prisma.notificationTemplates.findUnique({
      where: { id },
      include: this.defaultInclude(),
    });
  }

  async findMany(
    where: Prisma.NotificationTemplatesWhereInput,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Prisma.NotificationTemplatesOrderByWithRelationInput;
    },
  ): Promise<NotificationTemplates[]> {
    return this.prisma.notificationTemplates.findMany({
      where,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: this.defaultInclude(),
    });
  }

  async count(where: Prisma.NotificationTemplatesWhereInput): Promise<number> {
    return this.prisma.notificationTemplates.count({ where });
  }

  async findBySchool(
    schoolId: string | null,
    options?: {
      skip?: number;
      take?: number;
      type?: string;
      isActive?: boolean;
      includeSystem?: boolean;
    },
  ): Promise<NotificationTemplates[]> {
    const where: Prisma.NotificationTemplatesWhereInput = {};

    if (options?.includeSystem) {
      // Include both school-specific and system-wide templates
      where.OR = [{ schoolId: null }, { schoolId }];
    } else if (schoolId) {
      where.schoolId = schoolId;
    } else {
      where.schoolId = null; // System-wide only
    }

    if (options?.type) {
      where.type = options.type as any;
    }

    if (options?.isActive !== undefined) {
      where.isActive = options.isActive;
    }

    return this.findMany(where, {
      skip: options?.skip,
      take: options?.take,
    });
  }

  async findActiveByType(type: string, schoolId?: string): Promise<NotificationTemplates | null> {
    return this.prisma.notificationTemplates.findFirst({
      where: {
        type: type as any,
        isActive: true,
        OR: [{ schoolId: null }, { schoolId }],
      },
      orderBy: { schoolId: 'desc' }, // Prefer school-specific over system
      include: this.defaultInclude(),
    });
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  async update(
    id: string,
    data: Prisma.NotificationTemplatesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<NotificationTemplates> {
    const client = tx || this.prisma;
    return client.notificationTemplates.update({
      where: { id },
      data,
      include: this.defaultInclude(),
    });
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  async delete(id: string, tx?: PrismaTransaction): Promise<NotificationTemplates> {
    const client = tx || this.prisma;
    return client.notificationTemplates.delete({
      where: { id },
      include: this.defaultInclude(),
    });
  }
}
