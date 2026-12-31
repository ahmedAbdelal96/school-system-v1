import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ActivityRegistrations as PrismaRegistration } from '@prisma/client';

export type RegistrationWithRelations = PrismaRegistration & {
  students?: {
    id: string;
    studentCode: string;
    users?: { fullName: string; nameAr: string | null } | null;
    gradeLevels?: { name: string; nameAr: string | null } | null;
    classes?: { name: string; nameAr: string | null } | null;
  } | null;
  activities?: {
    id: string;
    name: string;
    nameAr: string | null;
    category: string | null;
    location: string | null;
  } | null;
};

export interface RegistrationCreateInput {
  activityId: string;
  schoolId: string;
  studentId: string;
  status?: string;
  consentStatus?: string;
  feeInvoiceId?: string | null;
}

export interface RegistrationFindManyOptions {
  schoolId: string;
  activityId?: string;
  studentId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ActivityRegistrationRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get defaultInclude(): Prisma.ActivityRegistrationsInclude {
    return {
      students: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
          gradeLevels: {
            select: { name: true, nameAr: true },
          },
          classes: {
            select: { name: true, nameAr: true },
          },
        },
      },
      activities: {
        select: {
          id: true,
          name: true,
          nameAr: true,
          category: true,
          location: true,
        },
      },
    };
  }

  /**
   * Create a new registration
   */
  async create(
    data: RegistrationCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<RegistrationWithRelations> {
    return client.activityRegistrations.create({
      data: {
        activityId: data.activityId,
        schoolId: data.schoolId,
        studentId: data.studentId,
        status: data.status || 'registered',
        consentStatus: data.consentStatus || 'not_required',
        feeInvoiceId: data.feeInvoiceId ?? null,
      },
      include: this.defaultInclude,
    }) as Promise<RegistrationWithRelations>;
  }

  /**
   * Find registration by activity and student
   */
  async findByActivityAndStudent(
    activityId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<RegistrationWithRelations | null> {
    return client.activityRegistrations.findFirst({
      where: { activityId, studentId },
      include: this.defaultInclude,
    }) as Promise<RegistrationWithRelations | null>;
  }

  /**
   * Find many registrations
   */
  async findMany(
    options: RegistrationFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: RegistrationWithRelations[]; total: number }> {
    const { schoolId, activityId, studentId, status, page = 1, limit = 10 } = options;

    const where: Prisma.ActivityRegistrationsWhereInput = { schoolId };
    if (activityId) where.activityId = activityId;
    if (studentId) where.studentId = studentId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      client.activityRegistrations.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { registeredAt: 'desc' },
      }) as Promise<RegistrationWithRelations[]>,
      client.activityRegistrations.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Update registration status
   */
  async updateStatus(
    id: string,
    status: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<RegistrationWithRelations> {
    return client.activityRegistrations.update({
      where: { id },
      data: { status },
      include: this.defaultInclude,
    }) as Promise<RegistrationWithRelations>;
  }

  /**
   * Delete registration
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.activityRegistrations.delete({ where: { id } });
  }

  /**
   * Count active registrations for an activity
   */
  async countActiveByActivity(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.activityRegistrations.count({
      where: { activityId, status: 'registered' },
    });
  }
}
