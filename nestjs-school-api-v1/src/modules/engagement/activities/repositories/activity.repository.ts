import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Activities as PrismaActivity } from '@prisma/client';

export type ActivityWithRelations = PrismaActivity & {
  schools?: { id: string; name: string } | null;
  activitySupervisors?: Array<{
    id: string;
    teacherId: string | null;
    role: string | null;
    createdAt: Date | null;
    users?: {
      id: string;
      fullName: string;
      nameAr: string | null;
    } | null;
  }>;
  activityRegistrations?: Array<{
    id: string;
    studentId: string;
    status: string | null;
    registeredAt: Date;
    students?: {
      id: string;
      studentCode: string;
      users?: { fullName: string; nameAr: string | null } | null;
      gradeLevels?: { name: string; nameAr: string | null } | null;
      classes?: { name: string; nameAr: string | null } | null;
    } | null;
  }>;
  _count?: {
    activityRegistrations: number;
    activityAttendance: number;
    activityFeedback: number;
  } | null;
};

export interface ActivityCreateInput {
  schoolId: string;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  category?: string | null;
  location?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  maxParticipants?: number | null;
  status?: string;
}

export interface ActivityUpdateInput {
  name?: string;
  nameAr?: string | null;
  description?: string | null;
  category?: string | null;
  location?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  maxParticipants?: number | null;
  status?: string;
}

export interface ActivityFindManyOptions {
  schoolId: string;
  search?: string;
  category?: string;
  status?: string;
  location?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeSupervisors?: boolean;
  includeRegistrations?: boolean;
}

@Injectable()
export class ActivityRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include for activity queries
   */
  private getInclude(options?: {
    supervisors?: boolean;
    registrations?: boolean;
  }): Prisma.ActivitiesInclude {
    const include: Prisma.ActivitiesInclude = {
      schools: {
        select: { id: true, name: true },
      },
      _count: {
        select: {
          activityRegistrations: true,
          activityAttendance: true,
          activityFeedback: true,
        },
      },
    };

    if (options?.supervisors) {
      include.activitySupervisors = {
        include: {
          users: {
            select: { id: true, fullName: true, nameAr: true },
          },
        },
      };
    }

    if (options?.registrations) {
      include.activityRegistrations = {
        where: { status: 'registered' },
        include: {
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
        },
      };
    }

    return include;
  }

  /**
   * Create a new activity
   */
  async create(
    data: ActivityCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ActivityWithRelations> {
    return client.activities.create({
      data: {
        schoolId: data.schoolId,
        name: data.name,
        nameAr: data.nameAr,
        description: data.description,
        category: data.category,
        location: data.location,
        startDate: data.startDate,
        endDate: data.endDate,
        maxParticipants: data.maxParticipants,
        status: data.status as any,
      },
      include: this.getInclude(),
    }) as Promise<ActivityWithRelations>;
  }

  /**
   * Find activity by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
    options?: { supervisors?: boolean; registrations?: boolean },
  ): Promise<ActivityWithRelations | null> {
    return client.activities.findUnique({
      where: { id },
      include: this.getInclude(options),
    }) as Promise<ActivityWithRelations | null>;
  }

  /**
   * Find activity by ID and school
   */
  async findByIdAndSchool(
    id: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
    options?: { supervisors?: boolean; registrations?: boolean },
  ): Promise<ActivityWithRelations | null> {
    return client.activities.findFirst({
      where: { id, schoolId },
      include: this.getInclude(options),
    }) as Promise<ActivityWithRelations | null>;
  }

  /**
   * Find many activities with filtering and pagination
   */
  async findMany(
    options: ActivityFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: ActivityWithRelations[]; total: number }> {
    const {
      schoolId,
      search,
      category,
      status,
      location,
      startDate,
      endDate,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      includeSupervisors,
      includeRegistrations,
    } = options;

    const where: Prisma.ActivitiesWhereInput = { schoolId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (category) where.category = category;
    if (status) where.status = status as any;
    if (location) where.location = { contains: location, mode: 'insensitive' };

    if (startDate || endDate) {
      where.startDate = {};
      if (startDate) where.startDate.gte = startDate;
      if (endDate) where.startDate.lte = endDate;
    }

    const [data, total] = await Promise.all([
      client.activities.findMany({
        where,
        include: this.getInclude({
          supervisors: includeSupervisors,
          registrations: includeRegistrations,
        }),
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(sortBy, sortOrder),
      }) as Promise<ActivityWithRelations[]>,
      client.activities.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Update activity
   */
  async update(
    id: string,
    data: ActivityUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ActivityWithRelations> {
    const cleanData = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));

    return client.activities.update({
      where: { id },
      data: cleanData,
      include: this.getInclude(),
    }) as Promise<ActivityWithRelations>;
  }

  /**
   * Delete activity
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.activities.delete({ where: { id } });
  }

  /**
   * Increment participants count
   */
  async incrementParticipants(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await client.activities.update({
      where: { id },
      data: { currentParticipants: { increment: 1 } },
    });
  }

  /**
   * Decrement participants count
   */
  async decrementParticipants(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await client.activities.update({
      where: { id },
      data: { currentParticipants: { decrement: 1 } },
    });
  }

  /**
   * Count activities
   */
  async count(
    where: Prisma.ActivitiesWhereInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.activities.count({ where });
  }

  /**
   * Build order by clause
   */
  private buildOrderBy(
    sortBy: string,
    sortOrder: 'asc' | 'desc',
  ): Prisma.ActivitiesOrderByWithRelationInput {
    const orderByMap: Record<string, Prisma.ActivitiesOrderByWithRelationInput> = {
      createdAt: { createdAt: sortOrder },
      name: { name: sortOrder },
      startDate: { startDate: sortOrder },
      currentParticipants: { currentParticipants: sortOrder },
    };

    return orderByMap[sortBy] || { createdAt: sortOrder };
  }
}
