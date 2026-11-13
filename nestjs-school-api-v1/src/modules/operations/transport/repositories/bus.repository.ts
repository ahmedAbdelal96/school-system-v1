import { Injectable } from '@nestjs/common';
import { Prisma, Buses } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';

export type PrismaTransaction = any;

export type BusWithRelations = Buses & {
  users?: {
    id: string;
    fullName: string;
    nameAr: string | null;
    phone: string | null;
    avatar: string | null;
  } | null;
  schools?: { id: string; name: string } | null;
  busRoutes?: Array<{
    id: string;
    name: string;
    nameAr: string | null;
    _count?: { studentBusRoutes: number };
  }>;
  busSupervisors?: Array<{
    id: string;
    supervisorId: string | null;
    role: string | null;
    phone: string | null;
    users?: { id: string; fullName: string; nameAr: string | null; phone: string | null } | null;
  }>;
  _count?: { busRoutes: number; busSupervisors: number };
};

export interface BusIncludeOptions {
  driver?: boolean;
  routes?: boolean;
  supervisors?: boolean;
  counts?: boolean;
}

@Injectable()
export class BusRepository {
  constructor(private readonly prisma: PrismaService) {}

  private baseWhere(schoolId: string): Prisma.BusesWhereInput {
    return { schoolId, isDeleted: false };
  }

  private buildInclude(options: BusIncludeOptions = {}): Prisma.BusesInclude {
    const include: Prisma.BusesInclude = {};

    if (options.driver) {
      include.users = {
        select: { id: true, fullName: true, nameAr: true, phone: true, avatar: true },
      };
    }

    if (options.routes) {
      include.busRoutes = {
        where: { isDeleted: false },
        select: {
          id: true,
          name: true,
          nameAr: true,
          _count: { select: { studentBusRoutes: true } },
        },
      };
    }

    if (options.supervisors) {
      include.busSupervisors = {
        where: { isDeleted: false, isActive: true },
        select: {
          id: true,
          supervisorId: true,
          role: true,
          phone: true,
          users: { select: { id: true, fullName: true, nameAr: true, phone: true } },
        },
      };
    }

    if (options.counts) {
      include._count = {
        select: { busRoutes: true, busSupervisors: true },
      };
    }

    return include;
  }

  async create(data: Prisma.BusesCreateInput, tx?: PrismaTransaction): Promise<Buses> {
    const client = tx || this.prisma;
    return client.buses.create({ data });
  }

  async findById(
    id: string,
    schoolId: string,
    options: BusIncludeOptions = {},
    tx?: PrismaTransaction,
  ): Promise<BusWithRelations | null> {
    const client = tx || this.prisma;
    return client.buses.findFirst({
      where: { id, ...this.baseWhere(schoolId) },
      include: this.buildInclude(options),
    }) as Promise<BusWithRelations | null>;
  }

  async findByBusNumber(
    busNumber: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<Buses | null> {
    const client = tx || this.prisma;
    return client.buses.findFirst({
      where: { busNumber, schoolId },
    });
  }

  async findMany(
    schoolId: string,
    params: {
      skip?: number;
      take?: number;
      where?: Prisma.BusesWhereInput;
      orderBy?: Prisma.BusesOrderByWithRelationInput;
    },
    options: BusIncludeOptions = {},
    tx?: PrismaTransaction,
  ): Promise<BusWithRelations[]> {
    const client = tx || this.prisma;
    const { skip, take, where, orderBy } = params;

    return client.buses.findMany({
      where: { ...this.baseWhere(schoolId), ...where },
      skip,
      take,
      orderBy: orderBy || { busNumber: 'asc' },
      include: this.buildInclude(options),
    }) as Promise<BusWithRelations[]>;
  }

  async count(
    schoolId: string,
    where?: Prisma.BusesWhereInput,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;
    return client.buses.count({
      where: { ...this.baseWhere(schoolId), ...where },
    });
  }

  async update(
    id: string,
    schoolId: string,
    data: Prisma.BusesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<Buses> {
    const client = tx || this.prisma;
    return client.buses.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<Buses> {
    const client = tx || this.prisma;
    return client.buses.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  async restore(id: string, tx?: PrismaTransaction): Promise<Buses> {
    const client = tx || this.prisma;
    return client.buses.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
      },
    });
  }

  async hardDelete(id: string, tx?: PrismaTransaction): Promise<Buses> {
    const client = tx || this.prisma;
    return client.buses.delete({ where: { id } });
  }

  // Statistics
  async getStatistics(
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<{
    total: number;
    active: number;
    inactive: number;
    maintenance: number;
    withDriver: number;
    withoutDriver: number;
  }> {
    const client = tx || this.prisma;
    const baseWhere = this.baseWhere(schoolId);

    const [total, active, inactive, maintenance, withDriver, withoutDriver] = await Promise.all([
      client.buses.count({ where: baseWhere }),
      client.buses.count({ where: { ...baseWhere, status: 'Active' } }),
      client.buses.count({ where: { ...baseWhere, status: 'Inactive' } }),
      client.buses.count({ where: { ...baseWhere, status: 'Maintenance' } }),
      client.buses.count({ where: { ...baseWhere, busDriverId: { not: null } } }),
      client.buses.count({ where: { ...baseWhere, busDriverId: null } }),
    ]);

    return { total, active, inactive, maintenance, withDriver, withoutDriver };
  }
}
