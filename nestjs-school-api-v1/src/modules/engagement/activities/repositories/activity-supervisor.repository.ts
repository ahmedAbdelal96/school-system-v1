import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ActivitySupervisors as PrismaSupervisor } from '@prisma/client';

export type SupervisorWithRelations = PrismaSupervisor & {
  users?: {
    id: string;
    fullName: string;
    nameAr: string | null;
  } | null;
  activities?: {
    id: string;
    name: string;
    nameAr: string | null;
  } | null;
};

export interface SupervisorCreateInput {
  activityId: string;
  schoolId: string;
  teacherId: string;
  role?: string | null;
}

export interface SupervisorFindManyOptions {
  schoolId: string;
  activityId?: string;
  teacherId?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ActivitySupervisorRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get defaultInclude(): Prisma.ActivitySupervisorsInclude {
    return {
      users: {
        select: { id: true, fullName: true, nameAr: true },
      },
      activities: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
    };
  }

  /**
   * Create a new supervisor assignment
   */
  async create(
    data: SupervisorCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SupervisorWithRelations> {
    return client.activitySupervisors.create({
      data: {
        activityId: data.activityId,
        schoolId: data.schoolId,
        teacherId: data.teacherId,
        role: data.role,
      },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations>;
  }

  /**
   * Find supervisor by activity and teacher
   */
  async findByActivityAndTeacher(
    activityId: string,
    teacherId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SupervisorWithRelations | null> {
    return client.activitySupervisors.findFirst({
      where: { activityId, teacherId },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations | null>;
  }

  /**
   * Find supervisor by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SupervisorWithRelations | null> {
    return client.activitySupervisors.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations | null>;
  }

  /**
   * Find many supervisors
   */
  async findMany(
    options: SupervisorFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: SupervisorWithRelations[]; total: number }> {
    const { schoolId, activityId, teacherId, page = 1, limit = 10 } = options;

    const where: Prisma.ActivitySupervisorsWhereInput = { schoolId };
    if (activityId) where.activityId = activityId;
    if (teacherId) where.teacherId = teacherId;

    const [data, total] = await Promise.all([
      client.activitySupervisors.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }) as Promise<SupervisorWithRelations[]>,
      client.activitySupervisors.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find all supervisors for an activity
   */
  async findByActivity(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SupervisorWithRelations[]> {
    return client.activitySupervisors.findMany({
      where: { activityId },
      include: this.defaultInclude,
      orderBy: { createdAt: 'desc' },
    }) as Promise<SupervisorWithRelations[]>;
  }

  /**
   * Update supervisor role
   */
  async updateRole(
    id: string,
    role: string | null,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SupervisorWithRelations> {
    return client.activitySupervisors.update({
      where: { id },
      data: { role },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations>;
  }

  /**
   * Delete supervisor assignment
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.activitySupervisors.delete({ where: { id } });
  }

  /**
   * Delete by activity and teacher
   */
  async deleteByActivityAndTeacher(
    activityId: string,
    teacherId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await client.activitySupervisors.deleteMany({
      where: { activityId, teacherId },
    });
  }

  /**
   * Count supervisors for an activity
   */
  async countByActivity(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.activitySupervisors.count({
      where: { activityId },
    });
  }
}
