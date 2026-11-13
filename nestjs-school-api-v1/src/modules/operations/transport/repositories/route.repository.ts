import { Injectable } from '@nestjs/common';
import { Prisma, BusRoutes } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { PrismaTransaction } from './bus.repository';

export type RouteWithRelations = BusRoutes & {
  buses?: { id: string; busNumber: string; capacity: number | null } | null;
  schools?: { id: string; name: string } | null;
  studentBusRoutes?: Array<{
    id: string;
    studentId: string | null;
    students?: {
      id: string;
      users?: { id: string; fullName: string; nameAr: string | null; avatar: string | null } | null;
      gradeLevels?: { name: string; nameAr: string | null } | null;
      classes?: { name: string; nameAr: string | null } | null;
    } | null;
  }>;
  _count?: { studentBusRoutes: number };
};

export interface RouteIncludeOptions {
  bus?: boolean;
  students?: boolean;
  studentCount?: boolean;
}

@Injectable()
export class RouteRepository {
  constructor(private readonly prisma: PrismaService) {}

  private baseWhere(schoolId: string): Prisma.BusRoutesWhereInput {
    return { schoolId, isDeleted: false };
  }

  private buildInclude(options: RouteIncludeOptions = {}): Prisma.BusRoutesInclude {
    const include: Prisma.BusRoutesInclude = {};

    if (options.bus) {
      include.buses = {
        select: { id: true, busNumber: true, capacity: true },
      };
    }

    if (options.students) {
      include.studentBusRoutes = {
        where: { isDeleted: false },
        include: {
          students: {
            include: {
              users: { select: { id: true, fullName: true, nameAr: true, avatar: true } },
              gradeLevels: { select: { name: true, nameAr: true } },
              classes: { select: { name: true, nameAr: true } },
            },
          },
        },
      };
    }

    if (options.studentCount) {
      include._count = { select: { studentBusRoutes: true } };
    }

    return include;
  }

  async create(data: Prisma.BusRoutesCreateInput, tx?: PrismaTransaction): Promise<BusRoutes> {
    const client = tx || this.prisma;
    return client.busRoutes.create({ data });
  }

  async findById(
    id: string,
    schoolId: string,
    options: RouteIncludeOptions = {},
    tx?: PrismaTransaction,
  ): Promise<RouteWithRelations | null> {
    const client = tx || this.prisma;
    return client.busRoutes.findFirst({
      where: { id, ...this.baseWhere(schoolId) },
      include: this.buildInclude(options),
    }) as Promise<RouteWithRelations | null>;
  }

  async findMany(
    schoolId: string,
    params: {
      skip?: number;
      take?: number;
      where?: Prisma.BusRoutesWhereInput;
      orderBy?: Prisma.BusRoutesOrderByWithRelationInput;
    },
    options: RouteIncludeOptions = {},
    tx?: PrismaTransaction,
  ): Promise<RouteWithRelations[]> {
    const client = tx || this.prisma;
    const { skip, take, where, orderBy } = params;

    return client.busRoutes.findMany({
      where: { ...this.baseWhere(schoolId), ...where },
      skip,
      take,
      orderBy: orderBy || { name: 'asc' },
      include: this.buildInclude(options),
    }) as Promise<RouteWithRelations[]>;
  }

  async count(
    schoolId: string,
    where?: Prisma.BusRoutesWhereInput,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;
    return client.busRoutes.count({
      where: { ...this.baseWhere(schoolId), ...where },
    });
  }

  async update(
    id: string,
    data: Prisma.BusRoutesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<BusRoutes> {
    const client = tx || this.prisma;
    return client.busRoutes.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<BusRoutes> {
    const client = tx || this.prisma;
    return client.busRoutes.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  async restore(id: string, tx?: PrismaTransaction): Promise<BusRoutes> {
    const client = tx || this.prisma;
    return client.busRoutes.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  async findByBusId(
    busId: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<RouteWithRelations[]> {
    const client = tx || this.prisma;
    return client.busRoutes.findMany({
      where: { busId, ...this.baseWhere(schoolId) },
      include: this.buildInclude({ studentCount: true }),
    }) as Promise<RouteWithRelations[]>;
  }

  async hasStudents(routeId: string, tx?: PrismaTransaction): Promise<boolean> {
    const client = tx || this.prisma;
    const count = await client.studentBusRoutes.count({
      where: { busRouteId: routeId, isDeleted: false },
    });
    return count > 0;
  }
}
