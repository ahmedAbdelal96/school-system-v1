import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ActivityAttendance as PrismaAttendance } from '@prisma/client';

export type AttendanceWithRelations = PrismaAttendance & {
  students?: {
    id: string;
    users?: { fullName: string; nameAr: string | null } | null;
  } | null;
  activities?: {
    id: string;
    name: string;
    nameAr: string | null;
  } | null;
};

export interface AttendanceCreateInput {
  activityId: string;
  schoolId: string;
  studentId: string;
  date: Date;
  status: string;
}

export interface AttendanceUpdateInput {
  status?: string;
}

export interface AttendanceFindManyOptions {
  schoolId: string;
  activityId?: string;
  studentId?: string;
  date?: Date;
  dateFrom?: Date;
  dateTo?: Date;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ActivityAttendanceRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get defaultInclude(): Prisma.ActivityAttendanceInclude {
    return {
      students: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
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
   * Create attendance record
   */
  async create(
    data: AttendanceCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<AttendanceWithRelations> {
    return client.activityAttendance.create({
      data: {
        activityId: data.activityId,
        schoolId: data.schoolId,
        studentId: data.studentId,
        date: data.date,
        status: data.status as any,
      },
      include: this.defaultInclude,
    }) as Promise<AttendanceWithRelations>;
  }

  /**
   * Find attendance by activity, student and date
   */
  async findByActivityStudentDate(
    activityId: string,
    studentId: string,
    date: Date,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<AttendanceWithRelations | null> {
    // Normalize date to start of day for comparison
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return client.activityAttendance.findFirst({
      where: {
        activityId,
        studentId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: this.defaultInclude,
    }) as Promise<AttendanceWithRelations | null>;
  }

  /**
   * Find attendance by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<AttendanceWithRelations | null> {
    return client.activityAttendance.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<AttendanceWithRelations | null>;
  }

  /**
   * Find many attendance records
   */
  async findMany(
    options: AttendanceFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: AttendanceWithRelations[]; total: number }> {
    const {
      schoolId,
      activityId,
      studentId,
      date,
      dateFrom,
      dateTo,
      status,
      page = 1,
      limit = 10,
    } = options;

    const where: Prisma.ActivityAttendanceWhereInput = { schoolId };
    if (activityId) where.activityId = activityId;
    if (studentId) where.studentId = studentId;
    if (status) where.status = status as any;

    // Date filtering
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.date = { gte: startOfDay, lte: endOfDay };
    } else if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const [data, total] = await Promise.all([
      client.activityAttendance.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { date: 'desc' },
      }) as Promise<AttendanceWithRelations[]>,
      client.activityAttendance.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Update attendance record
   */
  async update(
    id: string,
    data: AttendanceUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<AttendanceWithRelations> {
    return client.activityAttendance.update({
      where: { id },
      data: {
        status: data.status as any,
      },
      include: this.defaultInclude,
    }) as Promise<AttendanceWithRelations>;
  }

  /**
   * Upsert attendance record
   */
  async upsert(
    activityId: string,
    studentId: string,
    date: Date,
    createData: AttendanceCreateInput,
    updateData: AttendanceUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<AttendanceWithRelations> {
    const existing = await this.findByActivityStudentDate(activityId, studentId, date, client);

    if (existing) {
      return this.update(existing.id, updateData, client);
    }

    return this.create(createData, client);
  }

  /**
   * Delete attendance record
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.activityAttendance.delete({ where: { id } });
  }

  /**
   * Count attendance by activity and status
   */
  async countByActivityAndStatus(
    activityId: string,
    status: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.activityAttendance.count({
      where: { activityId, status: status as any },
    });
  }

  /**
   * Get attendance statistics for an activity
   */
  async getActivityAttendanceStats(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
  }> {
    const [total, present, absent, late, excused] = await Promise.all([
      client.activityAttendance.count({ where: { activityId } }),
      client.activityAttendance.count({ where: { activityId, status: 'Present' } }),
      client.activityAttendance.count({ where: { activityId, status: 'Absent' } }),
      client.activityAttendance.count({ where: { activityId, status: 'Late' } }),
      client.activityAttendance.count({ where: { activityId, status: 'Excused' } }),
    ]);

    return { total, present, absent, late, excused };
  }
}
