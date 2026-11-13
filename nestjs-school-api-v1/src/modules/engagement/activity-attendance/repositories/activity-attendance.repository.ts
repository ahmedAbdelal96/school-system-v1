import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ActivityAttendance, AttendanceStatus } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

/**
 * Prisma Transaction Type
 */
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class ActivityAttendanceRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(ActivityAttendanceRepository.name);
  }

  // =========================================================================
  // STANDARD INCLUDES
  // =========================================================================

  private defaultIncludes(): Prisma.ActivityAttendanceInclude {
    return {
      activities: {
        select: {
          id: true,
          name: true,
          nameAr: true,
          category: true,
          maxParticipants: true,
          currentParticipants: true,
        },
      },
      students: {
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
              nameAr: true,
            },
          },
          classes: {
            select: {
              id: true,
              name: true,
              nameAr: true,
            },
          },
        },
      },
      schools: {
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
    data: Prisma.ActivityAttendanceCreateInput,
    tx?: PrismaTransaction,
  ): Promise<ActivityAttendance> {
    const client = tx || this.prisma;

    return client.activityAttendance.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  async createMany(
    data: Prisma.ActivityAttendanceCreateManyInput[],
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;

    return client.activityAttendance.createMany({
      data,
      skipDuplicates: true,
    });
  }

  // =========================================================================
  // READ OPERATIONS (Single)
  // =========================================================================

  async findById(id: string): Promise<ActivityAttendance | null> {
    return this.prisma.activityAttendance.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findByIdAndSchool(id: string, schoolId: string): Promise<ActivityAttendance | null> {
    return this.prisma.activityAttendance.findFirst({
      where: { id, schoolId },
      include: this.defaultIncludes(),
    });
  }

  async findExisting(
    activityId: string,
    studentId: string,
    date: Date,
  ): Promise<ActivityAttendance | null> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.activityAttendance.findFirst({
      where: {
        activityId,
        studentId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: this.defaultIncludes(),
    });
  }

  // =========================================================================
  // READ OPERATIONS (Multiple)
  // =========================================================================

  async findMany(
    where: Prisma.ActivityAttendanceWhereInput,
    skip?: number,
    take?: number,
    orderBy?: Prisma.ActivityAttendanceOrderByWithRelationInput,
  ): Promise<ActivityAttendance[]> {
    return this.prisma.activityAttendance.findMany({
      where,
      skip,
      take,
      orderBy,
      include: this.defaultIncludes(),
    });
  }

  async count(where: Prisma.ActivityAttendanceWhereInput): Promise<number> {
    return this.prisma.activityAttendance.count({ where });
  }

  async findByActivity(
    activityId: string,
    filters?: {
      date?: Date;
      dateFrom?: Date;
      dateTo?: Date;
      status?: AttendanceStatus;
    },
  ): Promise<ActivityAttendance[]> {
    const where: Prisma.ActivityAttendanceWhereInput = { activityId };

    if (filters?.date) {
      const startOfDay = new Date(filters.date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(filters.date);
      endOfDay.setHours(23, 59, 59, 999);
      where.date = { gte: startOfDay, lte: endOfDay };
    } else if (filters?.dateFrom || filters?.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = filters.dateFrom;
      if (filters.dateTo) where.date.lte = filters.dateTo;
    }

    if (filters?.status) where.status = filters.status;

    return this.findMany(where, undefined, undefined, { date: 'desc' });
  }

  async findByStudent(
    studentId: string,
    filters?: {
      dateFrom?: Date;
      dateTo?: Date;
    },
  ): Promise<ActivityAttendance[]> {
    const where: Prisma.ActivityAttendanceWhereInput = { studentId };

    if (filters?.dateFrom || filters?.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = filters.dateFrom;
      if (filters.dateTo) where.date.lte = filters.dateTo;
    }

    return this.findMany(where, undefined, undefined, { date: 'desc' });
  }

  async findSessionAttendance(activityId: string, date: Date): Promise<ActivityAttendance[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return this.findMany(
      {
        activityId,
        date: { gte: startOfDay, lte: endOfDay },
      },
      undefined,
      undefined,
      { createdAt: 'asc' },
    );
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  async update(
    id: string,
    data: Prisma.ActivityAttendanceUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<ActivityAttendance> {
    const client = tx || this.prisma;

    return client.activityAttendance.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  async updateMany(
    where: Prisma.ActivityAttendanceWhereInput,
    data: Prisma.ActivityAttendanceUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;

    return client.activityAttendance.updateMany({
      where,
      data,
    });
  }

  // =========================================================================
  // DELETE OPERATIONS (Hard Delete - no soft delete fields in schema)
  // =========================================================================

  async delete(id: string, tx?: PrismaTransaction): Promise<ActivityAttendance> {
    const client = tx || this.prisma;

    return client.activityAttendance.delete({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async deleteMany(
    where: Prisma.ActivityAttendanceWhereInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;

    return client.activityAttendance.deleteMany({ where });
  }

  // =========================================================================
  // AGGREGATION & STATISTICS
  // =========================================================================

  async getActivityStats(activityId: string): Promise<{
    total: number;
    byStatus: Record<string, number>;
  }> {
    const stats = await this.prisma.activityAttendance.groupBy({
      by: ['status'],
      where: { activityId },
      _count: true,
    });

    const byStatus: Record<string, number> = {};
    let total = 0;

    stats.forEach((item) => {
      if (item.status) {
        byStatus[item.status] = item._count;
        total += item._count;
      }
    });

    return { total, byStatus };
  }

  async getStudentActivityStats(
    studentId: string,
    dateFrom?: Date,
    dateTo?: Date,
  ): Promise<
    Array<{
      activityId: string;
      activityName: string;
      category: string;
      total: number;
      present: number;
      absent: number;
      late: number;
    }>
  > {
    const where: Prisma.ActivityAttendanceWhereInput = { studentId };

    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const attendances = await this.prisma.activityAttendance.findMany({
      where,
      include: {
        activities: {
          select: {
            id: true,
            name: true,
            category: true,
          },
        },
      },
    });

    // Group by activity
    const activityMap = new Map<
      string,
      {
        activityId: string;
        activityName: string;
        category: string;
        total: number;
        present: number;
        absent: number;
        late: number;
      }
    >();

    attendances.forEach((att) => {
      const activityId = att.activityId || 'unknown';
      if (!activityMap.has(activityId)) {
        activityMap.set(activityId, {
          activityId,
          activityName: att.activities?.name || 'Unknown',
          category: att.activities?.category || 'Unknown',
          total: 0,
          present: 0,
          absent: 0,
          late: 0,
        });
      }

      const stats = activityMap.get(activityId)!;
      stats.total++;

      if (att.status === 'Present') stats.present++;
      else if (att.status === 'Absent') stats.absent++;
      else if (att.status === 'Late') stats.late++;
    });

    return Array.from(activityMap.values());
  }
}
